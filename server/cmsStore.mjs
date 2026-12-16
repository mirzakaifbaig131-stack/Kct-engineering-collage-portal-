import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_GALLERY_ITEMS, DEFAULT_DELETED_GALLERY_IDS } from './defaultGallery.mjs';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_GALLERY_ITEMS = 200;
const MAX_DELETED_IDS = 1000;
const MAX_COLLECTION_ITEMS = 500;
const MAX_IMAGE_URL_LEN = 6_000_000;
const MAX_DOCUMENT_URL_LEN = 12_000_000;

export function isValidEntityId(id) {
  return typeof id === 'string' && VALID_ID_REGEX.test(id);
}

export function isSafeImageUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.length > MAX_IMAGE_URL_LEN) return false;

  // Safe relative path (never protocol-relative //)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;

  // Safe data URL strictly for raster image types (never svg+xml or html)
  if (/^data:image\/(png|jpeg|jpg|webp|gif|avif|bmp);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeDocumentUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.length > MAX_DOCUMENT_URL_LEN) return false;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;

  if (/^data:application\/pdf;base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeGalleryItem(raw) {
  if (!raw || typeof raw !== 'object') return null;

  if (!isValidEntityId(raw.id)) return null;
  if (typeof raw.title !== 'string' || raw.title.trim().length === 0 || raw.title.length > 200) {
    return null;
  }
  if (typeof raw.category !== 'string' || raw.category.trim().length === 0 || raw.category.length > 80) {
    return null;
  }
  if (!isSafeImageUrl(raw.imageUrl)) return null;

  const altText = typeof raw.altText === 'string' ? raw.altText.slice(0, 600) : '';
  const status = raw.status === 'draft' ? 'draft' : 'published';
  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt.length <= 64
      ? raw.createdAt
      : new Date().toISOString();

  return {
    id: raw.id,
    title: raw.title.trim(),
    category: raw.category.trim(),
    imageUrl: raw.imageUrl.trim(),
    altText,
    status,
    createdAt
  };
}

function calculateHaversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function emptyOverlay() {
  return { upserts: {}, deletedIds: [] };
}

function sanitizeOverlay(raw) {
  if (!raw || typeof raw !== 'object') return emptyOverlay();
  const upserts = {};
  if (raw.upserts && typeof raw.upserts === 'object' && !Array.isArray(raw.upserts)) {
    for (const [k, v] of Object.entries(raw.upserts)) {
      if (isValidEntityId(k) && v && typeof v === 'object') {
        upserts[k] = v;
      }
    }
  }
  const deletedIds = Array.isArray(raw.deletedIds)
    ? raw.deletedIds.filter(isValidEntityId).slice(-MAX_DELETED_IDS)
    : [];
  return { upserts, deletedIds };
}

function atomicWriteJson(filePath, payload) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function clampInt(val, min, max, fallback) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function sanitizeArrayValue(value) {
  return value.slice(0, 400).map((entry) => {
    if (entry === null || typeof entry === 'boolean') return entry;
    if (typeof entry === 'number') return Number.isFinite(entry) ? entry : 0;
    if (typeof entry === 'string') return entry.slice(0, 2000);
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const cleanEntry = {};
      for (const [ek, ev] of Object.entries(entry)) {
        if (ek === '__proto__' || ek === 'constructor' || ek === 'prototype') continue;
        if (ev === undefined) continue;
        if (typeof ev === 'string') cleanEntry[ek] = ev.slice(0, 1000);
        else if (typeof ev === 'number' && Number.isFinite(ev)) cleanEntry[ek] = ev;
        else if (typeof ev === 'boolean' || ev === null) cleanEntry[ek] = ev;
      }
      return cleanEntry;
    }
    return null;
  }).filter((v) => v !== null);
}

function sanitizePlainRecord(raw, extraRules = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isValidEntityId(raw.id)) return null;
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (value === undefined) continue;
    if (typeof value === 'string') {
      const limit = extraRules[key] ?? 20000;
      out[key] = value.slice(0, limit);
    } else if (typeof value === 'number') {
      if (Number.isFinite(value)) out[key] = value;
    } else if (typeof value === 'boolean' || value === null) {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = sanitizeArrayValue(value);
    }
  }
  return out;
}

export class CmsStore {
  constructor(options = {}) {
    const defaultDataDir = process.env.VERCEL
      ? path.join(os.tmpdir(), 'kct-data')
      : path.resolve(process.cwd(), '.data');
    this.galleryFilePath =
      options.galleryFilePath === undefined
        ? path.join(defaultDataDir, 'gallery.json')
        : options.galleryFilePath;
    this.departmentsFilePath =
      options.departmentsFilePath === undefined
        ? path.join(defaultDataDir, 'departments.json')
        : options.departmentsFilePath;
    this.cmsStateFilePath =
      options.cmsStateFilePath === undefined
        ? path.join(defaultDataDir, 'cms-state.json')
        : options.cmsStateFilePath;

    this.galleryState = this.loadGalleryState();
    this.departmentState = this.loadDepartmentState();
    this.cmsState = this.loadCmsState();
  }

