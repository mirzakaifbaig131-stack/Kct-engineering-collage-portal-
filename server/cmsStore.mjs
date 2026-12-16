import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_GALLERY_ITEMS = 200;
const MAX_DELETED_IDS = 1000;
const MAX_IMAGE_URL_LEN = 6_000_000; // supports compressed base64 data URLs safely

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

function atomicWriteJson(filePath, payload) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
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

    this.galleryState = this.loadGalleryState();
    this.departmentState = this.loadDepartmentState();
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

  seedGalleryIfUninitialized(currentItems) {
    if (this.galleryState.initialized) return;
    if (Array.isArray(currentItems)) {
      const deletedSet = new Set(this.galleryState.deletedIds);
      const valid = currentItems
        .map(sanitizeGalleryItem)
        .filter((item) => item !== null && !deletedSet.has(item.id))
        .slice(0, MAX_GALLERY_ITEMS);
      this.galleryState.items = valid;
    }
    this.galleryState.initialized = true;
  }

  getGallery(includeDrafts) {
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
      'overview',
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
    if (typeof record.intake === 'number' && Number.isFinite(record.intake)) {
      sanitizedPatch.intake = Math.max(0, Math.min(1000, Math.round(record.intake)));
    }

    if (Array.isArray(record.peopleCollage)) {
      const cleanedPeople = [];
      for (const rawPerson of record.peopleCollage.slice(0, 60)) {
        if (!rawPerson || typeof rawPerson !== 'object') continue;
        const p = rawPerson;
        if (!isValidEntityId(p.id)) continue;
        if (typeof p.name !== 'string' || p.name.trim().length === 0) continue;
        if (!isSafeImageUrl(p.imageUrl ?? '')) continue;
        cleanedPeople.push({
          id: p.id,
          name: p.name.trim().slice(0, 120),
          roleTitle: typeof p.roleTitle === 'string' ? p.roleTitle.trim().slice(0, 120) : '',
          category: typeof p.category === 'string' ? p.category.trim().slice(0, 40) : 'Faculty',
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
}

export const cmsStore = new CmsStore();
