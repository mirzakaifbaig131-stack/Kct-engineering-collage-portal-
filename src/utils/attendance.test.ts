import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateUsn,
  formatUsn,
  filterStudents,
  calculateStudentAttendance,
  calculateBatchSummaries,
  checkDuplicateSession,
  generateAttendanceReportCsv,
  generateSessionRegisterCsv,
  getAttendanceHighlights,
  validateBackupPayload,
  calculateSemesterAttendanceSummary,
  calculateMonthlyStudentAttendance,
  getStudentVerificationPin,
  verifyStudentUsnCredentials,
  verifyStudentAttendanceSubmission
} from './attendance.ts';
import type { Student, AttendanceSession, SmartAttendanceSession } from '../types/index.ts';

const mockStudents: Student[] = [
  {
    id: 's1',
    name: 'Mohammed Zaid',
    usn: '3KC22CS001',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    isActive: true,
    createdAt: '2025-01-01',
    updatedAt: '2025-01-01'
  },
  {
    id: 's2',
    name: 'Aishwarya Patil',
    usn: '3KC22CS002',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    isActive: true,
    createdAt: '2025-01-01',
    updatedAt: '2025-01-01'
  },
  {
    id: 's3',
    name: 'Rahul Biradar',
    usn: '3KC22EC010',
    departmentCode: 'ECE',
    semester: 5,
    section: 'B',
    isActive: true,
    createdAt: '2025-01-01',
    updatedAt: '2025-01-01'
  },
  {
    id: 's4',
    name: 'Fatima Begum',
    usn: '3KC22CS004',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    isActive: true,
    createdAt: '2025-01-01',
    updatedAt: '2025-01-01'
  }
];

const mockSessions: AttendanceSession[] = [
  {
    id: 'sess-1',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-1',
    subjectCode: '21CS51',
    subjectName: 'Management & Entrepreneurship',
    date: '2025-03-01',
    slotOrHour: 'Hour 1 (09:00 - 10:00)',
    totalStudents: 3,
    presentCount: 2,
    absentCount: 0,
    lateCount: 1,
    excusedCount: 0,
    recordedBy: 'admin@kct.edu',
    createdAt: '2025-03-01',
    updatedAt: '2025-03-01',
    entries: [
      { studentId: 's1', usn: '3KC22CS001', studentName: 'Mohammed Zaid', status: 'present' },
      { studentId: 's2', usn: '3KC22CS002', studentName: 'Aishwarya Patil', status: 'present' },
      { studentId: 's4', usn: '3KC22CS004', studentName: 'Fatima Begum', status: 'late' }
    ]
  },
  {
    id: 'sess-2',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-1',
    subjectCode: '21CS51',
    subjectName: 'Management & Entrepreneurship',
    date: '2025-03-02',
    slotOrHour: 'Hour 1 (09:00 - 10:00)',
    totalStudents: 3,
    presentCount: 1,
    absentCount: 1,
    lateCount: 0,
    excusedCount: 1,
    recordedBy: 'admin@kct.edu',
    createdAt: '2025-03-02',
    updatedAt: '2025-03-02',
    entries: [
      { studentId: 's1', usn: '3KC22CS001', studentName: 'Mohammed Zaid', status: 'absent' },
      { studentId: 's2', usn: '3KC22CS002', studentName: 'Aishwarya Patil', status: 'present' },
      { studentId: 's4', usn: '3KC22CS004', studentName: 'Fatima Begum', status: 'excused' }
    ]
  }
];

test('validateUsn checks alphanumeric validity and format', () => {
  assert.equal(validateUsn('3KC22CS001'), true);
  assert.equal(validateUsn('3kc21ec045'), true);
  assert.equal(validateUsn(''), false);
  assert.equal(validateUsn('A'), false); // too short
  assert.equal(validateUsn('3KC-22-CS'), false); // invalid characters
  assert.equal(formatUsn('  3kc22cs001  '), '3KC22CS001');
});

