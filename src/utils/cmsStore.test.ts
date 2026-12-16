import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CmsStore, isSafeImageUrl } from '../../server/cmsStore.mjs';
import { DEFAULT_GALLERY_ITEMS, DEFAULT_DELETED_GALLERY_IDS } from '../../server/defaultGallery.mjs';

test('isSafeImageUrl allows valid https, relative, and raster data URLs and blocks unsafe schemes', () => {
  assert.equal(isSafeImageUrl('https://images.unsplash.com/photo-123.jpg'), true);
  assert.equal(isSafeImageUrl('/campus/main.jpg'), true);
  assert.equal(isSafeImageUrl('/gallery/sports-ground.jpg'), true);
  assert.equal(isSafeImageUrl('data:image/jpeg;base64,AAAA'), true);
  assert.equal(isSafeImageUrl(''), true);

  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeImageUrl('//evil.example.com/x.png'), false);
});

test('gallery falls back cleanly to the 9 bundled default images and retired deleted IDs when no runtime file exists', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-default-gallery-'));
  const galleryFilePath = path.join(tempDir, 'gallery.json');
  const departmentsFilePath = path.join(tempDir, 'departments.json');
  const cmsStateFilePath = path.join(tempDir, 'cms-state.json');

  try {
    const store = new CmsStore({ galleryFilePath, departmentsFilePath, cmsStateFilePath });
    const result = store.getGallery(false, true);

    assert.equal(result.initialized, true);
    assert.equal(result.items.length, 9);
    assert.deepEqual(
      result.items.map((item: { id: string }) => item.id),
      DEFAULT_GALLERY_ITEMS.map((item) => item.id)
    );
    assert.deepEqual(result.deletedIds, DEFAULT_DELETED_GALLERY_IDS);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('deleting a photo persists deletion across restarts and hides it from public callers', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-cms-store-'));
  const galleryFilePath = path.join(tempDir, 'gallery.json');
  const departmentsFilePath = path.join(tempDir, 'departments.json');
  const cmsStateFilePath = path.join(tempDir, 'cms-state.json');

  try {
    const store = new CmsStore({ galleryFilePath, departmentsFilePath, cmsStateFilePath });

    const initialSeed = [
      {
        id: 'gal-campus-front',
        title: 'Main Campus',
        category: 'Campus',
        imageUrl: '/gallery/main-academic-building.jpg',
        altText: 'Main building',
        status: 'published',
        createdAt: '2026-01-01T00:00:00.000Z'
      },
      {
        id: 'gal-library',
        title: 'Library',
        category: 'Library',
        imageUrl: 'https://example.com/library.jpg',
        altText: 'Library',
        status: 'published',
        createdAt: '2026-01-01T00:00:00.000Z'
      },
      {
        id: 'gal-draft',
        title: 'Internal Draft',
        category: 'Events',
        imageUrl: 'https://example.com/draft.jpg',
        altText: 'Draft photo',
        status: 'draft',
        createdAt: '2026-01-01T00:00:00.000Z'
      }
    ];

    const delResult = store.deleteGalleryItem('gal-library', initialSeed);
    assert.equal(delResult.ok, true);

    // Public read sees only remaining published photos and tracks deleted IDs
    const publicView = store.getGallery(false);
    assert.equal(publicView.initialized, true);
    assert.deepEqual(
      publicView.items.map((i: { id: string }) => i.id),
      ['gal-campus-front']
    );
    assert.equal(publicView.deletedIds.includes('gal-library'), true);

    // Admin read sees remaining published + draft photos, never deleted photo
    const adminView = store.getGallery(true);
    assert.deepEqual(
      adminView.items.map((i: { id: string }) => i.id),
      ['gal-campus-front', 'gal-draft']
    );

    // Simulate server restart: deleted photo stays permanently removed
    const restarted = new CmsStore({ galleryFilePath, departmentsFilePath, cmsStateFilePath });
    const afterRestartPublic = restarted.getGallery(false);
    assert.equal(afterRestartPublic.initialized, true);
    assert.deepEqual(
      afterRestartPublic.items.map((i: { id: string }) => i.id),
      ['gal-campus-front']
    );
    assert.equal(afterRestartPublic.deletedIds.includes('gal-library'), true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('department people collage updates and site settings persist cleanly across restarts', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-dept-store-'));
  const galleryFilePath = path.join(tempDir, 'gallery.json');
  const departmentsFilePath = path.join(tempDir, 'departments.json');
  const cmsStateFilePath = path.join(tempDir, 'cms-state.json');

  try {
    const store = new CmsStore({ galleryFilePath, departmentsFilePath, cmsStateFilePath });
    const deptResult = store.updateDepartment('dept-cse', {
      headOfDepartment: 'Dr. A. K. Sharma',
      laboratories: ['AI & ML Lab', 'Cloud Lab'],
      peopleCollage: [
        {
          id: 'p-1',
          name: 'Dr. HOD',
          role: 'Professor & HOD',
          category: 'HOD',
          imageUrl: 'https://example.com/hod.jpg',
          isLead: true
        }
      ]
    });
    assert.equal(deptResult.ok, true);

    const settingsResult = store.updateSiteSettings({
      tickerAnnouncement: 'Admissions Open 2026-27',
      principalName: 'Dr. Principal'
    });
    assert.equal(settingsResult.ok, true);

    const restarted = new CmsStore({ galleryFilePath, departmentsFilePath, cmsStateFilePath });
    const overrides = restarted.getDepartmentOverrides().overrides;
    assert.ok(overrides['dept-cse']);
    assert.equal(overrides['dept-cse'].headOfDepartment, 'Dr. A. K. Sharma');
    assert.deepEqual(overrides['dept-cse'].laboratories, ['AI & ML Lab', 'Cloud Lab']);
    const collage = overrides['dept-cse'].peopleCollage as Array<{ id: string; role: string }>;
    assert.equal(collage.length, 1);
    assert.equal(collage[0].id, 'p-1');
    assert.equal(collage[0].role, 'Professor & HOD');

    const publicBoot = restarted.getBootstrapPayload(false);
    assert.equal(publicBoot.siteSettingsPatch?.tickerAnnouncement, 'Admissions Open 2026-27');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('bootstrap omits admin drafts, students PII, and inquiries for public callers', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-boot-rbac-'));
  const galleryFilePath = path.join(tempDir, 'gallery.json');
  const departmentsFilePath = path.join(tempDir, 'departments.json');
  const cmsStateFilePath = path.join(tempDir, 'cms-state.json');

  try {
    const store = new CmsStore({ galleryFilePath, departmentsFilePath, cmsStateFilePath });
    store.upsertOverlayItem('notices', { id: 'not-pub', title: 'Exam Schedule', status: 'published' });
    store.upsertOverlayItem('notices', { id: 'not-draft', title: 'Secret Draft', status: 'draft' });
    store.upsertOverlayItem('inquiries', { id: 'inq-1', name: 'Parent', email: 'p@example.com', phone: '9999999999', message: 'Fee info', status: 'new' });
    store.setStudents([
      {
        id: 'std-1',
        name: 'Ayesha',
        usn: '3KC23CS001',
        departmentCode: 'CSE',
        semester: 5,
        section: 'A',
        phone: '9876543210',
        status: 'active'
      }
    ]);

    const publicBoot = store.getBootstrapPayload(false);
    assert.equal(publicBoot.notices.items.some((n: { id: string }) => n.id === 'not-pub'), true);
    assert.equal(publicBoot.notices.items.some((n: { id: string }) => n.id === 'not-draft'), false);
    assert.equal(publicBoot.inquiries.items.length, 0);
    assert.equal(publicBoot.students, null);

    const adminBoot = store.getBootstrapPayload(true);
    assert.equal(adminBoot.notices.items.some((n: { id: string }) => n.id === 'not-draft'), true);
    assert.equal(adminBoot.inquiries.items.length, 1);
    assert.equal(adminBoot.students?.length, 1);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('verifyStudentCredentials and recordSmartCheckin enforce PIN, geofence, anti-proxy deviceId, and duplicate prevention', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-smart-checkin-'));
  const galleryFilePath = path.join(tempDir, 'gallery.json');
  const departmentsFilePath = path.join(tempDir, 'departments.json');
  const cmsStateFilePath = path.join(tempDir, 'cms-state.json');

  try {
    const store = new CmsStore({ galleryFilePath, departmentsFilePath, cmsStateFilePath });
    store.setStudents([
      {
        id: 'std-1',
        name: 'Kaif',
        usn: '3KC23CS010',
        departmentCode: 'CSE',
        semester: 5,
        section: 'A',
        phone: '9876544321',
        status: 'active',
        isActive: true
      },
      {
        id: 'std-2',
        name: 'Riya',
        usn: '3KC23CS011',
        departmentCode: 'CSE',
        semester: 5,
        section: 'A',
        phone: '9876549999',
        status: 'active',
        isActive: true
      }
    ]);

    assert.equal(store.verifyStudentCredentials('3KC23CS010', '0000').ok, false);
    const verified = store.verifyStudentCredentials('3kc23cs010', '4321');
    assert.equal(verified.ok, true);
    assert.equal(verified.student?.id, 'std-1');

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    store.upsertSmartSession({
      id: 'smart-1',
      code: '482910',
      departmentCode: 'CSE',
      semester: 5,
      section: 'A',
      centerLatitude: 17.3297,
      centerLongitude: 76.8343,
      radiusMeters: 100,
      isActive: true,
      expiresAt,
      entries: []
    });

    // Outside geofence fails
    const farCheckin = store.recordSmartCheckin({
      sessionId: 'smart-1',
      student: verified.student,
      authenticatedStudentId: 'std-1',
      deviceId: 'dev-1',
      submittedCode: '482910',
      location: { latitude: 17.3497, longitude: 76.8343, accuracy: 15 }
    });
    assert.equal(farCheckin.ok, false);
    assert.equal(farCheckin.errorCode, 'OUT_OF_GEOFENCE');

    // Inside geofence succeeds
    const validCheckin = store.recordSmartCheckin({
      sessionId: 'smart-1',
      student: verified.student,
      authenticatedStudentId: 'std-1',
      deviceId: 'dev-1',
      submittedCode: '482910',
      location: { latitude: 17.3297, longitude: 76.8343, accuracy: 12 }
    });
    assert.equal(validCheckin.ok, true);

    // Duplicate USN blocked
    const dupCheckin = store.recordSmartCheckin({
      sessionId: 'smart-1',
      student: verified.student,
      authenticatedStudentId: 'std-1',
      deviceId: 'dev-2',
      submittedCode: '482910',
      location: { latitude: 17.3297, longitude: 76.8343, accuracy: 12 }
    });
    assert.equal(dupCheckin.ok, false);
    assert.equal(dupCheckin.errorCode, 'ALREADY_RECORDED');

    // Proxy device check-in from same deviceId blocked
    const proxyCheckin = store.recordSmartCheckin({
      sessionId: 'smart-1',
      student: {
        id: 'std-2',
        usn: '3KC23CS011',
        name: 'Riya',
        departmentCode: 'CSE',
        semester: 5,
        section: 'A',
        isActive: true
      },
      authenticatedStudentId: 'std-2',
      deviceId: 'dev-1',
      submittedCode: '482910',
      location: { latitude: 17.3297, longitude: 76.8343, accuracy: 12 }
    });
    assert.equal(proxyCheckin.ok, false);
    assert.equal(proxyCheckin.errorCode, 'DEVICE_ALREADY_USED');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
