import type {
  AttendanceSession,
  AttendanceSyncQueueItem,
  AttendanceSyncStatus,
  StudentAttendanceEntry
} from '../types/index.ts';

export interface DedupeSessionKeyInput {
  departmentCode: string;
  semester: number;
  section: string;
  subjectId: string;
  date: string;
  slotOrHour: string;
}

/**
 * Normalizes a string segment into a lowercase alphanumeric/hyphen token.
 */
function normalizeSegment(value: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Deterministic lightweight 32-bit FNV-1a hash encoded in base36 for compact Firestore IDs.
 */
function shortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
}

/**
 * Computes a canonical deduplication key representing a unique lecture attendance slot:
 * (departmentCode, semester, section, subjectId, date, slotOrHour).
 */
export function buildAttendanceDedupeKey(input: DedupeSessionKeyInput): string {
  const dept = (input.departmentCode || '').trim().toUpperCase();
  const sem = Number(input.semester) || 0;
  const sec = (input.section || '').trim().toUpperCase();
  const sub = (input.subjectId || '').trim().toLowerCase();
  const date = (input.date || '').trim();
  const slot = (input.slotOrHour || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${dept}|${sem}|${sec}|${sub}|${date}|${slot}`;
}

/**
 * Builds a deterministic, Firestore-rules-compliant document ID (^[a-zA-Z0-9_\-]+$, <= 128 chars)
 * so repeated offline saves or retries for the exact same class slot always target the same document.
 */
export function buildDeterministicSessionId(input: DedupeSessionKeyInput): string {
  const dedupeKey = buildAttendanceDedupeKey(input);
  const dept = normalizeSegment(input.departmentCode || 'dept').slice(0, 10) || 'dept';
  const sem = String(Number(input.semester) || 0);
  const sec = normalizeSegment(input.section || 'a').slice(0, 6) || 'a';
  const sub = normalizeSegment(input.subjectId || 'sub').slice(0, 24) || 'sub';
  const date = normalizeSegment(input.date || 'date').slice(0, 12) || 'date';
  const hash = shortHash(dedupeKey);
  return `att-${dept}-s${sem}-${sec}-${sub}-${date}-${hash}`.slice(0, 120);
}

/**
 * Recursively strips `undefined` values so Firestore setDoc/updateDoc calls never fail validation.
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        clean[k] = sanitizeForFirestore(v);
      }
    });
    return clean as T;
  }
  return value;
}

/**
 * Upserts an AttendanceSession into a session list with strict duplicate prevention
 * by both `id` and canonical `dedupeKey`.
 */
export function upsertDeduplicatedSession(
  existingSessions: AttendanceSession[],
  incoming: AttendanceSession
): { sessions: AttendanceSession[]; savedSession: AttendanceSession; wasDuplicateMerged: boolean } {
  const incomingKey = incoming.dedupeKey || buildAttendanceDedupeKey(incoming);

  const matchIndex = existingSessions.findIndex((s) => {
    if (s.id === incoming.id) return true;
    const key = s.dedupeKey || buildAttendanceDedupeKey(s);
    return key === incomingKey;
  });

  if (matchIndex >= 0) {
    const previous = existingSessions[matchIndex];
    const merged: AttendanceSession = {
      ...previous,
      ...incoming,
      id: previous.id,
      dedupeKey: incomingKey,
      createdAt: previous.createdAt || incoming.createdAt
    };

    const next = [...existingSessions];
    next[matchIndex] = merged;

    // Remove any accidental legacy duplicates that share the same dedupeKey
    const deduped = next.filter((s, idx) => {
      if (idx === matchIndex) return true;
      const key = s.dedupeKey || buildAttendanceDedupeKey(s);
      return key !== incomingKey && s.id !== merged.id;
    });

    return { sessions: deduped, savedSession: merged, wasDuplicateMerged: true };
  }

  const normalized: AttendanceSession = {
    ...incoming,
    dedupeKey: incomingKey
  };

  return {
    sessions: [normalized, ...existingSessions],
    savedSession: normalized,
    wasDuplicateMerged: false
  };
}

/**
 * Inserts or coalesces a pending sync job into the persistent sync queue.
 * Guarantees at most one queue entry per unique `dedupeKey` / `sessionId`.
 */
export function enqueueOrCoalesceSyncItem(
  queue: AttendanceSyncQueueItem[],
  session: AttendanceSession,
  status: AttendanceSyncStatus = 'pending'
): { queue: AttendanceSyncQueueItem[]; item: AttendanceSyncQueueItem } {
  const dedupeKey = session.dedupeKey || buildAttendanceDedupeKey(session);
  const now = new Date().toISOString();

  const existingIndex = queue.findIndex(
    (q) => q.sessionId === session.id || q.dedupeKey === dedupeKey
  );

  const label = `${session.subjectCode} · ${session.departmentCode} Sem ${session.semester} Sec ${session.section}`;
  const sublabel = `${session.date} · ${session.slotOrHour} (${session.presentCount}P / ${session.absentCount}A)`;

  if (existingIndex >= 0) {
    const existing = queue[existingIndex];
    const updatedItem: AttendanceSyncQueueItem = {
      ...existing,
      id: session.id,
      sessionId: session.id,
      dedupeKey,
      label,
      sublabel,
      method: session.method || existing.method || 'manual',
      status,
      lastError: status === 'pending' ? undefined : existing.lastError,
      payloadUpdatedAt: session.updatedAt || now
    };
    const nextQueue = [...queue];
    nextQueue[existingIndex] = updatedItem;
    return { queue: nextQueue, item: updatedItem };
  }

  const newItem: AttendanceSyncQueueItem = {
    id: session.id,
    entityType: 'attendanceSession',
    sessionId: session.id,
    dedupeKey,
    label,
    sublabel,
    method: session.method || 'manual',
    status,
    retryCount: 0,
    queuedAt: now,
    payloadUpdatedAt: session.updatedAt || now
  };

  return { queue: [newItem, ...queue], item: newItem };
}

/**
 * Merges remote Firestore sessions into local sessions without ever overwriting
 * unsynced local offline edits (pending / syncing / failed).
 */
export function mergeRemoteWithLocalSessions(
  localSessions: AttendanceSession[],
  remoteSessions: AttendanceSession[],
  syncQueue: AttendanceSyncQueueItem[]
): AttendanceSession[] {
  const protectedKeys = new Set<string>();
  const protectedIds = new Set<string>();

  syncQueue.forEach((item) => {
    if (item.status === 'pending' || item.status === 'syncing' || item.status === 'failed') {
      protectedKeys.add(item.dedupeKey);
      protectedIds.add(item.sessionId);
    }
  });

  localSessions.forEach((sess) => {
    if (
      sess.syncStatus === 'pending' ||
      sess.syncStatus === 'syncing' ||
      sess.syncStatus === 'failed'
    ) {
      protectedIds.add(sess.id);
      protectedKeys.add(sess.dedupeKey || buildAttendanceDedupeKey(sess));
    }
  });

  const byKey = new Map<string, AttendanceSession>();

  // Seed map with normalized local sessions first
  localSessions.forEach((sess) => {
    const key = sess.dedupeKey || buildAttendanceDedupeKey(sess);
    const normalized: AttendanceSession = { ...sess, dedupeKey: key };
    const prev = byKey.get(key);
    if (!prev || (normalized.updatedAt || '') >= (prev.updatedAt || '')) {
      byKey.set(key, normalized);
    }
  });

  // Merge remote Firestore records unless local has unsynced edits
  remoteSessions.forEach((remote) => {
    const key = remote.dedupeKey || buildAttendanceDedupeKey(remote);
    if (protectedKeys.has(key) || protectedIds.has(remote.id)) {
      return;
    }

    const normalizedRemote: AttendanceSession = {
      ...remote,
      dedupeKey: key,
      syncStatus: 'synced',
      lastSyncedAt: remote.lastSyncedAt || remote.updatedAt || new Date().toISOString()
    };

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, normalizedRemote);
      return;
    }

    const remoteTime = normalizedRemote.updatedAt || '';
    const localTime = existing.updatedAt || '';
    if (remoteTime >= localTime || existing.syncStatus !== 'synced') {
      byKey.set(key, normalizedRemote);
    }
  });

  return Array.from(byKey.values()).sort(
    (a, b) =>
      (b.date || '').localeCompare(a.date || '') ||
      (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
  );
}

/**
 * Merges a verified student entry into a Smart GPS session entry list with strict
 * duplicate-student and anti-proxy device checks.
 */
export function mergeSmartSessionEntries(
  existingEntries: StudentAttendanceEntry[],
  incomingEntry: StudentAttendanceEntry
): {
  entries: StudentAttendanceEntry[];
  added: boolean;
  reason?: 'DUPLICATE_STUDENT' | 'DEVICE_ALREADY_USED';
} {
  const normalizedUsn = incomingEntry.usn.trim().toUpperCase();

  const alreadyExists = existingEntries.some(
    (e) => e.studentId === incomingEntry.studentId || e.usn.trim().toUpperCase() === normalizedUsn
  );
  if (alreadyExists) {
    return { entries: existingEntries, added: false, reason: 'DUPLICATE_STUDENT' };
  }

  if (incomingEntry.method === 'automatic_gps' && incomingEntry.deviceId) {
    const sameDeviceOtherStudent = existingEntries.some(
      (e) =>
        e.deviceId &&
        e.deviceId === incomingEntry.deviceId &&
        e.studentId !== incomingEntry.studentId
    );
    if (sameDeviceOtherStudent) {
      return { entries: existingEntries, added: false, reason: 'DEVICE_ALREADY_USED' };
    }
  }

  return {
    entries: [...existingEntries, incomingEntry],
    added: true
  };
}

/**
 * Computes sync queue counts across all four lifecycle states.
 */
export function computeSyncSummary(
  queue: AttendanceSyncQueueItem[],
  sessions: AttendanceSession[]
): {
  pendingCount: number;
  syncingCount: number;
  failedCount: number;
  syncedCount: number;
  totalQueueCount: number;
} {
  let pendingCount = 0;
  let syncingCount = 0;
  let failedCount = 0;

  queue.forEach((item) => {
    if (item.status === 'pending') pendingCount += 1;
    else if (item.status === 'syncing') syncingCount += 1;
    else if (item.status === 'failed') failedCount += 1;
  });

  const syncedCount = sessions.filter((s) => s.syncStatus === 'synced').length;

  return {
    pendingCount,
    syncingCount,
    failedCount,
    syncedCount,
    totalQueueCount: pendingCount + syncingCount + failedCount
  };
}
