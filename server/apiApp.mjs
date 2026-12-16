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
  const mediaJsonParser = createSafeJsonParser('8mb');

  // Health probe for deployment verification
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, runtime: process.env.VERCEL ? 'vercel' : 'node' });
  });

  // Live Server-Sent Events subscribers so public pages immediately reflect admin photo adds/deletes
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

  // Public Gallery read (returns published items + deletedIds; returns drafts too when valid Admin Bearer token is provided)
  app.get('/api/gallery', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    const isAdminCaller = Boolean(adminAuthManager.verifyToken(token));
    res.setHeader('Cache-Control', 'no-store');
    res.json(cmsStore.getGallery(isAdminCaller));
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
      items: cmsStore.getGallery(true).items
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
      items: cmsStore.getGallery(true).items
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
      items: cmsStore.getGallery(true).items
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

  // Never let unknown /api/* paths fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
