import express from 'express';
import { adminAuthManager } from './adminAuth.mjs';
import { cmsStore } from './cmsStore.mjs';

function extractBearerToken(authHeader) {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function getClientKey(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function requireAdmin(req, res, next) {
  const token = extractBearerToken(req.headers.authorization);
  const payload = adminAuthManager.verifyToken(token);
  if (!payload) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  next();
}

function createSafeJsonParser(limit) {
  const jsonParser = express.json({ limit });
  return (req, res, next) => {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      next();
      return;
    }
    jsonParser(req, res, next);
  };
}

export function createApiApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const authJsonParser = createSafeJsonParser('64kb');
  const dataJsonParser = createSafeJsonParser('2mb');
  const mediaJsonParser = createSafeJsonParser('14mb');

  const isCallerAdmin = (req) => {
    const token = extractBearerToken(req.headers.authorization);
    return Boolean(adminAuthManager.verifyToken(token));
  };

  // Health probe for deployment verification
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, runtime: process.env.VERCEL ? 'vercel' : 'node' });
  });

  // Live Server-Sent Events subscribers so public pages immediately reflect admin updates
  const sseClients = new Set();
  const broadcastCmsUpdate = (resource) => {
    const payload = `data: ${JSON.stringify({ resource, updatedAt: new Date().toISOString() })}\n\n`;
    for (const client of sseClients) {
      try {
        client.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  app.get('/api/cms/events', (req, res) => {
    // On serverless hosts (Vercel), never keep long-lived streaming connections open past timeout
    if (process.env.VERCEL) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(204).end();
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-store, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ resource: 'connected', updatedAt: new Date().toISOString() })}\n\n`);

    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Unified CMS bootstrap endpoint (omits drafts, inquiries, and students PII for non-admin callers)
  app.get('/api/cms/bootstrap', (req, res) => {
    const adminCaller = isCallerAdmin(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json(cmsStore.getBootstrapPayload(adminCaller));
  });

  // Admin auth status (public: only reports whether a password is already configured)
  app.get('/api/admin/status', (_req, res) => {
    const status = adminAuthManager.getStatus();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: status.configured,
      needsSetup: status.needsSetup
    });
  });

  // First-run one-time admin password claim (locked once claimed or when ADMIN_PASSWORD is set)
  app.post('/api/admin/setup', authJsonParser, (req, res) => {
    const password = req.body?.password;
    const clientKey = getClientKey(req);
    const result = adminAuthManager.claimFirstRunPassword(password, clientKey);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      token: result.token,
      admin: {
        uid: result.admin.uid,
        email: result.admin.email,
        displayName: result.admin.displayName,
        role: result.admin.role
      }
    });
  });

  // Admin password login (verified strictly on server)
  app.post('/api/admin/login', authJsonParser, (req, res) => {
    const password = req.body?.password;
    const clientKey = getClientKey(req);
    const result = adminAuthManager.verifyLogin(password, clientKey);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      token: result.token,
      admin: {
        uid: result.admin.uid,
        email: result.admin.email,
        displayName: result.admin.displayName,
        role: result.admin.role
      }
    });
  });

  // Validate active Bearer session
  app.get('/api/admin/session', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    const payload = adminAuthManager.verifyToken(token);
    res.setHeader('Cache-Control', 'no-store');
    if (!payload) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      admin: {
        uid: payload.uid,
        email: payload.email,
        displayName: payload.displayName,
        role: payload.role
      }
    });
  });

  // Revoke active Bearer session
  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    adminAuthManager.revokeToken(token);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  // Public Gallery read (uses saved bundled defaults when store hasn't been modified yet)
  app.get('/api/gallery', (req, res) => {
    const adminCaller = isCallerAdmin(req);
    res.setHeader('Cache-Control', 'no-store');
    res.json(cmsStore.getGallery(adminCaller, true));
  });

  // Admin Gallery write routes (strictly authenticated via server-verified Bearer token)
  app.post('/api/admin/gallery', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.createGalleryItem(req.body?.item, req.body?.currentItems);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('gallery');
    res.status(201).json({
      item: result.item,
      items: cmsStore.getGallery(true, true).items
    });
  });

  app.patch('/api/admin/gallery/:id', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.updateGalleryItem(req.params.id, req.body?.updates, req.body?.currentItems);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('gallery');
    res.json({
      item: result.item,
      items: cmsStore.getGallery(true, true).items
    });
  });

  app.delete('/api/admin/gallery/:id', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.deleteGalleryItem(req.params.id, req.body?.currentItems);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('gallery');
    res.json({
      ok: true,
      deletedId: result.deletedId,
      items: cmsStore.getGallery(true, true).items
    });
  });

  // Public Department overrides read (for updated department descriptions & people collage photos)
  app.get('/api/departments', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(cmsStore.getDepartmentOverrides());
  });

  // Admin Department update route
  app.patch('/api/admin/departments/:id', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.updateDepartment(req.params.id, req.body?.updates);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('departments');
    res.json({ ok: true, id: result.id });
  });

  // --- Site Settings ---
  app.patch('/api/admin/settings', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.updateSiteSettings(req.body?.updates ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('settings');
    res.json({ ok: true, settingsPatch: result.settingsPatch });
  });

  // --- Notices ---
  app.post('/api/admin/notices', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.upsertOverlayItem('notices', req.body?.item ?? req.body, {
      maxLengths: { description: 30000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('notices');
    res.status(201).json({ ok: true, item: result.item });
  });

  app.patch('/api/admin/notices/:id', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.patchOverlayItem('notices', req.params.id, req.body?.updates ?? req.body, {
      maxLengths: { description: 30000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('notices');
    res.json({ ok: true, item: result.item });
  });

  app.delete('/api/admin/notices/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteOverlayItem('notices', req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('notices');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  // --- News ---
  app.post('/api/admin/news', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.upsertOverlayItem('news', req.body?.item ?? req.body, {
      maxLengths: { description: 30000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('news');
    res.status(201).json({ ok: true, item: result.item });
  });

  app.patch('/api/admin/news/:id', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.patchOverlayItem('news', req.params.id, req.body?.updates ?? req.body, {
      maxLengths: { description: 30000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('news');
    res.json({ ok: true, item: result.item });
  });

  app.delete('/api/admin/news/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteOverlayItem('news', req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('news');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  // --- Events ---
  app.post('/api/admin/events', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.upsertOverlayItem('events', req.body?.item ?? req.body, {
      maxLengths: { description: 30000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('events');
    res.status(201).json({ ok: true, item: result.item });
  });

  app.patch('/api/admin/events/:id', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.patchOverlayItem('events', req.params.id, req.body?.updates ?? req.body, {
      maxLengths: { description: 30000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('events');
    res.json({ ok: true, item: result.item });
  });

  app.delete('/api/admin/events/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteOverlayItem('events', req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('events');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  // --- Important Links ---
  app.post('/api/admin/links', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.upsertOverlayItem('importantLinks', req.body?.item ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('links');
    res.status(201).json({ ok: true, item: result.item });
  });

  app.delete('/api/admin/links/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteOverlayItem('importantLinks', req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('links');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  // --- Digital Library ---
  app.post('/api/admin/library', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.upsertOverlayItem('libraryBooks', req.body?.item ?? req.body, {
      maxLengths: { pdfUrl: 12_000_000, coverImageUrl: 6_000_000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('library');
    res.status(201).json({ ok: true, item: result.item });
  });

  app.patch('/api/admin/library/:id', requireAdmin, mediaJsonParser, (req, res) => {
    const result = cmsStore.patchOverlayItem('libraryBooks', req.params.id, req.body?.updates ?? req.body, {
      maxLengths: { pdfUrl: 12_000_000, coverImageUrl: 6_000_000 }
    });
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('library');
    res.json({ ok: true, item: result.item });
  });

  app.delete('/api/admin/library/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteOverlayItem('libraryBooks', req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('library');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  app.post('/api/library/:id/download', (req, res) => {
    const result = cmsStore.incrementBookDownload(req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, downloadCount: result.downloadCount });
  });

  // --- Visitor Contact Inquiries ---
  app.post('/api/inquiries', dataJsonParser, (req, res) => {
    const result = cmsStore.submitInquiry(req.body?.inquiry ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('inquiries');
    res.status(201).json({ ok: true, item: result.item });
  });

  app.get('/api/admin/inquiries', requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(cmsStore.getOverlaySnapshot('inquiries'));
  });

  app.patch('/api/admin/inquiries/:id', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.patchOverlayItem('inquiries', req.params.id, req.body?.updates ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('inquiries');
    res.json({ ok: true, item: result.item });
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteOverlayItem('inquiries', req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('inquiries');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  // --- Student Directory Verification & Admin Roster/Subjects/Timings ---
  app.post('/api/student/verify', authJsonParser, (req, res) => {
    const result = cmsStore.verifyStudentCredentials(req.body?.usn, req.body?.pin);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, student: result.student });
  });

  app.put('/api/admin/students', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.setStudents(req.body?.students ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('students');
    res.json({ ok: true, count: result.count });
  });

  app.put('/api/admin/subjects', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.setSubjects(req.body?.subjects ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('subjects');
    res.json({ ok: true, count: result.count });
  });

  app.put('/api/admin/time-slots', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.setTimeSlots(req.body?.timeSlots ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('timeSlots');
    res.json({ ok: true, timeSlots: result.timeSlots });
  });

  // --- Official Attendance Registers (Public Read-Only, Admin Write) ---
  app.get('/api/attendance', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(cmsStore.getOverlaySnapshot('attendanceSessions'));
  });

  app.post('/api/admin/attendance', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.upsertAttendanceSession(req.body?.session ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('attendance');
    res.status(201).json({ ok: true, session: result.session });
  });

  app.delete('/api/admin/attendance/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteAttendanceSession(req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('attendance');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  // --- Smart GPS Live Attendance Sessions ---
  app.get('/api/smart-attendance/active', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ sessions: cmsStore.getActiveSmartSessions() });
  });

  app.get('/api/smart-attendance/code/:code', (req, res) => {
    const session = cmsStore.findActiveSmartSessionByCode(req.params.code);
    res.setHeader('Cache-Control', 'no-store');
    if (!session) {
      res.status(404).json({ error: 'No active attendance session found for this code.' });
      return;
    }
    res.json({ session });
  });

  app.post('/api/smart-attendance/checkin', dataJsonParser, (req, res) => {
    const result = cmsStore.recordSmartCheckin(req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status || 400).json({
        isSuccess: false,
        errorCode: result.errorCode,
        errorReason: result.errorReason,
        distanceMeters: result.distanceMeters,
        permittedRadiusMeters: result.permittedRadiusMeters,
        accuracyMeters: result.accuracyMeters,
        maxAccuracyMeters: result.maxAccuracyMeters
      });
      return;
    }
    broadcastCmsUpdate('smartAttendance');
    res.json(result);
  });

  app.post('/api/admin/smart-attendance', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.upsertSmartSession(req.body?.session ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('smartAttendance');
    res.status(201).json({ ok: true, session: result.session });
  });

  app.patch('/api/admin/smart-attendance/:id', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.patchSmartSession(req.params.id, req.body?.updates ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('smartAttendance');
    res.json({ ok: true, session: result.session });
  });

  // --- VTU Results ---
  app.get('/api/vtu-results', (req, res) => {
    const adminCaller = isCallerAdmin(req);
    const snap = cmsStore.getOverlaySnapshot('vtuResults', (item) =>
      adminCaller ? true : item.status === 'published'
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json(snap);
  });

  app.post('/api/admin/vtu-results', requireAdmin, dataJsonParser, (req, res) => {
    const result = cmsStore.upsertOverlayItem('vtuResults', req.body?.record ?? req.body);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('vtuResults');
    res.status(201).json({ ok: true, item: result.item });
  });

  app.post('/api/admin/vtu-results/bulk', requireAdmin, mediaJsonParser, (req, res) => {
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    let savedCount = 0;
    for (const rec of records.slice(0, 500)) {
      const result = cmsStore.upsertOverlayItem('vtuResults', rec);
      if (result.ok) savedCount += 1;
    }
    res.setHeader('Cache-Control', 'no-store');
    broadcastCmsUpdate('vtuResults');
    res.status(201).json({ ok: true, count: savedCount });
  });

  app.delete('/api/admin/vtu-results/:id', requireAdmin, (req, res) => {
    const result = cmsStore.deleteOverlayItem('vtuResults', req.params.id);
    res.setHeader('Cache-Control', 'no-store');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastCmsUpdate('vtuResults');
    res.json({ ok: true, deletedId: result.deletedId });
  });

  // Never let unknown /api/* paths fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