  loadGalleryState() {
    const empty = {
      initialized: false,
      items: [],
      deletedIds: [],
      updatedAt: new Date().toISOString()
    };
    if (!this.galleryFilePath) return empty;
    try {
      if (!fs.existsSync(this.galleryFilePath)) return empty;
      const parsed = JSON.parse(fs.readFileSync(this.galleryFilePath, 'utf8'));
      const items = Array.isArray(parsed.items)
        ? parsed.items.map(sanitizeGalleryItem).filter((item) => item !== null)
        : [];
      const deletedIds = Array.isArray(parsed.deletedIds)
        ? parsed.deletedIds.filter(isValidEntityId).slice(-MAX_DELETED_IDS)
        : [];
      return {
        initialized: Boolean(parsed.initialized),
        items,
        deletedIds,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
      };
    } catch {
      return empty;
    }
  }

  saveGalleryState() {
    if (!this.galleryFilePath) return;
    try {
      atomicWriteJson(this.galleryFilePath, this.galleryState);
    } catch (err) {
      console.error('Failed to persist gallery store:', err);
    }
  }

  loadDepartmentState() {
    const empty = {
      overrides: {},
      updatedAt: new Date().toISOString()
    };
    if (!this.departmentsFilePath) return empty;
    try {
      if (!fs.existsSync(this.departmentsFilePath)) return empty;
      const parsed = JSON.parse(fs.readFileSync(this.departmentsFilePath, 'utf8'));
      if (parsed && parsed.overrides && typeof parsed.overrides === 'object') {
        return {
          overrides: parsed.overrides,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
        };
      }
      return empty;
    } catch {
      return empty;
    }
  }

  saveDepartmentState() {
    if (!this.departmentsFilePath) return;
    try {
      atomicWriteJson(this.departmentsFilePath, this.departmentState);
    } catch (err) {
      console.error('Failed to persist departments store:', err);
    }
  }

  loadCmsState() {
    const empty = {
      siteSettingsPatch: null,
      notices: emptyOverlay(),
      news: emptyOverlay(),
      events: emptyOverlay(),
      importantLinks: emptyOverlay(),
      libraryBooks: emptyOverlay(),
      downloadCounts: {},
      inquiries: emptyOverlay(),
      students: null,
      subjects: null,
      timeSlots: null,
      attendanceSessions: emptyOverlay(),
      smartAttendanceSessions: emptyOverlay(),
      vtuResults: emptyOverlay(),
      updatedAt: new Date().toISOString()
    };
    if (!this.cmsStateFilePath) return empty;
    try {
      if (!fs.existsSync(this.cmsStateFilePath)) return empty;
      const parsed = JSON.parse(fs.readFileSync(this.cmsStateFilePath, 'utf8'));
      return {
        siteSettingsPatch:
          parsed.siteSettingsPatch && typeof parsed.siteSettingsPatch === 'object' && !Array.isArray(parsed.siteSettingsPatch)
            ? parsed.siteSettingsPatch
            : null,
        notices: sanitizeOverlay(parsed.notices),
        news: sanitizeOverlay(parsed.news),
        events: sanitizeOverlay(parsed.events),
        importantLinks: sanitizeOverlay(parsed.importantLinks),
        libraryBooks: sanitizeOverlay(parsed.libraryBooks),
        downloadCounts:
          parsed.downloadCounts && typeof parsed.downloadCounts === 'object' && !Array.isArray(parsed.downloadCounts)
            ? parsed.downloadCounts
            : {},
        inquiries: sanitizeOverlay(parsed.inquiries),
        students: Array.isArray(parsed.students) ? parsed.students : null,
        subjects: Array.isArray(parsed.subjects) ? parsed.subjects : null,
        timeSlots: Array.isArray(parsed.timeSlots) ? parsed.timeSlots : null,
        attendanceSessions: sanitizeOverlay(parsed.attendanceSessions),
        smartAttendanceSessions: sanitizeOverlay(parsed.smartAttendanceSessions),
        vtuResults: sanitizeOverlay(parsed.vtuResults),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
      };
    } catch {
      return empty;
    }
  }

  saveCmsState() {
    if (!this.cmsStateFilePath) return;
    try {
      this.cmsState.updatedAt = new Date().toISOString();
      atomicWriteJson(this.cmsStateFilePath, this.cmsState);
    } catch (err) {
      console.error('Failed to persist CMS store:', err);
    }
  }

