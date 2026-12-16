import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAttendanceDedupeKey,
  buildDeterministicSessionId,
  computeSyncSummary,
  enqueueOrCoalesceSyncItem,
  mergeRemoteWithLocalSessions,
  mergeSmartSessionEntries,
  sanitizeForFirestore,
  upsertDeduplicatedSession
} from './attendanceSync.ts';
import type {
  AttendanceSession,
  AttendanceSyncQueueItem,
  StudentAttendanceEntry
} from '../types/index.ts';

function makeSession(overrides: Partial<AttendanceSession> = {}): AttendanceSession {
  return {
    id: 'att-cse-s5-a-sub-cs51-2026-12-07-abc1234',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-cs51',
    subjectCode: '21CS51',
    subjectName: 'Software Engineering',
    date: '2026-12-07',
    slotOrHour: 'Hour 1 (09:00 - 10:00 AM)',
    entries: [
      {
        studentId: 'stu-1',
        usn: '3KC22CS001',
        studentName: 'Aarav Kulkarni',
        status: 'present',
        method: 'manual'
      }
    ],
    totalStudents: 1,
    presentCount: 1,
    absentCount: 0,
    lateCount: 0,
    excusedCount: 0,
    recordedBy: 'mirzasaifbaig131@gmail.com',
    method: 'manual',
    createdAt: '2026-12-07T09:05:00.000Z',
    updatedAt: '2026-12-07T09:05:00.000Z',
    syncStatus: 'pending',
    ...overrides
  };
}

test('buildAttendanceDedupeKey and buildDeterministicSessionId are deterministic and Firestore-ID safe', () => {
  const key1 = buildAttendanceDedupeKey({
    departmentCode: ' cse ',
    semester: 5,
    section: 'a',
    subjectId: 'SUB-CS51',
    date: '2026-12-07',
    slotOrHour: 'Hour 1   (09:00 - 10:00 AM)'
  });
  const key2 = buildAttendanceDedupeKey({
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-cs51',
    date: '2026-12-07',
    slotOrHour: 'hour 1 (09:00 - 10:00 am)'
  });

  assert.equal(key1, key2);

  const id1 = buildDeterministicSessionId({
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-cs51',
    date: '2026-12-07',
    slotOrHour: 'Hour 1 (09:00 - 10:00 AM)'
  });
  const id2 = buildDeterministicSessionId({
    departmentCode: 'cse',
    semester: 5,
    section: 'a',
    subjectId: 'SUB-CS51',
    date: '2026-12-07',
    slotOrHour: 'Hour 1 (09:00 - 10:00 AM)'
  });

  assert.equal(id1, id2);
  assert.ok(id1.length <= 128);
  assert.match(id1, /^[a-zA-Z0-9_-]+$/);
});

test('upsertDeduplicatedSession prevents duplicate records for the same class slot', () => {
  const initial = makeSession({ id: 'sess-original', presentCount: 1, absentCount: 0 });
  const duplicateSlotUpdate = makeSession({
    id: 'sess-new-random-id',
    presentCount: 0,
    absentCount: 1,
    updatedAt: '2026-12-07T09:15:00.000Z'
  });

  const res = upsertDeduplicatedSession([initial], duplicateSlotUpdate);
  assert.equal(res.wasDuplicateMerged, true);
  assert.equal(res.sessions.length, 1);
  assert.equal(res.savedSession.id, 'sess-original');
  assert.equal(res.savedSession.absentCount, 1);
  assert.equal(res.savedSession.createdAt, initial.createdAt);
});

test('enqueueOrCoalesceSyncItem coalesces repeated offline edits into one pending sync item', () => {
  const sessV1 = makeSession({ id: 'att-1', presentCount: 1, absentCount: 0 });
  const step1 = enqueueOrCoalesceSyncItem([], sessV1, 'pending');
  assert.equal(step1.queue.length, 1);
  assert.equal(step1.item.status, 'pending');

  const sessV2 = makeSession({
    id: 'att-1',
    presentCount: 0,
    absentCount: 1,
    updatedAt: '2026-12-07T09:20:00.000Z'
  });
  const step2 = enqueueOrCoalesceSyncItem(step1.queue, sessV2, 'pending');
  assert.equal(step2.queue.length, 1);
  assert.match(step2.item.sublabel, /0P \/ 1A/);
  assert.equal(step2.item.payloadUpdatedAt, '2026-12-07T09:20:00.000Z');
});

