import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 12;
const HEX_REGEX = /^[0-9a-f]+$/i;

function base64UrlEncode(input) {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function safeEqualStrings(a, b) {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashPasswordScrypt(password, salt) {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64);
  return {
    algorithm: 'scrypt',
    salt: actualSalt,
    hashHex: derived.toString('hex'),
    claimedAt: new Date().toISOString()
  };
}

export function verifyPasswordScrypt(password, stored) {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const storedBuf = Buffer.from(stored.hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function isValidStoredHash(value) {
  if (!value || typeof value !== 'object') return false;
  return (
    typeof value.salt === 'string' &&
    value.salt.length >= 16 &&
    value.salt.length <= 128 &&
    HEX_REGEX.test(value.salt) &&
    typeof value.hashHex === 'string' &&
    value.hashHex.length === 128 &&
    HEX_REGEX.test(value.hashHex)
  );
}

export class AdminAuthManager {
  constructor(options = {}) {
    this.claimedHash = null;
    this.revokedJtis = new Set();
    this.rateLimits = new Map();
    this.ephemeralSecret = crypto.randomBytes(32).toString('hex');
    this.getEnvPassword = options.getEnvPassword ?? (() => process.env.ADMIN_PASSWORD);
    this.getSessionSecret = options.getSessionSecret ?? (() => process.env.ADMIN_SESSION_SECRET);
    this.adminEmail = options.adminEmail ?? 'mirzasaifbaig131@gmail.com';
    const defaultDataDir = process.env.VERCEL
      ? path.join(os.tmpdir(), 'kct-data')
      : path.resolve(process.cwd(), '.data');
    this.storeFilePath =
      options.storeFilePath === undefined
        ? path.join(defaultDataDir, 'admin-auth.json')
        : options.storeFilePath;
    this.claimedHash = this.loadPersistedHash();
  }

  loadPersistedHash() {
    if (!this.storeFilePath) return null;
    try {
      if (!fs.existsSync(this.storeFilePath)) return null;
      const raw = fs.readFileSync(this.storeFilePath, 'utf8');
      const parsed = JSON.parse(raw);
      return isValidStoredHash(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  persistClaimedHash(record) {
    if (!this.storeFilePath) return;
    try {
      const dir = path.dirname(this.storeFilePath);
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmpPath = `${this.storeFilePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      const serialized = JSON.stringify(
        {
          algorithm: 'scrypt',
          salt: record.salt,
          hashHex: record.hashHex,
          claimedAt: record.claimedAt || new Date().toISOString()
        },
        null,
        2
      );
      fs.writeFileSync(tmpPath, serialized, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpPath, this.storeFilePath);
    } catch (err) {
      console.error('Failed to persist admin credential hash:', err);
    }
  }

  signingKey() {
    const envSecret = this.getSessionSecret()?.trim();
    if (envSecret && envSecret.length >= 16) return envSecret;

    const envPass = this.getConfiguredEnvPassword();
    if (envPass !== null) {
      return crypto
        .createHmac('sha256', 'kct-admin-session-signing-key-v1')
        .update(`${envPass}|${process.env.VERCEL_PROJECT_ID || 'local-node'}`)
        .digest('hex');
    }

    if (this.claimedHash !== null) {
      return crypto
        .createHmac('sha256', 'kct-admin-claimed-signing-key-v1')
        .update(`${this.claimedHash.salt}:${this.claimedHash.hashHex}`)
        .digest('hex');
    }

    return this.ephemeralSecret;
  }

  getConfiguredEnvPassword() {
    const raw = this.getEnvPassword();
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  getStatus() {
    if (this.getConfiguredEnvPassword() !== null) {
      return { configured: true, needsSetup: false, source: 'env' };
    }
    if (this.claimedHash !== null) {
      return { configured: true, needsSetup: false, source: 'claimed' };
    }
    return { configured: false, needsSetup: true, source: 'none' };
  }

  checkRateLimit(clientKey, now = Date.now()) {
    const existing = this.rateLimits.get(clientKey);
    if (!existing || now >= existing.resetAt) {
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (existing.count >= RATE_LIMIT_MAX_ATTEMPTS) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
      };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  recordFailedAttempt(clientKey, now = Date.now()) {
    const existing = this.rateLimits.get(clientKey);
    if (!existing || now >= existing.resetAt) {
      this.rateLimits.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
      return;
    }
    existing.count += 1;
  }

  clearRateLimit(clientKey) {
    this.rateLimits.delete(clientKey);
  }

  claimFirstRunPassword(password, clientKey = 'setup') {
    const limitCheck = this.checkRateLimit(clientKey);
    if (!limitCheck.allowed) {
      return {
        ok: false,
        status: 429,
        error: `Too many attempts. Try again in ${limitCheck.retryAfterSeconds} seconds.`
      };
    }

    if (this.getConfiguredEnvPassword() !== null || this.claimedHash !== null) {
      return {
        ok: false,
        status: 409,
        error: 'Administrator password is already configured. Please sign in.'
      };
    }

    if (typeof password !== 'string') {
      this.recordFailedAttempt(clientKey);
      return { ok: false, status: 400, error: 'Password must be a valid string.' };
    }

    const trimmed = password.trim();
    if (trimmed.length < 6 || trimmed.length > 128) {
      this.recordFailedAttempt(clientKey);
      return { ok: false, status: 400, error: 'Password must be between 6 and 128 characters.' };
    }

    const hashed = hashPasswordScrypt(trimmed);
    this.claimedHash = hashed;
    this.persistClaimedHash(hashed);
    this.clearRateLimit(clientKey);
    const { token, payload } = this.issueToken();
    return { ok: true, token, admin: payload };
  }

  verifyLogin(password, clientKey) {
    const limitCheck = this.checkRateLimit(clientKey);
    if (!limitCheck.allowed) {
      return {
        ok: false,
        status: 429,
        error: `Too many failed attempts. Try again in ${limitCheck.retryAfterSeconds} seconds.`
      };
    }

    if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
      this.recordFailedAttempt(clientKey);
      return { ok: false, status: 400, error: 'Please enter the administrator password.' };
    }

    const envPass = this.getConfiguredEnvPassword();
    if (envPass !== null) {
      if (safeEqualStrings(password, envPass)) {
        this.clearRateLimit(clientKey);
        const { token, payload } = this.issueToken();
        return { ok: true, token, admin: payload };
      }
      this.recordFailedAttempt(clientKey);
      return { ok: false, status: 401, error: 'Incorrect administrator password.' };
    }

    if (this.claimedHash !== null) {
      if (verifyPasswordScrypt(password, this.claimedHash)) {
        this.clearRateLimit(clientKey);
        const { token, payload } = this.issueToken();
        return { ok: true, token, admin: payload };
      }
      this.recordFailedAttempt(clientKey);
      return { ok: false, status: 401, error: 'Incorrect administrator password.' };
    }

    return {
      ok: false,
      status: 409,
      error: 'Administrator password has not been set up yet.'
    };
  }

  issueToken(nowSeconds = Math.floor(Date.now() / 1000)) {
    const payload = {
      uid: 'kct-admin',
      email: this.adminEmail,
      displayName: 'College Administrator',
      role: 'superadmin',
      jti: crypto.randomUUID(),
      iat: nowSeconds,
      exp: nowSeconds + SESSION_TTL_SECONDS
    };
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signature = crypto
      .createHmac('sha256', this.signingKey())
      .update(encodedPayload)
      .digest('base64url');
    return {
      token: `${encodedPayload}.${signature}`,
      payload
    };
  }

  verifyToken(token, nowSeconds = Math.floor(Date.now() / 1000)) {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) return null;

    const expectedSig = crypto
      .createHmac('sha256', this.signingKey())
      .update(encodedPayload)
      .digest('base64url');

    if (!safeEqualStrings(providedSig, expectedSig)) {
      return null;
    }

    try {
      const parsed = JSON.parse(base64UrlDecode(encodedPayload));
      if (!parsed || typeof parsed.jti !== 'string' || typeof parsed.exp !== 'number') {
        return null;
      }
      if (parsed.exp <= nowSeconds) return null;
      if (this.revokedJtis.has(parsed.jti)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  revokeToken(token) {
    const verified = this.verifyToken(token);
    if (verified) {
      this.revokedJtis.add(verified.jti);
    }
  }
}

export const adminAuthManager = new AdminAuthManager();
