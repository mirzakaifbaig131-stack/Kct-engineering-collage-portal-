import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CmsStore, isSafeImageUrl } from '../../server/cmsStore.mjs';

test('isSafeImageUrl allows valid https, relative, and raster data URLs and blocks unsafe schemes', () => {
  assert.equal(isSafeImageUrl('https://images.unsplash.com/photo-123.jpg'), true);
  assert.equal(isSafeImageUrl('/campus/main.jpg'), true);
  assert.equal(isSafeImageUrl('data:image/jpeg;base64,AAAA'), true);
  assert.equal(isSafeImageUrl(''), true);

  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeImageUrl('//evil.example.com/x.png'), false);
});

test('deleting a photo persists deletion across restarts and hides it from public callers', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-cms-store-'));
  const galleryFilePath = path.join(tempDir, 'gallery.json');
  const departmentsFilePath = path.join(tempDir, 'departments.json');

  try {
    const store = new CmsStore({ galleryFilePath, departmentsFilePath });

    const initialSeed = [
      {
        id: 'gal-campus-front',
        title: 'Main Campus',
        category: 'Campus',
        imageUrl: 'https://example.com/campus.jpg',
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
    const restarted = new CmsStore({ galleryFilePath, departmentsFilePath });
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

test('department people collage updates persist cleanly across restarts', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-dept-store-'));
  const galleryFilePath = path.join(tempDir, 'gallery.json');
  const departmentsFilePath = path.join(tempDir, 'departments.json');

  try {
    const store = new CmsStore({ galleryFilePath, departmentsFilePath });
    const result = store.updateDepartment('dept-cse', {
      peopleCollage: [
        {
          id: 'p-1',
          name: 'Dr. HOD',
          roleTitle: 'HOD',
          category: 'HOD',
          imageUrl: 'https://example.com/hod.jpg',
          isLead: true
        }
      ]
    });
    assert.equal(result.ok, true);

    const restarted = new CmsStore({ galleryFilePath, departmentsFilePath });
    const overrides = restarted.getDepartmentOverrides().overrides;
    assert.ok(overrides['dept-cse']);
    const collage = overrides['dept-cse'].peopleCollage as Array<{ id: string }>;
    assert.equal(collage.length, 1);
    assert.equal(collage[0].id, 'p-1');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