test('filterStudents filters by department, semester, section and query', () => {
  const cseOnly = filterStudents(mockStudents, { departmentCode: 'CSE' });
  assert.equal(cseOnly.length, 3);

  const eceOnly = filterStudents(mockStudents, { departmentCode: 'ECE' });
  assert.equal(eceOnly.length, 1);
  assert.equal(eceOnly[0].usn, '3KC22EC010');

  const searchPatil = filterStudents(mockStudents, { query: 'Patil' });
  assert.equal(searchPatil.length, 1);
  assert.equal(searchPatil[0].name, 'Aishwarya Patil');

  const searchByUsn = filterStudents(mockStudents, { query: '3KC22CS001' });
  assert.equal(searchByUsn.length, 1);
});

test('calculateStudentAttendance computes separate counts (present, absent, late, excused)', () => {
  // s4 has 1 late, 1 excused, 0 present, 0 absent across 2 sessions
  const s4Stats = calculateStudentAttendance(mockStudents[3], mockSessions);
  assert.equal(s4Stats.totalClasses, 2);
  assert.equal(s4Stats.presentCount, 0);
  assert.equal(s4Stats.absentCount, 0);
  assert.equal(s4Stats.lateCount, 1);
  assert.equal(s4Stats.excusedCount, 1);

  // Under official VTU policy, only pure present counts as attended
  assert.equal(s4Stats.attendedClasses, 0);
  assert.equal(s4Stats.percentage, 0);
  assert.equal(s4Stats.isShortage, true);
  assert.equal(s4Stats.eligibilityStatus, 'Shortage');

  // Under 'condoned' policy, excused counts towards attended (1/2 = 50%)
  const s4Condoned = calculateStudentAttendance(mockStudents[3], mockSessions, { policy: 'condoned' });
  assert.equal(s4Condoned.attendedClasses, 1);
  assert.equal(s4Condoned.percentage, 50);

  // Under 'all_inclusive' policy, both late and excused count (2/2 = 100%)
  const s4All = calculateStudentAttendance(mockStudents[3], mockSessions, { policy: 'all_inclusive' });
  assert.equal(s4All.attendedClasses, 2);
  assert.equal(s4All.percentage, 100);
});

test('calculateStudentAttendance handles zero classes safely without division-by-zero', () => {
  // s3 is ECE, so 0 sessions exist for ECE
  const statsZero = calculateStudentAttendance(mockStudents[2], mockSessions);
  assert.equal(statsZero.totalClasses, 0);
  assert.equal(statsZero.attendedClasses, 0);
  assert.equal(statsZero.percentage, 0);
  assert.equal(statsZero.isShortage, false);
  assert.equal(statsZero.eligibilityStatus, 'No Classes');
});

test('calculateStudentAttendance correctly evaluates VTU Condonation range (75% to 84.9%)', () => {
  // Create 4 sessions where student attends 3 (75%)
  const testStudent: Student = {
    id: 'st-cond',
    name: 'Test Student',
    usn: '3KC22CS099',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    isActive: true,
    createdAt: '2025-01-01',
    updatedAt: '2025-01-01'
  };

  const sessions4: AttendanceSession[] = [1, 2, 3, 4].map((num) => ({
    id: `sess-${num}`,
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-1',
    subjectCode: '21CS51',
    subjectName: 'Management',
    date: `2025-03-0${num}`,
    slotOrHour: 'Hour 1',
    totalStudents: 1,
    presentCount: num <= 3 ? 1 : 0,
    absentCount: num > 3 ? 1 : 0,
    recordedBy: 'faculty',
    createdAt: '2025-03-01',
    updatedAt: '2025-03-01',
    entries: [
      { studentId: 'st-cond', usn: '3KC22CS099', studentName: 'Test Student', status: num <= 3 ? 'present' : 'absent' }
    ]
  }));

  const stats = calculateStudentAttendance(testStudent, sessions4);
  assert.equal(stats.totalClasses, 4);
  assert.equal(stats.attendedClasses, 3);
  assert.equal(stats.percentage, 75);
  assert.equal(stats.isShortage, false);
  assert.equal(stats.eligibilityStatus, 'Condonation');
});

test('checkDuplicateSession prevents accidental double entry for same class, subject, date and slot', () => {
  const duplicate = checkDuplicateSession(mockSessions, {
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-1',
    date: '2025-03-01',
    slotOrHour: 'Hour 1 (09:00 - 10:00)'
  });
  assert.ok(duplicate);
  assert.equal(duplicate?.id, 'sess-1');

  const differentDate = checkDuplicateSession(mockSessions, {
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-1',
    date: '2025-03-05',
    slotOrHour: 'Hour 1 (09:00 - 10:00)'
  });
  assert.equal(differentDate, undefined);
});