test('mergeRemoteWithLocalSessions protects unsynced offline edits while hydrating synced remote sessions', () => {
  const localPending = makeSession({
    id: 'att-offline-1',
    date: '2026-12-07',
    presentCount: 1,
    absentCount: 0,
    notes: 'Updated offline during outage',
    syncStatus: 'pending',
    updatedAt: '2026-12-07T09:10:00.000Z'
  });

  const staleRemoteSameSlot = makeSession({
    id: 'att-offline-1',
    date: '2026-12-07',
    presentCount: 0,
    absentCount: 1,
    notes: 'Older remote state',
    syncStatus: 'synced',
    updatedAt: '2026-12-07T09:05:00.000Z'
  });

  const remoteOtherDay = makeSession({
    id: 'att-remote-2',
    date: '2026-12-06',
    presentCount: 1,
    absentCount: 0,
    syncStatus: 'synced',
    updatedAt: '2026-12-06T10:00:00.000Z'
  });

  const pendingQueue: AttendanceSyncQueueItem[] = [
    {
      id: localPending.id,
      entityType: 'attendanceSession',
      sessionId: localPending.id,
      dedupeKey: buildAttendanceDedupeKey(localPending),
      label: '21CS51 · CSE Sem 5 Sec A',
      sublabel: '2026-12-07 · Hour 1',
      method: 'manual',
      status: 'pending',
      retryCount: 0,
      queuedAt: '2026-12-07T09:10:00.000Z',
      payloadUpdatedAt: '2026-12-07T09:10:00.000Z'
    }
  ];

  const merged = mergeRemoteWithLocalSessions(
    [localPending],
    [staleRemoteSameSlot, remoteOtherDay],
    pendingQueue
  );

  assert.equal(merged.length, 2);
  const offlineRecord = merged.find((s) => s.date === '2026-12-07');
  assert.ok(offlineRecord);
  assert.equal(offlineRecord.notes, 'Updated offline during outage');
  assert.equal(offlineRecord.syncStatus, 'pending');

  const hydratedRecord = merged.find((s) => s.date === '2026-12-06');
  assert.ok(hydratedRecord);
  assert.equal(hydratedRecord.syncStatus, 'synced');
});

test('mergeSmartSessionEntries blocks duplicate students and proxy same-device check-ins', () => {
  const first: StudentAttendanceEntry = {
    studentId: 'stu-1',
    usn: '3KC22CS001',
    studentName: 'Student One',
    status: 'present',
    method: 'automatic_gps',
    deviceId: 'kct-dev-phone-1'
  };

  const added1 = mergeSmartSessionEntries([], first);
  assert.equal(added1.added, true);
  assert.equal(added1.entries.length, 1);

  // Duplicate student USN check
  const dupStudent = mergeSmartSessionEntries(added1.entries, {
    ...first,
    deviceId: 'kct-dev-phone-2'
  });
  assert.equal(dupStudent.added, false);
  assert.equal(dupStudent.reason, 'DUPLICATE_STUDENT');

  // Same device trying to mark another student (anti-proxy)
  const proxyAttempt = mergeSmartSessionEntries(added1.entries, {
    studentId: 'stu-2',
    usn: '3KC22CS002',
    studentName: 'Student Two',
    status: 'present',
    method: 'automatic_gps',
    deviceId: 'kct-dev-phone-1'
  });
  assert.equal(proxyAttempt.added, false);
  assert.equal(proxyAttempt.reason, 'DEVICE_ALREADY_USED');

  // Legitimate second student on own device succeeds
  const legitSecond = mergeSmartSessionEntries(added1.entries, {
    studentId: 'stu-2',
    usn: '3KC22CS002',
    studentName: 'Student Two',
    status: 'present',
    method: 'automatic_gps',
    deviceId: 'kct-dev-phone-2'
  });
  assert.equal(legitSecond.added, true);
  assert.equal(legitSecond.entries.length, 2);
});

test('sanitizeForFirestore removes nested undefined values and computeSyncSummary tallies all 4 states', () => {
  const dirty = {
    id: 'att-1',
    notes: undefined,
    entries: [{ studentId: 's1', remarks: undefined, status: 'present' }]
  };
  const clean = sanitizeForFirestore(dirty);
  assert.equal('notes' in clean, false);
  assert.equal('remarks' in clean.entries[0], false);
  assert.equal(clean.entries[0].status, 'present');

  const queue: AttendanceSyncQueueItem[] = [
    {
      id: 'q1',
      entityType: 'attendanceSession',
      sessionId: 'q1',
      dedupeKey: 'k1',
      label: 'L1',
      sublabel: 'S1',
      method: 'manual',
      status: 'pending',
      retryCount: 0,
      queuedAt: '2026-12-07T09:00:00Z',
      payloadUpdatedAt: '2026-12-07T09:00:00Z'
    },
    {
      id: 'q2',
      entityType: 'attendanceSession',
      sessionId: 'q2',
      dedupeKey: 'k2',
      label: 'L2',
      sublabel: 'S2',
      method: 'manual',
      status: 'syncing',
      retryCount: 0,
      queuedAt: '2026-12-07T09:01:00Z',
      payloadUpdatedAt: '2026-12-07T09:01:00Z'
    },
    {
      id: 'q3',
      entityType: 'attendanceSession',
      sessionId: 'q3',
      dedupeKey: 'k3',
      label: 'L3',
      sublabel: 'S3',
      method: 'automatic_gps',
      status: 'failed',
      retryCount: 2,
      lastError: 'Network error',
      queuedAt: '2026-12-07T09:02:00Z',
      payloadUpdatedAt: '2026-12-07T09:02:00Z'
    }
  ];
  const sessions: AttendanceSession[] = [
    makeSession({ id: 's-synced-1', syncStatus: 'synced' }),
    makeSession({ id: 's-synced-2', syncStatus: 'synced' }),
    makeSession({ id: 'q1', syncStatus: 'pending' })
  ];

  const summary = computeSyncSummary(queue, sessions);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.syncingCount, 1);
  assert.equal(summary.failedCount, 1);
  assert.equal(summary.syncedCount, 2);
  assert.equal(summary.totalQueueCount, 3);
});
