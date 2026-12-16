import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  AdminAuthManager,
  hashPasswordScrypt,
  verifyPasswordScrypt
} from '../../server/adminAuth.mjs';

test('scrypt password hashing verifies matching password and rejects wrong password', () => {
  const hashed = hashPasswordScrypt('test-pass-2026');
  assert.equal(verifyPasswordScrypt('test-pass-2026', hashed), true);
  assert.equal(verifyPasswordScrypt('wrong-pass', hashed), false);
});

test('first-run setup claims password once, locks setup, and authenticates valid login', () => {
  const manager = new AdminAuthManager({
    getEnvPassword: () => undefined,
    getSessionSecret: () => 'unit-test-signing-secret-1234567890',
    storeFilePath: null
  });

  assert.equal(manager.getStatus().needsSetup, true);

  const claim = manager.claimFirstRunPassword('sample-admin-pass');
  assert.equal(claim.ok, true);
  if (!claim.ok) return;

  assert.equal(manager.getStatus().needsSetup, false);

  // Second claim must be rejected (locked)
  const secondClaim = manager.claimFirstRunPassword('another-pass');
  assert.equal(secondClaim.ok, false);
  if (!secondClaim.ok) {
    assert.equal(secondClaim.status, 409);
  }

  // Wrong password rejected
  const badLogin = manager.verifyLogin('wrong-pass', '127.0.0.1');
  assert.equal(badLogin.ok, false);
  if (!badLogin.ok) {
    assert.equal(badLogin.status, 401);
  }

  // Correct password succeeds and issues verifiable Bearer token
  const goodLogin = manager.verifyLogin('sample-admin-pass', '127.0.0.1');
  assert.equal(goodLogin.ok, true);
  if (!goodLogin.ok) return;

  const verified = manager.verifyToken(goodLogin.token);
  assert.ok(verified);
  assert.equal(verified?.role, 'superadmin');

  // Revocation invalidates token immediately
  manager.revokeToken(goodLogin.token);
  assert.equal(manager.verifyToken(goodLogin.token), null);
});

test('configured env ADMIN_PASSWORD overrides setup and verifies across instances', () => {
  const manager = new AdminAuthManager({
    getEnvPassword: () => 'env-override-pass',
    getSessionSecret: () => undefined,
    storeFilePath: null
  });

  assert.equal(manager.getStatus().needsSetup, false);
  assert.equal(manager.getStatus().source, 'env');

  const claim = manager.claimFirstRunPassword('attempt-claim');
  assert.equal(claim.ok, false);

  const ok = manager.verifyLogin('env-override-pass', '10.0.0.1');
  assert.equal(ok.ok, true);
  if (!ok.ok) return;

  // Separate serverless instance with same ADMIN_PASSWORD verifies token cleanly
  const secondInstance = new AdminAuthManager({
    getEnvPassword: () => 'env-override-pass',
    getSessionSecret: () => undefined,
    storeFilePath: null
  });
  assert.equal(secondInstance.verifyToken(ok.token)?.role, 'superadmin');
});

test('claimed salted scrypt hash persists across server restarts without storing plaintext', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kct-admin-auth-'));
  const storePath = path.join(tempDir, 'admin-auth.json');

  try {
    const firstBoot = new AdminAuthManager({
      getEnvPassword: () => undefined,
      getSessionSecret: () => 'unit-test-signing-secret-1234567890',
      storeFilePath: storePath
    });
    assert.equal(firstBoot.getStatus().needsSetup, true);

    const claim = firstBoot.claimFirstRunPassword('persistent-secret-99');
    assert.equal(claim.ok, true);

    const diskContents = fs.readFileSync(storePath, 'utf8');
    assert.equal(diskContents.includes('persistent-secret-99'), false);
    assert.equal(diskContents.includes('"algorithm": "scrypt"'), true);

    // Simulate a server restart with a brand-new manager pointing at the same store
    const afterRestart = new AdminAuthManager({
      getEnvPassword: () => undefined,
      getSessionSecret: () => 'unit-test-signing-secret-1234567890',
      storeFilePath: storePath
    });
    assert.equal(afterRestart.getStatus().needsSetup, false);
    assert.equal(afterRestart.getStatus().configured, true);
    assert.equal(afterRestart.verifyLogin('persistent-secret-99', '127.0.0.1').ok, true);
    assert.equal(afterRestart.verifyLogin('wrong-password', '127.0.0.1').ok, false);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