  seedGalleryIfUninitialized(currentItems) {
    if (this.galleryState.initialized) return;
    const sourceItems = Array.isArray(currentItems) ? currentItems : DEFAULT_GALLERY_ITEMS;
    if (!Array.isArray(currentItems)) {
      for (const defId of DEFAULT_DELETED_GALLERY_IDS) {
        if (!this.galleryState.deletedIds.includes(defId)) {
          this.galleryState.deletedIds.push(defId);
        }
      }
    }
    const deletedSet = new Set(this.galleryState.deletedIds);
    const valid = sourceItems
      .map(sanitizeGalleryItem)
      .filter((item) => item !== null && !deletedSet.has(item.id))
      .slice(0, MAX_GALLERY_ITEMS);
    this.galleryState.items = valid;
    this.galleryState.initialized = true;
  }

  getGallery(includeDrafts, useBundledFallback = false) {
    if (!this.galleryState.initialized && useBundledFallback) {
      const deletedSet = new Set(DEFAULT_DELETED_GALLERY_IDS);
      const items = DEFAULT_GALLERY_ITEMS.filter((item) => {
        if (deletedSet.has(item.id)) return false;
        return includeDrafts ? true : item.status === 'published';
      });
      return {
        initialized: true,
        items,
        deletedIds: [...DEFAULT_DELETED_GALLERY_IDS],
        updatedAt: this.galleryState.updatedAt
      };
    }
    const deletedSet = new Set(this.galleryState.deletedIds);
    const items = this.galleryState.items.filter((item) => {
      if (deletedSet.has(item.id)) return false;
      return includeDrafts ? true : item.status === 'published';
    });
    return {
      initialized: this.galleryState.initialized,
      items,
      deletedIds: [...this.galleryState.deletedIds],
      updatedAt: this.galleryState.updatedAt
    };
  }

  createGalleryItem(rawItem, currentItems) {
    const sanitized = sanitizeGalleryItem(rawItem);
    if (!sanitized) {
      return { ok: false, status: 400, error: 'Invalid gallery photo payload or unsupported image URL.' };
    }

    this.seedGalleryIfUninitialized(currentItems);

    const existingWithoutId = this.galleryState.items.filter((g) => g.id !== sanitized.id);
    if (existingWithoutId.length >= MAX_GALLERY_ITEMS) {
      return { ok: false, status: 400, error: 'Gallery item limit reached.' };
    }

    this.galleryState.items = [sanitized, ...existingWithoutId];
    this.galleryState.deletedIds = this.galleryState.deletedIds.filter((id) => id !== sanitized.id);
    this.galleryState.initialized = true;
    this.galleryState.updatedAt = new Date().toISOString();
    this.saveGalleryState();

    return { ok: true, item: sanitized };
  }

  updateGalleryItem(id, updates, currentItems) {
    if (!isValidEntityId(id)) {
      return { ok: false, status: 400, error: 'Invalid photo ID.' };
    }
    if (!updates || typeof updates !== 'object') {
      return { ok: false, status: 400, error: 'Invalid update payload.' };
    }

    this.seedGalleryIfUninitialized(currentItems);

    const idx = this.galleryState.items.findIndex((g) => g.id === id);
    if (idx === -1) {
      return { ok: false, status: 404, error: 'Photo not found.' };
    }

    const patch = updates;
    const merged = sanitizeGalleryItem({
      ...this.galleryState.items[idx],
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl } : {}),
      ...(patch.altText !== undefined ? { altText: patch.altText } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      id
    });

    if (!merged) {
      return { ok: false, status: 400, error: 'Invalid updated photo fields.' };
    }

    this.galleryState.items[idx] = merged;
    this.galleryState.initialized = true;
    this.galleryState.updatedAt = new Date().toISOString();
    this.saveGalleryState();