test('validateBackupPayload validates structure and rejects corrupted JSON', () => {
  // Valid payload
  const valid = validateBackupPayload({
    students: [mockStudents[0]],
    subjects: [{ id: 'sub-1', code: '21CS51', name: 'Management', departmentCode: 'CSE', semester: 5 }],
    sessions: [mockSessions[0]]
  });
  assert.equal(valid.isValid, true);
  assert.equal(valid.errors.length, 0);
  assert.equal(valid.sanitized?.students.length, 1);

  // Corrupted / malformed payload
  const invalid = validateBackupPayload({
    students: [{ name: '', usn: 'BAD USN ##!' }]
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.length > 0);

  // Empty or non-object
  const notObj = validateBackupPayload('random string');
  assert.equal(notObj.isValid, false);
});

test('generateAttendanceReportCsv outputs valid CSV with separate counts', () => {
  const summaries = calculateBatchSummaries(mockStudents.slice(0, 2), mockSessions);
  const csv = generateAttendanceReportCsv(summaries, {
    collegeName: 'K.C.T. Engineering College',
    department: 'CSE',
    semester: 5,
    section: 'A',
    subjectName: 'Management & Entrepreneurship',
    generatedAt: '2025-03-15'
  });

  assert.ok(csv.includes('K.C.T. Engineering College - Student Attendance Report'));
  assert.ok(csv.includes('3KC22CS001'));
  assert.ok(csv.includes('3KC22CS002'));
  assert.ok(csv.includes('Present'));
  assert.ok(csv.includes('Absent'));
  assert.ok(csv.includes('Late'));
  assert.ok(csv.includes('Excused'));
  assert.ok(csv.includes('Shortage'));
  assert.ok(csv.includes('Eligible'));
});

test('generateSessionRegisterCsv outputs valid register CSV', () => {
  const csv = generateSessionRegisterCsv(mockSessions[0], 'K.C.T. Engineering College');
  assert.ok(csv.includes('Daily Class Attendance Register'));
  assert.ok(csv.includes('21CS51'));
  assert.ok(csv.includes('Mohammed Zaid'));
  assert.ok(csv.includes('PRESENT'));
});

test('getAttendanceHighlights identifies most present and most absent students', () => {
  const summaries = calculateBatchSummaries(mockStudents.slice(0, 2), mockSessions);
  const highlights = getAttendanceHighlights(summaries, 2);

  assert.equal(highlights.mostPresent.length, 2);
  assert.equal(highlights.mostPresent[0].student.usn, '3KC22CS002');
  assert.equal(highlights.mostPresent[0].percentage, 100);

  assert.equal(highlights.mostAbsent.length, 2);
  assert.equal(highlights.mostAbsent[0].student.usn, '3KC22CS001');
  assert.equal(highlights.mostAbsent[0].percentage, 50);
  assert.equal(highlights.lowestPercentage, 50);
  assert.equal(highlights.topPercentage, 100);
});

test('calculateSemesterAttendanceSummary accurately computes 4 summary cards from session', () => {
  const summary = calculateSemesterAttendanceSummary(mockStudents, mockSessions, {
    semester: 5,
    departmentCode: 'CSE',
    section: 'A',
    subjectId: 'sub-1',
    date: '2025-03-01'
  });

  // In CSE Sem 5 Sec A, there are 3 students: s1, s2, s4
  assert.equal(summary.totalStudents, 3);
  // In sess-1: s1 is present, s2 is present, s4 is late (counts as attended/present)
  assert.equal(summary.presentStudents, 3);
  assert.equal(summary.absentStudents, 0);
  assert.equal(summary.notMarkedStudents, 0);
  // Invariant: Present + Absent + Not Marked === Total Students
  assert.equal(summary.presentStudents + summary.absentStudents + summary.notMarkedStudents, summary.totalStudents);
});

test('calculateSemesterAttendanceSummary enforces Present + Absent + Not Marked = Total Students with unrecorded session', () => {
  const summary = calculateSemesterAttendanceSummary(mockStudents, mockSessions, {
    semester: 5,
    departmentCode: 'CSE',
    section: 'A',
    subjectId: 'sub-nonexistent',
    date: '2025-03-99'
  });

  assert.equal(summary.totalStudents, 3);
  assert.equal(summary.presentStudents, 0);
  assert.equal(summary.absentStudents, 0);
  assert.equal(summary.notMarkedStudents, 3);
  assert.equal(summary.presentStudents + summary.absentStudents + summary.notMarkedStudents, summary.totalStudents);
  assert.equal(summary.sessionFound, false);
});

test('calculateSemesterAttendanceSummary handles empty semester without errors', () => {
  const summary = calculateSemesterAttendanceSummary(mockStudents, mockSessions, {
    semester: 8
  });

  assert.equal(summary.totalStudents, 0);
  assert.equal(summary.presentStudents, 0);
  assert.equal(summary.absentStudents, 0);
  assert.equal(summary.notMarkedStudents, 0);
  assert.equal(summary.presentStudents + summary.absentStudents + summary.notMarkedStudents, 0);
  assert.equal(summary.sessionFound, false);
});

test('calculateSemesterAttendanceSummary dynamically computes activeEntries while marking live', () => {
  const liveEntries: Record<string, { status: import('../types/index.ts').AttendanceStatus | ''; remarks: string }> = {
    's1': { status: 'present', remarks: '' },
    's2': { status: 'absent', remarks: 'Medical' },
    's4': { status: '', remarks: '' } // not marked yet
  };

  const summary = calculateSemesterAttendanceSummary(mockStudents, mockSessions, {
    semester: 5,
    departmentCode: 'CSE',
    section: 'A',
    activeEntries: liveEntries
  });

  assert.equal(summary.totalStudents, 3);
  assert.equal(summary.presentStudents, 1);
  assert.equal(summary.absentStudents, 1);
  assert.equal(summary.notMarkedStudents, 1);
  assert.equal(summary.presentStudents + summary.absentStudents + summary.notMarkedStudents, summary.totalStudents);
});

test('calculateMonthlyStudentAttendance calculates monthly attendance, fraction, and respects month/year', () => {
  // s1 has sess-1 on 2025-03-01 (present) and sess-2 on 2025-03-02 (absent)
  const monthlyMarch = calculateMonthlyStudentAttendance(mockStudents[0], mockSessions, {
    year: 2025,
    month: 3,
    subjectId: 'ALL'
  });

  assert.equal(monthlyMarch.year, 2025);
  assert.equal(monthlyMarch.month, 3);
  assert.equal(monthlyMarch.monthName, 'March');
  assert.equal(monthlyMarch.classesHeld, 2);
  assert.equal(monthlyMarch.classesAttended, 1);
  assert.equal(monthlyMarch.classesAbsent, 1);
  assert.equal(monthlyMarch.percentage, 50);
  assert.equal(monthlyMarch.fractionText, '1 / 2');
  assert.equal(monthlyMarch.records.length, 2);
});

test('calculateMonthlyStudentAttendance handles empty month gracefully without errors', () => {
  const monthlyApril = calculateMonthlyStudentAttendance(mockStudents[0], mockSessions, {
    year: 2025,
    month: 4,
    subjectId: 'ALL'
  });

  assert.equal(monthlyApril.classesHeld, 0);
  assert.equal(monthlyApril.classesAttended, 0);
  assert.equal(monthlyApril.classesAbsent, 0);
  assert.equal(monthlyApril.percentage, 0);
  assert.equal(monthlyApril.fractionText, '0 / 0');
  assert.equal(monthlyApril.records.length, 0);
});

test('calculateMonthlyStudentAttendance filters by individual subject', () => {
  const bySubject = calculateMonthlyStudentAttendance(mockStudents[0], mockSessions, {
    year: 2025,
    month: 3,
    subjectId: 'sub-1'
  });

  assert.equal(bySubject.classesHeld, 2);
  assert.equal(bySubject.classesAttended, 1);
});

test('calculateMonthlyStudentAttendance never treats unmarked sessions as absences', () => {
  const unmarkedSession: AttendanceSession = {
    id: 'sess-unmarked',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-1',
    subjectCode: '21CS51',
    subjectName: 'Management',
    date: '2025-03-10',
    slotOrHour: 'Hour 1',
    totalStudents: 3,
    presentCount: 0,
    absentCount: 0,
    recordedBy: 'admin',
    createdAt: '2025-03-10',
    updatedAt: '2025-03-10',
    entries: [] // student is NOT marked in this session
  };

  const monthly = calculateMonthlyStudentAttendance(mockStudents[0], [...mockSessions, unmarkedSession], {
    year: 2025,
    month: 3,
    subjectId: 'ALL'
  });

  // Unmarked session was not finalized for this student; classesHeld and absent must not be incremented
  assert.equal(monthly.classesHeld, 2);
  assert.equal(monthly.classesAbsent, 1);
});

test('verifyStudentUsnCredentials authenticates active students by USN and 4-digit PIN', () => {
  const studentsWithPhone: Student[] = [
    { ...mockStudents[0], phone: '9845100001' },
    { ...mockStudents[1], phone: '9845100002', isActive: false }
  ];

  assert.equal(getStudentVerificationPin(studentsWithPhone[0]), '0001');

  const ok = verifyStudentUsnCredentials(studentsWithPhone, '3kc22cs001', '0001');
  assert.equal(ok.isValid, true);
  assert.equal(ok.student?.id, 's1');

  const badPin = verifyStudentUsnCredentials(studentsWithPhone, '3KC22CS001', '9999');
  assert.equal(badPin.isValid, false);

  const inactive = verifyStudentUsnCredentials(studentsWithPhone, '3KC22CS002', '0002');
  assert.equal(inactive.isValid, false);

  const missing = verifyStudentUsnCredentials(studentsWithPhone, '3KC22CS999', '0001');
  assert.equal(missing.isValid, false);
});

test('verifyStudentAttendanceSubmission blocks proxy submissions (ID_MISMATCH and DEVICE_ALREADY_USED)', () => {
  const activeSmartSession: SmartAttendanceSession = {
    id: 'smart-test-1',
    code: '654321',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-1',
    subjectCode: '21CS51',
    subjectName: 'Management',
    classroomName: 'Main Block 204',
    centerLatitude: 17.3486,
    centerLongitude: 76.8415,
    radiusMeters: 100,
    maxAccuracyMeters: 100,
    durationMinutes: 15,
    startTime: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    isActive: true,
    teacherEmail: 'faculty@kctengineering.edu.in',
    totalEligibleStudents: 3,
    presentCount: 0,
    entries: [],
    createdAt: new Date().toISOString()
  };

  // 1. Attempt to submit attendance for s2 while logged in as s1 -> must fail with ID_MISMATCH
  const proxyAttempt = verifyStudentAttendanceSubmission({
    student: mockStudents[1],
    authenticatedStudentId: mockStudents[0].id,
    deviceId: 'device-alpha',
    session: activeSmartSession,
    submittedCode: '654321',
    location: { latitude: 17.3486, longitude: 76.8415, accuracy: 15 }
  });
  assert.equal(proxyAttempt.isSuccess, false);
  assert.equal(proxyAttempt.errorCode, 'ID_MISMATCH');

  // 2. Legitimate own-ID submission by s1 -> must succeed
  const validOwnId = verifyStudentAttendanceSubmission({
    student: mockStudents[0],
    authenticatedStudentId: mockStudents[0].id,
    deviceId: 'device-alpha',
    session: activeSmartSession,
    submittedCode: '654321',
    location: { latitude: 17.3486, longitude: 76.8415, accuracy: 15 }
  });
  assert.equal(validOwnId.isSuccess, true);
  assert.equal(validOwnId.entry?.authenticatedStudentId, 's1');
  assert.equal(validOwnId.entry?.deviceId, 'device-alpha');

  // 3. Another student s2 logs in on the SAME device-alpha in the same session -> must fail with DEVICE_ALREADY_USED
  const sessionWithS1: SmartAttendanceSession = {
    ...activeSmartSession,
    entries: [validOwnId.entry!],
    presentCount: 1
  };
  const sharedDeviceProxy = verifyStudentAttendanceSubmission({
    student: mockStudents[1],
    authenticatedStudentId: mockStudents[1].id,
    deviceId: 'device-alpha',
    session: sessionWithS1,
    submittedCode: '654321',
    location: { latitude: 17.3486, longitude: 76.8415, accuracy: 15 }
  });
  assert.equal(sharedDeviceProxy.isSuccess, false);
  assert.equal(sharedDeviceProxy.errorCode, 'DEVICE_ALREADY_USED');
});



