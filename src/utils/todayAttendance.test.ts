import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTodayClassBoard,
  getLocalDateKey,
  isoToLocalDateKey
} from './todayAttendance.ts';
import type { AttendanceSession, SmartAttendanceSession } from '../types/index.ts';

function makeSession(overrides: Partial<AttendanceSession> = {}): AttendanceSession {
  return {
    id: 'att-cse-5-a-sub1-2026-12-15-h1',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-cse-5-1',
    subjectCode: 'BCS501',
    subjectName: 'Software Engineering',
    date: '2026-12-15',
    slotOrHour: 'Hour 1 (09:00 - 10:00 AM)',
    entries: [
      { studentId: 'st-1', usn: '3KC22CS001', studentName: 'Aarav Sharma', status: 'present' },
      { studentId: 'st-2', usn: '3KC22CS002', studentName: 'Bhavna Rao', status: 'absent' },
      { studentId: 'st-3', usn: '3KC22CS003', studentName: 'Chetan Kumar', status: 'late' }
    ],
    totalStudents: 3,
    presentCount: 2,
    absentCount: 1,
    lateCount: 1,
    excusedCount: 0,
    recordedBy: 'mirzasaifbaig131@gmail.com',
    createdAt: '2026-12-15T04:00:00.000Z',
    updatedAt: '2026-12-15T04:05:00.000Z',
    ...overrides
  };
}

test('getLocalDateKey formats YYYY-MM-DD from local calendar fields', () => {
  const sample = new Date(2026, 11, 5, 1, 30, 0);
  assert.equal(getLocalDateKey(sample), '2026-12-05');
  assert.equal(isoToLocalDateKey('2026-12-15'), '2026-12-15');
});

test('buildTodayClassBoard returns only today classes and separates present vs absent students', () => {
  const todaySess = makeSession();
  const yesterdaySess = makeSession({
    id: 'att-yesterday',
    date: '2026-12-14',
    subjectCode: 'BCS502'
  });

  const board = buildTodayClassBoard([todaySess, yesterdaySess], [], '2026-12-15');

  assert.equal(board.totalClassesHeld, 1);
  assert.equal(board.totalPresentToday, 2);
  assert.equal(board.totalAbsentToday, 1);
  assert.equal(board.totalLateToday, 1);
  assert.equal(board.classes[0].presentEntries.length, 2);
  assert.equal(board.classes[0].absentEntries.length, 1);
  assert.equal(board.latestPublishedDate, '2026-12-15');
});

test('buildTodayClassBoard filters by student USN/name and deduplicates finalized smart sessions', () => {
  const official = makeSession({ smartSessionId: 'smart-100' });
  const duplicateSmart: SmartAttendanceSession = {
    id: 'smart-100',
    code: '123456',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-cse-5-1',
    subjectCode: 'BCS501',
    subjectName: 'Software Engineering',
    classroomName: 'CS-101',
    centerLatitude: 17.3297,
    centerLongitude: 76.8343,
    radiusMeters: 100,
    maxAccuracyMeters: 150,
    durationMinutes: 10,
    startTime: '2026-12-15T09:00:00',
    expiresAt: '2026-12-15T09:10:00',
    isActive: true,
    teacherEmail: 'mirzasaifbaig131@gmail.com',
    totalEligibleStudents: 3,
    presentCount: 1,
    entries: [
      {
        studentId: 'st-1',
        usn: '3KC22CS001',
        studentName: 'Aarav Sharma',
        verifiedAt: '2026-12-15T09:02:00',
        distanceMeters: 12,
        locationAccuracyMeters: 10,
        status: 'present'
      }
    ],
    createdAt: '2026-12-15T09:00:00'
  };

  const board = buildTodayClassBoard([official], [duplicateSmart], '2026-12-15', {
    searchQuery: '3KC22CS001'
  });

  assert.equal(board.totalClassesHeld, 1);
  assert.equal(board.classes[0].presentEntries.length, 1);
  assert.equal(board.classes[0].presentEntries[0].studentName, 'Aarav Sharma');
});

test('buildTodayClassBoard reports latestPublishedDate when today has no classes', () => {
  const older = makeSession({ id: 'att-old', date: '2026-12-10' });
  const board = buildTodayClassBoard([older], [], '2026-12-15');

  assert.equal(board.totalClassesHeld, 0);
  assert.equal(board.latestPublishedDate, '2026-12-10');
});
