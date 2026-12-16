import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSessionJoinUrl,
  buildShortageWhatsappText,
  detectCurrentTimeSlot,
  parseStudentRosterCsv
} from './teacherPreferences.ts';
import type { Student, StudentAttendanceSummary } from '../types/index.ts';

const SAMPLE_SLOTS = [
  'Hour 1 (09:00 - 10:00 AM)',
  'Hour 2 (10:00 - 11:00 AM)',
  'Hour 3 (11:15 - 12:15 PM)',
  'Hour 4 (12:15 - 01:15 PM)',
  'Hour 5 (02:00 - 03:00 PM)',
  'Hour 6 (03:00 - 04:00 PM)'
];

test('detectCurrentTimeSlot matches active morning and afternoon KCT lecture hours', () => {
  const morning = new Date(2026, 2, 10, 9, 30, 0);
  assert.equal(detectCurrentTimeSlot(SAMPLE_SLOTS, morning), 'Hour 1 (09:00 - 10:00 AM)');

  const midday = new Date(2026, 2, 10, 11, 45, 0);
  assert.equal(detectCurrentTimeSlot(SAMPLE_SLOTS, midday), 'Hour 3 (11:15 - 12:15 PM)');

  const afternoon = new Date(2026, 2, 10, 14, 20, 0);
  assert.equal(detectCurrentTimeSlot(SAMPLE_SLOTS, afternoon), 'Hour 5 (02:00 - 03:00 PM)');

  const eveningFallback = new Date(2026, 2, 10, 20, 0, 0);
  assert.equal(detectCurrentTimeSlot(SAMPLE_SLOTS, eveningFallback), SAMPLE_SLOTS[0]);
});

test('buildSessionJoinUrl encodes sessionId and uppercase code cleanly', () => {
  const url = buildSessionJoinUrl('https://kct.edu.in/', 'smart-123', 'ab4901');
  assert.equal(url, 'https://kct.edu.in/attendance/join?sessionId=smart-123&code=AB4901');
});

test('parseStudentRosterCsv parses header CSV, detects duplicates, and flags invalid USNs', () => {
  const existing: Student[] = [
    {
      id: 'st-existing',
      usn: '3KC23CS001',
      name: 'Existing Student',
      departmentCode: 'CSE',
      semester: 5,
      section: 'A',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
  ];

  const csv = [
    'USN,Name,Department,Semester,Section,RollNumber,Email,Phone,PIN',
    '3KC23CS001,Existing Duplicate,CSE,5,A,1,a@kct.edu.in,9999999999,1234',
    '3kc23cs099,Amina Begum,CSE,5,A,99,amina@kct.edu.in,9845000001,4521',
    '3KC23CS100,Rohan Kulkarni,,,,100,,,',
    'X@1,Invalid Student,CSE,5,A,,,,'
  ].join('\n');

  const result = parseStudentRosterCsv(csv, existing, {
    departmentCode: 'CSE',
    semester: 5,
    section: 'A'
  });

  assert.equal(result.validStudents.length, 2);
  assert.equal(result.validStudents[0].usn, '3KC23CS099');
  assert.equal(result.validStudents[0].passcode, '4521');
  assert.equal(result.validStudents[1].usn, '3KC23CS100');
  assert.equal(result.validStudents[1].departmentCode, 'CSE');
  assert.equal(result.validStudents[1].semester, 5);
  assert.deepEqual(result.duplicateUsns, ['3KC23CS001']);
  assert.equal(result.invalidRows.length, 1);
  assert.equal(result.invalidRows[0].line, 5);
});

test('buildShortageWhatsappText produces concise formatted shortage summary', () => {
  const summary: StudentAttendanceSummary = {
    student: {
      id: 's1',
      usn: '3KC23CS015',
      name: 'Zaid Patel',
      departmentCode: 'CSE',
      semester: 5,
      section: 'A',
      isActive: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    },
    totalClasses: 20,
    presentCount: 12,
    absentCount: 8,
    lateCount: 0,
    excusedCount: 0,
    attendedClasses: 12,
    percentage: 60,
    isShortage: true,
    eligibilityStatus: 'Shortage'
  };

  const text = buildShortageWhatsappText(
    { departmentCode: 'CSE', semester: 5, section: 'A' },
    [summary],
    75
  );
  assert.ok(text.includes('3KC23CS015'));
  assert.ok(text.includes('60%'));
  assert.ok(text.includes('Shortage Students (1)'));
});