    return { ok: true, item: merged };
  }

  deleteGalleryItem(id, currentItems) {
    if (!isValidEntityId(id)) {
      return { ok: false, status: 400, error: 'Invalid photo ID.' };
    }

    this.seedGalleryIfUninitialized(currentItems);

    this.galleryState.items = this.galleryState.items.filter((g) => g.id !== id);
    if (!this.galleryState.deletedIds.includes(id)) {
      this.galleryState.deletedIds = [...this.galleryState.deletedIds, id].slice(-MAX_DELETED_IDS);
    }
    this.galleryState.initialized = true;
    this.galleryState.updatedAt = new Date().toISOString();
    this.saveGalleryState();

    return { ok: true, deletedId: id };
  }

  getDepartmentOverrides() {
    return {
      overrides: { ...this.departmentState.overrides },
      updatedAt: this.departmentState.updatedAt
    };
  }

  updateDepartment(id, patch) {
    if (!isValidEntityId(id)) {
      return { ok: false, status: 400, error: 'Invalid department ID.' };
    }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return { ok: false, status: 400, error: 'Invalid department payload.' };
    }

    const record = patch;
    const sanitizedPatch = {};

    const allowedStringFields = [
      'name',
      'code',
      'slug',
      'shortDescription',
      'overview',
      'headOfDepartment',
      'intakeStatus',
      'hodName',
      'hodQualification',
      'hodMessage',
      'vision',
      'mission',
      'labs',
      'facultyHighlights',
      'achievements',
      'updatedAt'
    ];
    for (const key of allowedStringFields) {
      if (typeof record[key] === 'string') {
        sanitizedPatch[key] = record[key].slice(0, 5000);
      }
    }
    if (typeof record.vtuSyllabusUrl === 'string' && isSafeDocumentUrl(record.vtuSyllabusUrl)) {
      sanitizedPatch.vtuSyllabusUrl = record.vtuSyllabusUrl.trim();
    }
    if (typeof record.peopleCollageCover === 'string' && isSafeImageUrl(record.peopleCollageCover)) {
      sanitizedPatch.peopleCollageCover = record.peopleCollageCover.trim();
    }
    if (typeof record.intake === 'number' && Number.isFinite(record.intake)) {
      sanitizedPatch.intake = Math.max(0, Math.min(1000, Math.round(record.intake)));
    }
    if (Array.isArray(record.laboratories)) {
      sanitizedPatch.laboratories = record.laboratories
        .filter((lab) => typeof lab === 'string' && lab.trim().length > 0)
        .map((lab) => lab.trim().slice(0, 300))
        .slice(0, 60);
    }

    if (Array.isArray(record.peopleCollage)) {
      const cleanedPeople = [];
      for (const rawPerson of record.peopleCollage.slice(0, 60)) {
        if (!rawPerson || typeof rawPerson !== 'object') continue;
        const p = rawPerson;
        if (!isValidEntityId(p.id)) continue;
        if (typeof p.name !== 'string' || p.name.trim().length === 0) continue;
        if (!isSafeImageUrl(p.imageUrl ?? '')) continue;
        const resolvedRole =
          typeof p.role === 'string'
            ? p.role.trim().slice(0, 120)
            : typeof p.roleTitle === 'string'
              ? p.roleTitle.trim().slice(0, 120)
              : '';
        cleanedPeople.push({
          id: p.id,
          name: p.name.trim().slice(0, 120),
          role: resolvedRole,
          ...(typeof p.roleTitle === 'string' ? { roleTitle: p.roleTitle.trim().slice(0, 120) } : {}),
          category: typeof p.category === 'string' ? p.category.trim().slice(0, 40) : 'Faculty',
          badge: typeof p.badge === 'string' ? p.badge.trim().slice(0, 80) : undefined,
          specialization: typeof p.specialization === 'string' ? p.specialization.trim().slice(0, 200) : undefined,
          qualification: typeof p.qualification === 'string' ? p.qualification.trim().slice(0, 120) : undefined,
          imageUrl: typeof p.imageUrl === 'string' ? p.imageUrl.trim() : '',
          bio: typeof p.bio === 'string' ? p.bio.trim().slice(0, 500) : undefined,
          isLead: Boolean(p.isLead)
        });
      }
      sanitizedPatch.peopleCollage = cleanedPeople;
    }

    this.departmentState.overrides[id] = {
      ...(this.departmentState.overrides[id] || {}),
      ...sanitizedPatch,
      id,
      updatedAt: new Date().toISOString()
    };
    this.departmentState.updatedAt = new Date().toISOString();
    this.saveDepartmentState();

    return { ok: true, id };
  }

  // --- Site Settings ---
  updateSiteSettings(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return { ok: false, status: 400, error: 'Invalid settings payload.' };
    }
    const allowed = [
      'collegeName',
      'shortName',
      'address',
      'city',
      'state',
      'pincode',
      'email',
      'phone',
      'alternatePhone',
      'officeHours',
      'principalName',
      'principalMessage',
      'tickerAnnouncement',
      'affiliationNote',
      'aicteApprovalNote',
      'vtuAffiliationNote'
    ];
    const clean = {};
    for (const key of allowed) {
      if (typeof patch[key] === 'string') {
        clean[key] = patch[key].slice(0, 4000);
      }
    }
    clean.updatedAt = new Date().toISOString();
    this.cmsState.siteSettingsPatch = {
      ...(this.cmsState.siteSettingsPatch || {}),
      ...clean
    };
    this.saveCmsState();
    return { ok: true, settingsPatch: this.cmsState.siteSettingsPatch };
  }

  // --- Generic Validated Overlay Helpers for Notices, News, Events, Links, Library, VTU, Attendance ---
  upsertOverlayItem(collectionName, rawItem, opts = {}) {
    const overlay = this.cmsState[collectionName];
    if (!overlay) return { ok: false, status: 400, error: 'Unknown collection.' };

    const sanitized = sanitizePlainRecord(rawItem, opts.maxLengths);
    if (!sanitized) return { ok: false, status: 400, error: 'Invalid record payload or ID.' };

    if (sanitized.imageUrl !== undefined && !isSafeImageUrl(sanitized.imageUrl)) {
      return { ok: false, status: 400, error: 'Invalid or unsafe image URL.' };
    }
    if (sanitized.coverImageUrl !== undefined && !isSafeImageUrl(sanitized.coverImageUrl)) {
      return { ok: false, status: 400, error: 'Invalid or unsafe cover image URL.' };
    }
    if (sanitized.documentUrl !== undefined && !isSafeDocumentUrl(sanitized.documentUrl)) {
      return { ok: false, status: 400, error: 'Invalid or unsafe document URL.' };
    }
    if (sanitized.pdfUrl !== undefined && !isSafeDocumentUrl(sanitized.pdfUrl)) {
      return { ok: false, status: 400, error: 'Invalid or unsafe PDF URL.' };
    }
    if (sanitized.url !== undefined && !isSafeDocumentUrl(sanitized.url)) {
      return { ok: false, status: 400, error: 'Invalid or unsafe link URL.' };
    }

    if (Object.keys(overlay.upserts).length >= MAX_COLLECTION_ITEMS && !overlay.upserts[sanitized.id]) {
      return { ok: false, status: 400, error: `Maximum items limit reached for ${collectionName}.` };
    }

    const existing = overlay.upserts[sanitized.id] || {};
    const merged = { ...existing, ...sanitized, id: sanitized.id };
    overlay.upserts[sanitized.id] = merged;
    overlay.deletedIds = overlay.deletedIds.filter((d) => d !== sanitized.id);
    this.saveCmsState();
    return { ok: true, item: merged };
  }

  patchOverlayItem(collectionName, id, patch, opts = {}) {
    if (!isValidEntityId(id)) return { ok: false, status: 400, error: 'Invalid record ID.' };
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return { ok: false, status: 400, error: 'Invalid update payload.' };
    }
    const overlay = this.cmsState[collectionName];
    if (!overlay) return { ok: false, status: 400, error: 'Unknown collection.' };

    const existing = overlay.upserts[id] || { id };
    const candidate = { ...existing, ...patch, id };
    return this.upsertOverlayItem(collectionName, candidate, opts);
  }

  deleteOverlayItem(collectionName, id) {
    if (!isValidEntityId(id)) return { ok: false, status: 400, error: 'Invalid record ID.' };
    const overlay = this.cmsState[collectionName];
    if (!overlay) return { ok: false, status: 400, error: 'Unknown collection.' };

    delete overlay.upserts[id];
    if (!overlay.deletedIds.includes(id)) {
      overlay.deletedIds = [...overlay.deletedIds, id].slice(-MAX_DELETED_IDS);
    }
    this.saveCmsState();
    return { ok: true, deletedId: id };
  }

  getOverlaySnapshot(collectionName, filterFn) {
    const overlay = this.cmsState[collectionName];
    if (!overlay) return { items: [], deletedIds: [] };
    const deletedSet = new Set(overlay.deletedIds);
    const items = Object.values(overlay.upserts).filter((item) => {
      if (!item || deletedSet.has(item.id)) return false;
      return filterFn ? filterFn(item) : true;
    });
    return {
      items,
      deletedIds: [...overlay.deletedIds]
    };
  }

  incrementBookDownload(id) {
    if (!isValidEntityId(id)) return { ok: false, status: 400, error: 'Invalid book ID.' };
    const current = Number(this.cmsState.downloadCounts[id] || 0);
    const upsertBook = this.cmsState.libraryBooks.upserts[id];
    const base = upsertBook && typeof upsertBook.downloadCount === 'number' ? Math.max(current, upsertBook.downloadCount) : current;
    const nextCount = base + 1;
    this.cmsState.downloadCounts[id] = nextCount;
    if (upsertBook) {
      upsertBook.downloadCount = nextCount;
      upsertBook.updatedAt = new Date().toISOString();
    }
    this.saveCmsState();
    return { ok: true, downloadCount: nextCount };
  }

  submitInquiry(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, status: 400, error: 'Invalid inquiry payload.' };
    }
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 120) : '';
    const email = typeof raw.email === 'string' ? raw.email.trim().slice(0, 120) : '';
    const phone = typeof raw.phone === 'string' ? raw.phone.trim().slice(0, 30) : '';
    const subject = typeof raw.subject === 'string' ? raw.subject.trim().slice(0, 200) : '';
    const message = typeof raw.message === 'string' ? raw.message.trim().slice(0, 3000) : '';
    if (name.length < 2 || email.length < 5 || message.length < 3) {
      return { ok: false, status: 400, error: 'Name, email, and message are required.' };
    }
    const id = isValidEntityId(raw.id) ? raw.id : `inq-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const item = {
      id,
      name,
      email,
      phone,
      subject: subject || 'General Inquiry',
      message,
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt.slice(0, 50) : new Date().toISOString(),
      status: 'new'
    };
    this.cmsState.inquiries.upserts[id] = item;
    this.saveCmsState();
    return { ok: true, item };
  }

  // --- Roster & Timings (Admin write, sanitized) ---
  setStudents(list) {
    if (!Array.isArray(list)) return { ok: false, status: 400, error: 'Students must be an array.' };
    const cleaned = [];
    for (const raw of list.slice(0, 1000)) {
      if (!raw || typeof raw !== 'object' || !isValidEntityId(raw.id)) continue;
      if (typeof raw.usn !== 'string' || typeof raw.name !== 'string') continue;
      cleaned.push({
        id: raw.id,
        name: raw.name.trim().slice(0, 150),
        usn: raw.usn.trim().toUpperCase().slice(0, 20),
        departmentCode: typeof raw.departmentCode === 'string' ? raw.departmentCode.trim().slice(0, 20) : 'CSE',
        semester: clampInt(raw.semester, 1, 8, 1),
        section: typeof raw.section === 'string' ? raw.section.trim().toUpperCase().slice(0, 10) : 'A',
        rollNumber: typeof raw.rollNumber === 'string' ? raw.rollNumber.trim().slice(0, 20) : undefined,
        email: typeof raw.email === 'string' ? raw.email.trim().slice(0, 150) : undefined,
        phone: typeof raw.phone === 'string' ? raw.phone.trim().slice(0, 30) : undefined,
        passcode: typeof raw.passcode === 'string' ? raw.passcode.trim().slice(0, 20) : undefined,
        status: raw.status === 'inactive' ? 'inactive' : 'active',
        isActive: raw.isActive !== false && raw.status !== 'inactive',
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt.slice(0, 50) : new Date().toISOString(),
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt.slice(0, 50) : new Date().toISOString()
      });
    }
    this.cmsState.students = cleaned;
    this.saveCmsState();
    return { ok: true, count: cleaned.length };
  }

  verifyStudentCredentials(usnInput, pinInput) {
    if (!Array.isArray(this.cmsState.students)) {
      return { ok: false, status: 404, error: 'Student not found in server directory.' };
    }
    const cleanUsn = typeof usnInput === 'string' ? usnInput.trim().toUpperCase() : '';
    const cleanPin = typeof pinInput === 'string' ? pinInput.trim().toUpperCase() : '';
    if (!cleanUsn || cleanPin.length < 4) {
      return { ok: false, status: 400, error: 'Valid USN and 4-digit PIN are required.' };
    }
    const student = this.cmsState.students.find((s) => s.usn === cleanUsn);
    if (!student) {
      return { ok: false, status: 404, error: `No student account found for USN "${cleanUsn}".` };
    }
    if (student.isActive === false || student.status === 'inactive') {
      return { ok: false, status: 403, error: `Student account "${cleanUsn}" is currently inactive.` };
    }
    let expectedPin = cleanUsn.slice(-4);
    if (student.passcode && student.passcode.trim().length >= 4) {
      expectedPin = student.passcode.trim().toUpperCase();
    } else {
      const digits = (student.phone || '').replace(/\D/g, '');
      if (digits.length >= 4) expectedPin = digits.slice(-4);
    }
    if (cleanPin !== expectedPin) {
      return { ok: false, status: 401, error: 'Incorrect Verification PIN.' };
    }
    return { ok: true, student };
  }

  setSubjects(list) {
    if (!Array.isArray(list)) return { ok: false, status: 400, error: 'Subjects must be an array.' };
    const cleaned = [];
    for (const raw of list.slice(0, 500)) {
      if (!raw || typeof raw !== 'object' || !isValidEntityId(raw.id)) continue;
      if (typeof raw.code !== 'string' || typeof raw.name !== 'string') continue;
      cleaned.push({
        id: raw.id,
        code: raw.code.trim().slice(0, 30),
        name: raw.name.trim().slice(0, 200),
        departmentCode: typeof raw.departmentCode === 'string' ? raw.departmentCode.trim().slice(0, 20) : 'CSE',
        semester: clampInt(raw.semester, 1, 8, 1),
        credits: typeof raw.credits === 'number' && Number.isFinite(raw.credits) ? clampInt(raw.credits, 0, 10, 3) : undefined,
        facultyName: typeof raw.facultyName === 'string' ? raw.facultyName.trim().slice(0, 150) : undefined
      });
    }
    this.cmsState.subjects = cleaned;
    this.saveCmsState();
    return { ok: true, count: cleaned.length };
  }

  setTimeSlots(list) {
    if (!Array.isArray(list)) return { ok: false, status: 400, error: 'Time slots must be an array.' };
    const cleaned = list
      .filter((s) => typeof s === 'string' && s.trim().length > 0)
      .map((s) => s.trim().slice(0, 100))
      .slice(0, 30);
    if (cleaned.length === 0) {
      return { ok: false, status: 400, error: 'At least one time slot is required.' };
    }
    this.cmsState.timeSlots = cleaned;
    this.saveCmsState();
    return { ok: true, timeSlots: cleaned };
  }

  // --- Attendance Sessions (Official Registers) ---
  upsertAttendanceSession(raw) {
    if (!raw || typeof raw !== 'object' || !isValidEntityId(raw.id)) {
      return { ok: false, status: 400, error: 'Invalid attendance session ID or payload.' };
    }
    const clean = {
      ...sanitizePlainRecord(raw, { notes: 1000, correctionReason: 500 }),
      syncStatus: 'synced',
      lastSyncedAt: new Date().toISOString()
    };
    delete clean.syncError;
    this.cmsState.attendanceSessions.upserts[clean.id] = clean;
    this.cmsState.attendanceSessions.deletedIds = this.cmsState.attendanceSessions.deletedIds.filter((d) => d !== clean.id);
    this.saveCmsState();
    return { ok: true, session: clean };
  }

  deleteAttendanceSession(id) {
    return this.deleteOverlayItem('attendanceSessions', id);
  }

  // --- Smart GPS Attendance Sessions ---
  upsertSmartSession(raw) {
    if (!raw || typeof raw !== 'object' || !isValidEntityId(raw.id)) {
      return { ok: false, status: 400, error: 'Invalid smart attendance session payload.' };
    }
    const clean = {
      ...sanitizePlainRecord(raw),
      syncStatus: 'synced',
      lastSyncedAt: new Date().toISOString()
    };
    delete clean.syncError;
    this.cmsState.smartAttendanceSessions.upserts[clean.id] = clean;
    this.cmsState.smartAttendanceSessions.deletedIds = this.cmsState.smartAttendanceSessions.deletedIds.filter((d) => d !== clean.id);
    this.saveCmsState();
    return { ok: true, session: clean };
  }

  patchSmartSession(id, patch) {
    if (!isValidEntityId(id)) return { ok: false, status: 400, error: 'Invalid session ID.' };
    const existing = this.cmsState.smartAttendanceSessions.upserts[id];
    if (!existing) return { ok: false, status: 404, error: 'Smart session not found.' };
    const next = {
      ...existing,
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
      syncStatus: 'synced'
    };
    this.cmsState.smartAttendanceSessions.upserts[id] = next;
    this.saveCmsState();
    return { ok: true, session: next };
  }

  getActiveSmartSessions() {
    const now = Date.now();
    return Object.values(this.cmsState.smartAttendanceSessions.upserts).filter(
      (s) => s && s.isActive && new Date(s.expiresAt).getTime() >= now
    );
  }

  findActiveSmartSessionByCode(codeInput) {
    const clean = typeof codeInput === 'string' ? codeInput.trim().toUpperCase() : '';
    if (clean.length < 4) return null;
    return this.getActiveSmartSessions().find((s) => (s.code || '').trim().toUpperCase() === clean) || null;
  }

  recordSmartCheckin(payload) {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, status: 400, errorCode: 'SESSION_INACTIVE', errorReason: 'Invalid check-in payload.' };
    }
    const { sessionId, student, authenticatedStudentId, deviceId, submittedCode, location } = payload;
    if (!student || !student.id || !student.usn || student.isActive === false) {
      return {
        ok: false,
        status: 400,
        errorCode: 'STUDENT_NOT_FOUND',
        errorReason: 'Student account is not registered or is currently inactive.'
      };
    }
    if (!authenticatedStudentId || student.id !== authenticatedStudentId) {
      return {
        ok: false,
        status: 403,
        errorCode: 'ID_MISMATCH',
        errorReason: 'Security Violation: Attendance can only be submitted for your own logged-in Student ID.'
      };
    }

    const session = isValidEntityId(sessionId)
      ? this.cmsState.smartAttendanceSessions.upserts[sessionId]
      : this.findActiveSmartSessionByCode(submittedCode);

    if (!session) {
      return {
        ok: false,
        status: 404,
        errorCode: 'SESSION_INACTIVE',
        errorReason: 'No active live attendance session was found for this code.'
      };
    }

    if (!session.isActive) {
      return {
        ok: false,
        status: 409,
        errorCode: 'SESSION_INACTIVE',
        errorReason: 'This attendance session has already been closed by the course instructor.'
      };
    }

    if (Date.now() > new Date(session.expiresAt).getTime()) {
      return {
        ok: false,
        status: 409,
        errorCode: 'SESSION_EXPIRED',
        errorReason: 'The temporary attendance code has expired.'
      };
    }

    if (
      student.departmentCode !== session.departmentCode ||
      Number(student.semester) !== Number(session.semester) ||
      String(student.section || '').toUpperCase() !== String(session.section || '').toUpperCase()
    ) {
      return {
        ok: false,
        status: 400,
        errorCode: 'CLASS_MISMATCH',
        errorReason: `Class mismatch: This attendance session is designated for ${session.departmentCode} Sem ${session.semester} Sec ${session.section}.`
      };
    }

    const cleanSubmitted = String(submittedCode || '').trim().toUpperCase();
    const cleanExpected = String(session.code || '').trim().toUpperCase();
    if (cleanSubmitted !== cleanExpected) {
      return {
        ok: false,
        status: 400,
        errorCode: 'INVALID_CODE',
        errorReason: 'The temporary attendance code entered is incorrect.'
      };
    }

    const entries = Array.isArray(session.entries) ? [...session.entries] : [];
    const normalizedUsn = student.usn.trim().toUpperCase();
    if (entries.some((e) => e.studentId === student.id || String(e.usn || '').trim().toUpperCase() === normalizedUsn)) {
      return {
        ok: false,
        status: 409,
        errorCode: 'ALREADY_RECORDED',
        errorReason: 'You have already submitted and verified attendance for this session.'
      };
    }

    if (deviceId) {
      const sameDeviceOther = entries.find((e) => e.deviceId && e.deviceId === deviceId && e.studentId !== student.id);
      if (sameDeviceOther) {
        return {
          ok: false,
          status: 403,
          errorCode: 'DEVICE_ALREADY_USED',
          errorReason: 'Anti-Proxy Protection: This device has already been used to submit attendance for another student in this lecture session.'
        };
      }
    }

    if (
      !location ||
      typeof location.latitude !== 'number' ||
      typeof location.longitude !== 'number' ||
      typeof location.accuracy !== 'number'
    ) {
      return {
        ok: false,
        status: 400,
        errorCode: 'LOW_ACCURACY',
        errorReason: 'Valid GPS coordinates are required.'
      };
    }

    const maxAcc = session.maxAccuracyMeters || 500;
    if (location.accuracy > maxAcc) {
      return {
        ok: false,
        status: 400,
        errorCode: 'LOW_ACCURACY',
        accuracyMeters: Math.round(location.accuracy),
        maxAccuracyMeters: maxAcc,
        errorReason: `Your device GPS accuracy is ±${Math.round(location.accuracy)}m, exceeding the permitted tolerance of ±${maxAcc}m.`
      };
    }

    const distanceMeters = calculateHaversineMeters(
      location.latitude,
      location.longitude,
      session.centerLatitude,
      session.centerLongitude
    );
    const radiusMeters = session.radiusMeters || 100;
    if (distanceMeters > radiusMeters) {
      return {
        ok: false,
        status: 400,
        errorCode: 'OUT_OF_GEOFENCE',
        distanceMeters,
        permittedRadiusMeters: radiusMeters,
        accuracyMeters: Math.round(location.accuracy),
        errorReason: `Location Verification Failed: Your device was detected ${distanceMeters}m away from ${session.classroomName} (permitted radius: ${radiusMeters}m).`
      };
    }

    const nowIso = new Date().toISOString();
    const entry = {
      studentId: student.id,
      usn: student.usn,
      studentName: student.name,
      status: 'present',
      method: 'automatic_gps',
      authenticatedStudentId,
      deviceId,
      verifiedAt: nowIso,
      distanceMeters,
      locationAccuracyMeters: Math.round(location.accuracy),
      remarks: `Own-ID + GPS + Code Verified (${distanceMeters}m from classroom center, ±${Math.round(location.accuracy)}m accuracy)`
    };

    const updatedEntries = [...entries, entry];
    const updatedSession = {
      ...session,
      entries: updatedEntries,
      presentCount: updatedEntries.length,
      updatedAt: nowIso
    };
    this.cmsState.smartAttendanceSessions.upserts[session.id] = updatedSession;
    this.saveCmsState();

    return {
      ok: true,
      isSuccess: true,
      distanceMeters,
      permittedRadiusMeters: radiusMeters,
      accuracyMeters: Math.round(location.accuracy),
      entry,
      session: updatedSession
    };
  }

  getBootstrapPayload(isAdminCaller) {
    return {
      siteSettingsPatch: this.cmsState.siteSettingsPatch,
      departments: this.getDepartmentOverrides(),
      gallery: this.getGallery(isAdminCaller, true),
      notices: this.getOverlaySnapshot('notices', (item) => (isAdminCaller ? true : item.status === 'published')),
      news: this.getOverlaySnapshot('news', (item) => (isAdminCaller ? true : item.status === 'published')),
      events: this.getOverlaySnapshot('events', (item) => (isAdminCaller ? true : item.status === 'published')),
      importantLinks: this.getOverlaySnapshot('importantLinks'),
      libraryBooks: this.getOverlaySnapshot('libraryBooks'),
      downloadCounts: { ...this.cmsState.downloadCounts },
      inquiries: isAdminCaller ? this.getOverlaySnapshot('inquiries') : { items: [], deletedIds: [] },
      students: isAdminCaller ? this.cmsState.students : null,
      subjects: this.cmsState.subjects,
      timeSlots: this.cmsState.timeSlots,
      attendanceSessions: this.getOverlaySnapshot('attendanceSessions'),
      smartAttendanceSessions: this.getActiveSmartSessions(),
      vtuResults: this.getOverlaySnapshot('vtuResults', (item) => (isAdminCaller ? true : item.status === 'published')),
      updatedAt: this.cmsState.updatedAt
    };
  }
}

export const cmsStore = new CmsStore();
