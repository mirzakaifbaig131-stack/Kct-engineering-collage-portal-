import type { 
  Student, 
  Subject, 
  AttendanceSession, 
  StudentAttendanceSummary, 
  AttendanceStatus,
  AttendancePolicy,
  AttendanceThresholdConfig,
  ClassroomLocation,
  SmartAttendanceSession,
  StudentAttendanceEntry,
  AttendanceMethod
} from '../types/index.ts';

export const DEFAULT_ATTENDANCE_THRESHOLDS: AttendanceThresholdConfig = {
  minimumEligiblePercentage: 85, // VTU Standard for unconditioned examination eligibility
  minimumCondonationPercentage: 75, // VTU Statutory minimum threshold for exam seating
  medicalCondonationFloor: 65 // VTU Maximum medical condonation ceiling (65% to 75%)
};

/**
 * Validates VTU or general Indian engineering seat number format
 * Accepts standard VTU formats like 3KC21CS001, 3KC22EC012, or custom alphanumeric USNs
 */
export function validateUsn(usn: string): boolean {
  if (!usn || typeof usn !== 'string') return false;
  const cleaned = usn.trim();
  if (cleaned.length < 3 || cleaned.length > 15) return false;
  return /^[0-9A-Za-z]+$/.test(cleaned);
}

/**
 * Normalize USN to uppercase and trimmed format
 */
export function formatUsn(usn: string): string {
  return (usn || '').trim().toUpperCase();
}

/**
 * Returns the student's 4-digit verification PIN:
 * 1. Custom passcode if explicitly set by student/admin
 * 2. Last 4 digits of registered phone number
 * 3. Last 4 characters of USN (uppercase) as fallback
 */
export function getStudentVerificationPin(student: Student): string {
  if (student.passcode && student.passcode.trim().length >= 4) {
    return student.passcode.trim().toUpperCase();
  }
  const phoneDigits = (student.phone || '').replace(/\D/g, '');
  if (phoneDigits.length >= 4) {
    return phoneDigits.slice(-4);
  }
  return formatUsn(student.usn).slice(-4);
}

/**
 * Validates a student's USN and 4-digit verification PIN against the active roster.
 */
export function verifyStudentUsnCredentials(
  students: Student[],
  usnInput: string,
  pinInput: string
): {
  isValid: boolean;
  student?: Student;
  error?: string;
} {
  const formattedUsn = formatUsn(usnInput);
  if (!validateUsn(formattedUsn)) {
    return {
      isValid: false,
      error: 'Please enter a valid University Seat Number (e.g., 3KC22CS001).'
    };
  }

  const matchedStudent = students.find(
    (s) => formatUsn(s.usn) === formattedUsn
  );

  if (!matchedStudent) {
    return {
      isValid: false,
      error: `No student account found for USN "${formattedUsn}". Please check your USN or contact the department office.`
    };
  }

  if (matchedStudent.isActive === false || matchedStudent.status === 'inactive') {
    return {
      isValid: false,
      error: `Student account "${formattedUsn}" is currently inactive. Please contact the academic coordinator.`
    };
  }

  const cleanPin = (pinInput || '').trim().toUpperCase();
  if (cleanPin.length < 4) {
    return {
      isValid: false,
      error: 'Please enter your 4-digit Verification PIN (last 4 digits of your registered mobile number).'
    };
  }

  const expectedPin = getStudentVerificationPin(matchedStudent);
  if (cleanPin !== expectedPin) {
    return {
      isValid: false,
      error: 'Incorrect Verification PIN. Enter the last 4 digits of your registered mobile number (or your assigned Student PIN).'
    };
  }

  return {
    isValid: true,
    student: matchedStudent
  };
}

/**
 * Filter students based on department, semester, section, and search query
 */
export function filterStudents(
  students: Student[],
  filters: {
    departmentCode?: string;
    semester?: number;
    section?: string;
    query?: string;
    activeOnly?: boolean;
  }
): Student[] {
  return students.filter((student) => {
    if (filters.activeOnly !== false && student.isActive === false) {
      return false;
    }
    if (filters.departmentCode && filters.departmentCode !== 'ALL' && student.departmentCode !== filters.departmentCode) {
      return false;
    }
    if (filters.semester && filters.semester !== 0 && student.semester !== Number(filters.semester)) {
      return false;
    }
    if (filters.section && filters.section !== 'ALL' && student.section.toUpperCase() !== filters.section.toUpperCase()) {
      return false;
    }
    if (filters.query && filters.query.trim() !== '') {
      const q = filters.query.toLowerCase().trim();
      const matchName = student.name.toLowerCase().includes(q);
      const matchUsn = student.usn.toLowerCase().includes(q);
      const matchRoll = student.rollNumber ? student.rollNumber.toLowerCase().includes(q) : false;
      if (!matchName && !matchUsn && !matchRoll) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Filter attendance sessions matching class and optional date range
 */
export function filterAttendanceSessions(
  sessions: AttendanceSession[],
  filters: {
    departmentCode?: string;
    semester?: number;
    section?: string;
    subjectId?: string;
    startDate?: string;
    endDate?: string;
  }
): AttendanceSession[] {
  return sessions.filter((session) => {
    if (filters.departmentCode && filters.departmentCode !== 'ALL' && session.departmentCode !== filters.departmentCode) {
      return false;
    }
    if (filters.semester && filters.semester !== 0 && session.semester !== Number(filters.semester)) {
      return false;
    }
    if (filters.section && filters.section !== 'ALL' && session.section.toUpperCase() !== filters.section.toUpperCase()) {
      return false;
    }
    if (filters.subjectId && filters.subjectId !== 'ALL' && session.subjectId !== filters.subjectId) {
      return false;
    }
    if (filters.startDate && session.date < filters.startDate) {
      return false;
    }
    if (filters.endDate && session.date > filters.endDate) {
      return false;
    }
    return true;
  });
}

/**
 * Check if a duplicate session already exists for the same class, subject, date, and time slot
 */
export function checkDuplicateSession(
  sessions: AttendanceSession[],
  params: {
    departmentCode: string;
    semester: number;
    section: string;
    subjectId: string;
    date: string;
    slotOrHour?: string;
    excludeSessionId?: string;
  }
): AttendanceSession | undefined {
  return sessions.find((s) => {
    if (params.excludeSessionId && s.id === params.excludeSessionId) {
      return false;
    }
    const matchClass = 
      s.departmentCode === params.departmentCode &&
      s.semester === Number(params.semester) &&
      s.section.toUpperCase() === params.section.toUpperCase() &&
      s.subjectId === params.subjectId &&
      s.date === params.date;

    if (!matchClass) return false;

    // If slot/hour is specified for both, check slot
    if (params.slotOrHour && s.slotOrHour) {
      return s.slotOrHour.trim().toLowerCase() === params.slotOrHour.trim().toLowerCase();
    }
    return true;
  });
}

export interface AttendanceCalculationOptions {
  filterSubjectId?: string;
  policy?: AttendancePolicy;
  thresholds?: AttendanceThresholdConfig;
}

/**
 * Calculate attendance metrics for a single student across relevant sessions.
 * 
 * Consistent VTU rules:
 * - Denominator = total conducted sessions for the class/subject.
 * - Numerator = depends on policy:
 *     'official_vtu' (default): Only 'present' counts as attended. 'late' and 'excused' are tracked separately.
 *     'condoned': 'present' + 'excused' (official approved absence).
 *     'all_inclusive': 'present' + 'late' + 'excused'.
 * - Safe handling of zero classes: returns percentage 0 and eligibilityStatus 'No Classes'.
 */
export function calculateStudentAttendance(
  student: Student,
  sessions: AttendanceSession[],
  options?: AttendanceCalculationOptions | string
): StudentAttendanceSummary {
  // Backwards compatibility if 3rd arg was filterSubjectId string
  const opts: AttendanceCalculationOptions = typeof options === 'string'
    ? { filterSubjectId: options }
    : options || {};

  const filterSubjectId = opts.filterSubjectId;
  const policy: AttendancePolicy = opts.policy || 'official_vtu';
  const thresholds: AttendanceThresholdConfig = opts.thresholds || DEFAULT_ATTENDANCE_THRESHOLDS;

  // Filter sessions that belong to this student's class
  const relevantSessions = sessions.filter((s) => {
    const matchClass = 
      s.departmentCode === student.departmentCode &&
      s.semester === student.semester &&
      s.section.toUpperCase() === student.section.toUpperCase();
    if (!matchClass) return false;
    if (filterSubjectId && filterSubjectId !== 'ALL' && s.subjectId !== filterSubjectId) {
      return false;
    }
    return true;
  });

  const totalClasses = relevantSessions.length;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;

  for (const session of relevantSessions) {
    const entry = session.entries.find((e) => e.studentId === student.id || e.usn.toUpperCase() === student.usn.toUpperCase());
    if (entry) {
      switch (entry.status) {
        case 'present':
          presentCount += 1;
          break;
        case 'late':
          lateCount += 1;
          break;
        case 'excused':
          excusedCount += 1;
          break;
        case 'absent':
        default:
          absentCount += 1;
          break;
      }
    } else {
      // If student was enrolled in the class but not found in the session entries, record as absent
      absentCount += 1;
    }
  }

  // Calculate attended classes according to the selected policy
  let attendedClasses = presentCount;
  if (policy === 'condoned') {
    attendedClasses = presentCount + excusedCount;
  } else if (policy === 'all_inclusive') {
    attendedClasses = presentCount + lateCount + excusedCount;
  }

  // Handle zero classes safely without NaN or division by zero
  if (totalClasses === 0) {
    return {
      student,
      totalClasses: 0,
      attendedClasses: 0,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      excusedCount: 0,
      percentage: 0,
      isShortage: false,
      eligibilityStatus: 'No Classes'
    };
  }

  const percentage = Math.round((attendedClasses / totalClasses) * 1000) / 10;
  const isShortage = percentage < thresholds.minimumCondonationPercentage;

  let eligibilityStatus: 'Eligible' | 'Condonation' | 'Shortage' = 'Eligible';
  if (percentage < thresholds.minimumCondonationPercentage) {
    eligibilityStatus = 'Shortage';
  } else if (percentage < thresholds.minimumEligiblePercentage) {
    eligibilityStatus = 'Condonation';
  } else {
    eligibilityStatus = 'Eligible';
  }

  return {
    student,
    totalClasses,
    attendedClasses,
    presentCount,
    absentCount,
    lateCount,
    excusedCount,
    percentage,
    isShortage,
    eligibilityStatus
  };
}

/**
 * Calculate batch summaries for a list of students
 */
export function calculateBatchSummaries(
  students: Student[],
  sessions: AttendanceSession[],
  options?: AttendanceCalculationOptions | string
): StudentAttendanceSummary[] {
  return students.map((student) => calculateStudentAttendance(student, sessions, options));
}

/**
 * Identify top attendees (most present) and critical shortage students (most absent)
 */
export function getAttendanceHighlights(
  summaries: StudentAttendanceSummary[],
  limit = 4
): {
  mostPresent: StudentAttendanceSummary[];
  mostAbsent: StudentAttendanceSummary[];
  topPercentage: number;
  lowestPercentage: number;
} {
  const activeSummaries = summaries.filter((s) => s.totalClasses > 0);
  if (activeSummaries.length === 0) {
    return {
      mostPresent: [],
      mostAbsent: [],
      topPercentage: 0,
      lowestPercentage: 0
    };
  }

  // Most present: sort descending by percentage, then attended classes
  const sortedPresent = [...activeSummaries].sort((a, b) => {
    if (b.percentage !== a.percentage) return b.percentage - a.percentage;
    return b.attendedClasses - a.attendedClasses;
  });

  // Most absent: sort ascending by percentage, then descending by missed classes
  const sortedAbsent = [...activeSummaries].sort((a, b) => {
    if (a.percentage !== b.percentage) return a.percentage - b.percentage;
    const aMissed = a.totalClasses - a.attendedClasses;
    const bMissed = b.totalClasses - b.attendedClasses;
    return bMissed - aMissed;
  });

  const topPercentage = sortedPresent[0]?.percentage || 0;
  const lowestPercentage = sortedAbsent[0]?.percentage || 0;

  return {
    mostPresent: sortedPresent.slice(0, limit),
    mostAbsent: sortedAbsent.slice(0, limit),
    topPercentage,
    lowestPercentage
  };
}

/**
 * Strict validator for imported JSON backups
 */
export function validateBackupPayload(data: unknown): {
  isValid: boolean;
  errors: string[];
  sanitized?: {
    students: Student[];
    subjects: Subject[];
    sessions: AttendanceSession[];
  };
} {
  const errors: string[] = [];
  if (!data || typeof data !== 'object') {
    return { isValid: false, errors: ['Backup payload is not a valid JSON object.'] };
  }

  const obj = data as Record<string, unknown>;
  const rawStudents = obj.students;
  const rawSubjects = obj.subjects;
  const rawSessions = obj.sessions;

  if (!Array.isArray(rawStudents) && !Array.isArray(rawSubjects) && !Array.isArray(rawSessions)) {
    return { 
      isValid: false, 
      errors: ['File contains neither students, subjects, nor attendance sessions arrays.'] 
    };
  }

  const validatedStudents: Student[] = [];
  const validatedSubjects: Subject[] = [];
  const validatedSessions: AttendanceSession[] = [];

  // Validate Students
  if (Array.isArray(rawStudents)) {
    const seenUsns = new Set<string>();
    rawStudents.forEach((st, idx) => {
      if (!st || typeof st !== 'object') {
        errors.push(`Student #${idx + 1} is not a valid object.`);
        return;
      }
      const s = st as Record<string, unknown>;
      if (!s.name || typeof s.name !== 'string' || !s.name.trim()) {
        errors.push(`Student #${idx + 1} is missing a valid name.`);
        return;
      }
      const usn = formatUsn(String(s.usn || ''));
      if (!validateUsn(usn)) {
        errors.push(`Student "${s.name}" has an invalid USN format (${s.usn}).`);
        return;
      }
      if (seenUsns.has(usn)) {
        errors.push(`Duplicate USN "${usn}" found in import for student "${s.name}".`);
        return;
      }
      seenUsns.add(usn);

      validatedStudents.push({
        id: String(s.id || `std-${Date.now()}-${idx}`),
        name: s.name.trim(),
        usn,
        departmentCode: String(s.departmentCode || 'CSE').trim().toUpperCase(),
        semester: Number(s.semester) || 1,
        section: String(s.section || 'A').trim().toUpperCase(),
        rollNumber: s.rollNumber ? String(s.rollNumber).trim() : undefined,
        dob: s.dob ? String(s.dob).trim() : undefined,
        email: s.email ? String(s.email).trim() : undefined,
        phone: s.phone ? String(s.phone).trim() : undefined,
        isActive: s.isActive !== false,
        status: (s.status as any) || 'active',
        createdAt: String(s.createdAt || new Date().toISOString()),
        updatedAt: String(s.updatedAt || new Date().toISOString())
      });
    });
  }

  // Validate Subjects
  if (Array.isArray(rawSubjects)) {
    rawSubjects.forEach((sub, idx) => {
      if (!sub || typeof sub !== 'object') {
        errors.push(`Subject #${idx + 1} is not a valid object.`);
        return;
      }
      const s = sub as Record<string, unknown>;
      if (!s.code || typeof s.code !== 'string' || !s.code.trim()) {
        errors.push(`Subject #${idx + 1} is missing a subject code.`);
        return;
      }
      if (!s.name || typeof s.name !== 'string' || !s.name.trim()) {
        errors.push(`Subject "${s.code}" is missing a subject title.`);
        return;
      }
      validatedSubjects.push({
        id: String(s.id || `sub-${Date.now()}-${idx}`),
        code: String(s.code).trim().toUpperCase(),
        name: String(s.name).trim(),
        departmentCode: String(s.departmentCode || 'CSE').trim().toUpperCase(),
        semester: Number(s.semester) || 1,
        type: (s.type as any) || 'Theory',
        credits: Number(s.credits) || 3,
        createdAt: String(s.createdAt || new Date().toISOString())
      });
    });
  }

  // Validate Sessions
  if (Array.isArray(rawSessions)) {
    rawSessions.forEach((sess, idx) => {
      if (!sess || typeof sess !== 'object') {
        errors.push(`Attendance session #${idx + 1} is not a valid object.`);
        return;
      }
      const s = sess as Record<string, unknown>;
      if (!s.date || typeof s.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.date)) {
        errors.push(`Session #${idx + 1} has an invalid or missing date (expected YYYY-MM-DD).`);
        return;
      }
      if (!Array.isArray(s.entries)) {
        errors.push(`Session #${idx + 1} (${s.date}) is missing an entries array.`);
        return;
      }
      const entries: AttendanceSession['entries'] = [];
      let present = 0;
      let absent = 0;
      let late = 0;
      let excused = 0;

      s.entries.forEach((en: any, eIdx: number) => {
        if (!en || typeof en !== 'object') return;
        const validStatuses = ['present', 'absent', 'late', 'excused'];
        const status = validStatuses.includes(en.status) ? en.status : 'absent';
        if (status === 'present') present++;
        else if (status === 'late') late++;
        else if (status === 'excused') excused++;
        else absent++;

        entries.push({
          studentId: String(en.studentId || `unk-${eIdx}`),
          usn: formatUsn(String(en.usn || '')),
          studentName: String(en.studentName || 'Student'),
          status: status as AttendanceStatus,
          remarks: en.remarks ? String(en.remarks) : undefined
        });
      });

      validatedSessions.push({
        id: String(s.id || `sess-${Date.now()}-${idx}`),
        departmentCode: String(s.departmentCode || 'CSE').trim().toUpperCase(),
        semester: Number(s.semester) || 1,
        section: String(s.section || 'A').trim().toUpperCase(),
        subjectId: String(s.subjectId || ''),
        subjectCode: String(s.subjectCode || '').trim().toUpperCase(),
        subjectName: String(s.subjectName || '').trim(),
        date: s.date,
        slotOrHour: String(s.slotOrHour || 'Hour 1'),
        entries,
        totalStudents: entries.length,
        presentCount: present,
        absentCount: absent,
        lateCount: late,
        excusedCount: excused,
        recordedBy: String(s.recordedBy || 'Administrator'),
        notes: s.notes ? String(s.notes) : undefined,
        createdAt: String(s.createdAt || new Date().toISOString()),
        updatedAt: String(s.updatedAt || new Date().toISOString())
      });
    });
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  return {
    isValid: true,
    errors: [],
    sanitized: {
      students: validatedStudents,
      subjects: validatedSubjects,
      sessions: validatedSessions
    }
  };
}

/**
 * Escape string for safe CSV output
 */
function escapeCsv(val: string | number | undefined | null): string {
  if (val === undefined || val === null) return '""';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

/**
 * Generate CSV for Attendance Report with separate counts
 */
export function generateAttendanceReportCsv(
  summaries: StudentAttendanceSummary[],
  metadata: {
    collegeName: string;
    department: string;
    semester: number;
    section: string;
    subjectName?: string;
    generatedAt: string;
    policy?: AttendancePolicy;
  }
): string {
  const lines: string[] = [];

  // Header metadata
  lines.push(`"${metadata.collegeName} - Student Attendance Report"`);
  lines.push(`"Department: ${metadata.department}","Semester: ${metadata.semester}","Section: ${metadata.section}","Subject: ${metadata.subjectName || 'All Subjects'}"`);
  lines.push(`"Generated On: ${metadata.generatedAt}","VTU Minimum Threshold: 75% Attendance Required","Calculation Policy: ${metadata.policy || 'Official VTU'}"`);
  lines.push(''); // blank row

  // Table columns with separate status counts
  lines.push('"Sl No","USN","Student Name","Department","Semester","Section","Total Classes","Present","Absent","Late","Excused","Attended Classes","Attendance %","VTU Eligibility"');

  summaries.forEach((s, idx) => {
    lines.push([
      escapeCsv(idx + 1),
      escapeCsv(s.student.usn),
      escapeCsv(s.student.name),
      escapeCsv(s.student.departmentCode),
      escapeCsv(s.student.semester),
      escapeCsv(s.student.section),
      escapeCsv(s.totalClasses),
      escapeCsv(s.presentCount),
      escapeCsv(s.absentCount),
      escapeCsv(s.lateCount),
      escapeCsv(s.excusedCount),
      escapeCsv(s.attendedClasses),
      escapeCsv(`${s.percentage}%`),
      escapeCsv(s.eligibilityStatus)
    ].join(','));
  });

  return lines.join('\n');
}

/**
 * Generate CSV for a single Attendance Session (Class Register)
 */
export function generateSessionRegisterCsv(
  session: AttendanceSession,
  collegeName: string
): string {
  const lines: string[] = [];

  lines.push(`"${collegeName} - Daily Class Attendance Register"`);
  lines.push(`"Date: ${session.date}","Slot/Hour: ${session.slotOrHour}","Subject: ${session.subjectCode} - ${session.subjectName}"`);
  lines.push(`"Class: ${session.departmentCode} Sem ${session.semester} Sec ${session.section}","Total: ${session.totalStudents}","Present: ${session.presentCount}","Absent: ${session.absentCount}","Late: ${session.lateCount || 0}","Excused: ${session.excusedCount || 0}"`);
  lines.push(`"Recorded By: ${session.recordedBy}"`);
  lines.push('');

  lines.push('"Sl No","USN","Student Name","Attendance Status","Remarks"');

  session.entries.forEach((entry, idx) => {
    lines.push([
      escapeCsv(idx + 1),
      escapeCsv(entry.usn),
      escapeCsv(entry.studentName),
      escapeCsv(entry.status.toUpperCase()),
      escapeCsv(entry.remarks || '')
    ].join(','));
  });

  return lines.join('\n');
}

export interface SemesterAttendanceSummary {
  totalStudents: number;
  presentStudents: number;
  absentStudents: number;
  notMarkedStudents: number;
  selectedSemester: number;
  selectedSubjectId?: string;
  sessionFound: boolean;
  sessionId?: string;
}

/**
 * Calculates attendance summary cards for a selected semester and session:
 * 1. Total Students enrolled in the selected semester
 * 2. Present Students
 * 3. Absent Students
 * 4. Not Marked Students
 * Guaranteed invariant: Present + Absent + Not Marked === Total Students.
 */
export function calculateSemesterAttendanceSummary(
  students: Student[],
  sessions: AttendanceSession[],
  params: {
    semester: number;
    subjectId?: string;
    departmentCode?: string;
    section?: string;
    date?: string;
    slotOrHour?: string;
    activeEntries?: Record<string, { status: AttendanceStatus | ''; remarks: string }>;
  }
): SemesterAttendanceSummary {
  const semesterNum = Number(params.semester);

  // 1. Fetch registered students enrolled in the selected semester
  let enrolledStudents = students.filter(
    (s) => s.semester === semesterNum && s.isActive !== false
  );

  if (params.departmentCode && params.departmentCode !== 'ALL') {
    enrolledStudents = enrolledStudents.filter((s) => s.departmentCode === params.departmentCode);
  }

  if (params.section && params.section !== 'ALL') {
    const sec = params.section.toUpperCase();
    enrolledStudents = enrolledStudents.filter(
      (s) => s.section.toUpperCase() === sec
    );
  }

  const totalStudents = enrolledStudents.length;

  if (totalStudents === 0) {
    return {
      totalStudents: 0,
      presentStudents: 0,
      absentStudents: 0,
      notMarkedStudents: 0,
      selectedSemester: semesterNum,
      selectedSubjectId: params.subjectId,
      sessionFound: false
    };
  }

  // 2. If activeEntries is supplied (e.g. while marking attendance live)
  if (params.activeEntries) {
    let present = 0;
    let absent = 0;
    let notMarked = 0;

    for (const student of enrolledStudents) {
      const entry = params.activeEntries[student.id];
      const status = entry?.status;
      if (status === 'present' || status === 'late') {
        present += 1;
      } else if (status === 'absent' || status === 'excused') {
        absent += 1;
      } else {
        notMarked += 1;
      }
    }

    return {
      totalStudents,
      presentStudents: present,
      absentStudents: absent,
      notMarkedStudents: notMarked,
      selectedSemester: semesterNum,
      selectedSubjectId: params.subjectId,
      sessionFound: true
    };
  }

  // 3. Otherwise, search saved sessions for the selected subject, date, and slot
  let matchedSession: AttendanceSession | undefined;
  const targetSubId = params.subjectId;
  const targetDept = params.departmentCode && params.departmentCode !== 'ALL' ? params.departmentCode : null;
  const targetSec = params.section && params.section !== 'ALL' ? params.section.toUpperCase() : null;
  const targetDate = params.date;
  const targetSlot = params.slotOrHour && params.slotOrHour !== 'ALL' ? params.slotOrHour : null;

  if (targetSubId && targetSubId !== 'ALL') {
    matchedSession = sessions.find((sess) => {
      if (sess.semester !== semesterNum) return false;
      if (sess.subjectId !== targetSubId) return false;
      if (targetDept && sess.departmentCode !== targetDept) return false;
      if (targetSec && sess.section.toUpperCase() !== targetSec) return false;
      if (targetDate && sess.date !== targetDate) return false;
      if (targetSlot && sess.slotOrHour !== targetSlot) return false;
      return true;
    });

    if (!matchedSession && targetDate) {
      matchedSession = sessions.find((sess) => {
        if (sess.semester !== semesterNum) return false;
        if (sess.subjectId !== targetSubId) return false;
        if (sess.date !== targetDate) return false;
        return true;
      });
    }

    if (!matchedSession && !targetDate) {
      matchedSession = sessions.find((sess) => sess.semester === semesterNum && sess.subjectId === targetSubId);
    }
  } else {
    if (targetDate) {
      matchedSession = sessions.find((sess) => sess.semester === semesterNum && sess.date === targetDate);
    }
  }

  if (matchedSession) {
    const entryMap = new Map<string, AttendanceStatus>();
    matchedSession.entries.forEach((e) => {
      if (e.studentId) entryMap.set(e.studentId, e.status);
      if (e.usn) entryMap.set(e.usn.toUpperCase(), e.status);
    });

    let present = 0;
    let absent = 0;
    let notMarked = 0;

    for (const student of enrolledStudents) {
      const status = entryMap.get(student.id) || entryMap.get(student.usn.toUpperCase());
      if (status === 'present' || status === 'late') {
        present += 1;
      } else if (status === 'absent' || status === 'excused') {
        absent += 1;
      } else {
        notMarked += 1;
      }
    }

    return {
      totalStudents,
      presentStudents: present,
      absentStudents: absent,
      notMarkedStudents: notMarked,
      selectedSemester: semesterNum,
      selectedSubjectId: params.subjectId,
      sessionFound: true,
      sessionId: matchedSession.id
    };
  }

    return {
      totalStudents,
      presentStudents: 0,
      absentStudents: 0,
      notMarkedStudents: totalStudents,
      selectedSemester: semesterNum,
      selectedSubjectId: params.subjectId,
      sessionFound: false
    };
  }

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export interface MonthlyAttendanceRecord {
  session: AttendanceSession;
  status: AttendanceStatus;
  remarks?: string;
}

export interface MonthlyAttendanceSummary {
  year: number;
  month: number; // 1 to 12
  monthName: string;
  subjectId: string; // 'ALL' or specific subjectId
  classesHeld: number; // Total finalized classes held for this student in the month
  classesAttended: number; // Classes student was marked present or late
  classesAbsent: number; // Classes student was marked absent
  classesLate: number; // Classes student was late
  classesExcused: number; // Classes student was excused
  percentage: number; // Percentage rounded to 1 decimal place
  fractionText: string; // e.g. "45 / 90"
  records: MonthlyAttendanceRecord[];
}

/**
 * Calculates monthly attendance for a verified student:
 * - Only counts actual finalized attendance sessions
 * - Never treats unmarked sessions as absences
 * - Displays fraction as "Classes Attended / Classes Held"
 * - Supports "ALL" subjects or individual subject filtering
 */
export function calculateMonthlyStudentAttendance(
  student: Student,
  allSessions: AttendanceSession[],
  params: {
    year: number;
    month: number; // 1 to 12
    subjectId?: string; // 'ALL' or specific subjectId
  }
): MonthlyAttendanceSummary {
  const monthNum = Math.max(1, Math.min(12, Number(params.month)));
  const monthStr = String(monthNum).padStart(2, '0');
  const monthPrefix = `${params.year}-${monthStr}`;
  const subjectId = params.subjectId || 'ALL';

  // 1. Filter sessions belonging to this student's class and in the selected month
  const targetSessions = allSessions.filter((sess) => {
    if (sess.departmentCode !== student.departmentCode) return false;
    if (sess.semester !== student.semester) return false;
    if (sess.section.toUpperCase() !== student.section.toUpperCase()) return false;
    if (!sess.date.startsWith(monthPrefix)) return false;
    if (subjectId !== 'ALL' && sess.subjectId !== subjectId) return false;
    return true;
  });

  // 2. Iterate through sessions and only count finalized entries for this student
  let classesHeld = 0;
  let classesAttended = 0;
  let classesAbsent = 0;
  let classesLate = 0;
  let classesExcused = 0;
  const records: MonthlyAttendanceRecord[] = [];

  for (const sess of targetSessions) {
    const entry = sess.entries.find(
      (e) => e.studentId === student.id || e.usn.toUpperCase() === student.usn.toUpperCase()
    );

    // Count only actual finalized attendance sessions.
    // Never treat unmarked sessions as absences.
    if (!entry || !entry.status) {
      continue;
    }

    classesHeld += 1;
    if (entry.status === 'present') {
      classesAttended += 1;
    } else if (entry.status === 'late') {
      classesAttended += 1;
      classesLate += 1;
    } else if (entry.status === 'absent') {
      classesAbsent += 1;
    } else if (entry.status === 'excused') {
      classesExcused += 1;
    }

    records.push({
      session: sess,
      status: entry.status,
      remarks: entry.remarks
    });
  }

  // Sort daily records chronologically descending (newest first)
  records.sort((a, b) => b.session.date.localeCompare(a.session.date) || b.session.slotOrHour.localeCompare(a.session.slotOrHour));

  const percentage = classesHeld > 0 ? Math.round((classesAttended / classesHeld) * 1000) / 10 : 0;
  const fractionText = `${classesAttended} / ${classesHeld}`;

  return {
    year: params.year,
    month: monthNum,
    monthName: MONTH_NAMES[monthNum - 1] || `Month ${monthNum}`,
    subjectId,
    classesHeld,
    classesAttended,
    classesAbsent,
    classesLate,
    classesExcused,
    percentage,
    fractionText,
    records
  };
}

// -----------------------------------------------------------------------------
// SMART ATTENDANCE & GPS VERIFICATION ENGINE (HAVERSINE & MULTI-FACTOR CHECKS)
// -----------------------------------------------------------------------------

/**
 * Calculates geographic distance in meters between two coordinates using the Haversine formula
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

/**
 * Generates an easy-to-read, 6-digit random temporary attendance code
 */
export function generateTemporaryAttendanceCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Registered classroom and laboratory venues for K.C.T. Engineering College, Kalaburagi
 * Campus Center Coordinates: Lat 17.34860, Lng 76.84150
 */
export const KCT_CAMPUS_CLASSROOMS: ClassroomLocation[] = [
  {
    id: 'room-main-204',
    name: 'Main Academic Block - Lecture Hall 204',
    building: 'Main Administrative & Academic Wing',
    latitude: 17.34860,
    longitude: 76.84150,
    defaultRadiusMeters: 100
  },
  {
    id: 'room-main-301',
    name: 'Main Academic Block - Smart Class 301',
    building: 'Main Administrative & Academic Wing',
    latitude: 17.34865,
    longitude: 76.84155,
    defaultRadiusMeters: 100
  },
  {
    id: 'room-cse-lab1',
    name: 'Computing Center & Software Lab 1 (CSE)',
    building: 'Computer Science Department Complex',
    latitude: 17.34880,
    longitude: 76.84170,
    defaultRadiusMeters: 120
  },
  {
    id: 'room-cse-cad',
    name: 'High Performance CAD/CAM Lab (CSE/ME)',
    building: 'Advanced Computing Center',
    latitude: 17.34885,
    longitude: 76.84175,
    defaultRadiusMeters: 120
  },
  {
    id: 'room-mech-ws',
    name: 'Mechanical Lathe & Machine Workshop',
    building: 'Mechanical Engineering Block',
    latitude: 17.34830,
    longitude: 76.84130,
    defaultRadiusMeters: 150
  },
  {
    id: 'room-ece-lab',
    name: 'Electronics & Embedded Hardware Lab',
    building: 'ECE Department Block',
    latitude: 17.34850,
    longitude: 76.84180,
    defaultRadiusMeters: 120
  },
  {
    id: 'room-civil-mat',
    name: 'Civil Structural & Geotechnical Lab',
    building: 'Civil Engineering Block',
    latitude: 17.34820,
    longitude: 76.84190,
    defaultRadiusMeters: 120
  },
  {
    id: 'room-auditorium',
    name: 'Central Academic Auditorium & Seminar Hall',
    building: 'Auditorium Complex',
    latitude: 17.34890,
    longitude: 76.84140,
    defaultRadiusMeters: 150
  },
  {
    id: 'room-library',
    name: 'Central Library Reference & Reading Hall',
    building: 'Library Building',
    latitude: 17.34870,
    longitude: 76.84160,
    defaultRadiusMeters: 100
  }
];

export interface AttendanceVerificationResult {
  isSuccess: boolean;
  errorReason?: string;
  errorCode?: 
    | 'STUDENT_NOT_FOUND'
    | 'ID_MISMATCH'
    | 'DEVICE_ALREADY_USED'
    | 'CLASS_MISMATCH'
    | 'SESSION_INACTIVE'
    | 'SESSION_EXPIRED'
    | 'INVALID_CODE'
    | 'OUT_OF_GEOFENCE'
    | 'LOW_ACCURACY'
    | 'ALREADY_RECORDED';
  distanceMeters?: number;
  permittedRadiusMeters?: number;
  accuracyMeters?: number;
  maxAccuracyMeters?: number;
  entry?: StudentAttendanceEntry;
}

/**
 * Validates a student attendance submission through all required verification checks:
 * 0. Strict Identity Lock: Authenticated student ID matches the target student (own ID only)
 * 1. Authenticated & registered student
 * 2. Class, department, semester, and section match
 * 3. Session is currently active
 * 4. Session has not expired
 * 5. Temporary attendance code matches
 * 6. Duplicate & Anti-Proxy Device check: Student has not already submitted, and device was not used for another student
 * 7. GPS location accuracy is acceptable
 * 8. Student's calculated distance (Haversine) is within classroom radius
 */
export function verifyStudentAttendanceSubmission(params: {
  student: Student;
  authenticatedStudentId?: string;
  deviceId?: string;
  session: SmartAttendanceSession;
  submittedCode: string;
  location: {
    latitude: number;
    longitude: number;
    accuracy: number;
  };
}): AttendanceVerificationResult {
  const { student, authenticatedStudentId, deviceId, session, submittedCode, location } = params;

  // 1. Authenticated / Registered Student check
  if (!student || !student.id || !student.usn || student.isActive === false) {
    return {
      isSuccess: false,
      errorCode: 'STUDENT_NOT_FOUND',
      errorReason: 'Student account is not registered or is currently inactive. Please sign in with your own USN.'
    };
  }

  // 0. Strict Own-ID Identity Lock
  if (authenticatedStudentId !== undefined && student.id !== authenticatedStudentId) {
    return {
      isSuccess: false,
      errorCode: 'ID_MISMATCH',
      errorReason: 'Security Violation: Attendance can only be submitted for your own logged-in Student ID. Proxy attendance is strictly prohibited.'
    };
  }

  // 2. Class & Department check
  if (
    student.departmentCode !== session.departmentCode ||
    student.semester !== session.semester ||
    student.section.toUpperCase() !== session.section.toUpperCase()
  ) {
    return {
      isSuccess: false,
      errorCode: 'CLASS_MISMATCH',
      errorReason: `Class mismatch: This attendance session is designated for ${session.departmentCode} Sem ${session.semester} Sec ${session.section}. Your student record is in ${student.departmentCode} Sem ${student.semester} Sec ${student.section}.`
    };
  }

  // 3. Active session check
  if (!session.isActive) {
    return {
      isSuccess: false,
      errorCode: 'SESSION_INACTIVE',
      errorReason: 'This attendance session has already been closed by the course instructor.'
    };
  }

  // 4. Session Expiry check
  const now = new Date();
  const expiry = new Date(session.expiresAt);
  if (now > expiry) {
    return {
      isSuccess: false,
      errorCode: 'SESSION_EXPIRED',
      errorReason: `The temporary attendance code expired at ${expiry.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}. Please consult your course teacher for manual assistance.`
    };
  }

  // 5. Code match check (case-insensitive, trimmed)
  const cleanSubmitted = (submittedCode || '').trim().toUpperCase();
  const cleanSession = (session.code || '').trim().toUpperCase();
  if (cleanSubmitted !== cleanSession) {
    return {
      isSuccess: false,
      errorCode: 'INVALID_CODE',
      errorReason: 'The temporary attendance code entered is incorrect. Please verify the code displayed on the classroom screen.'
    };
  }

  // 6. Check for duplicate submission
  const normalizedUsn = student.usn.trim().toUpperCase();
  const alreadyMarked = session.entries.some(
    (e) => e.studentId === student.id || e.usn.trim().toUpperCase() === normalizedUsn
  );
  if (alreadyMarked) {
    return {
      isSuccess: false,
      errorCode: 'ALREADY_RECORDED',
      errorReason: 'You have already submitted and verified attendance for this session. Duplicate entries are blocked.'
    };
  }

  // 6b. Anti-proxy single-device check per lecture session
  if (deviceId) {
    const deviceUsedByOther = session.entries.find(
      (e) => e.deviceId && e.deviceId === deviceId && e.studentId !== student.id
    );
    if (deviceUsedByOther) {
      return {
        isSuccess: false,
        errorCode: 'DEVICE_ALREADY_USED',
        errorReason: 'Anti-Proxy Protection: This device has already been used to submit attendance for another student in this lecture session. Each student must submit from their own device using their own USN login.'
      };
    }
  }

  // 7. GPS Location Accuracy check
  const maxAcc = session.maxAccuracyMeters || 120;
  if (location.accuracy > maxAcc) {
    return {
      isSuccess: false,
      errorCode: 'LOW_ACCURACY',
      accuracyMeters: Math.round(location.accuracy),
      maxAccuracyMeters: maxAcc,
      errorReason: `Your device GPS accuracy is ±${Math.round(location.accuracy)}m, exceeding the permitted tolerance of ±${maxAcc}m. Please ensure Wi-Fi/Location Accuracy is turned on, step near a window, and retry.`
    };
  }

  // 8. Distance check using Haversine formula
  const distanceMeters = calculateHaversineDistance(
    location.latitude,
    location.longitude,
    session.centerLatitude,
    session.centerLongitude
  );

  const radiusMeters = session.radiusMeters || 100;
  if (distanceMeters > radiusMeters) {
    return {
      isSuccess: false,
      errorCode: 'OUT_OF_GEOFENCE',
      distanceMeters,
      permittedRadiusMeters: radiusMeters,
      accuracyMeters: Math.round(location.accuracy),
      errorReason: `Location Verification Failed: Your device was detected ${distanceMeters}m away from ${session.classroomName} (permitted radius: ${radiusMeters}m). You must be present inside the classroom geofence to register attendance.`
    };
  }

  // All checks passed! Record verified entry locked to own student ID & device
  const entry: StudentAttendanceEntry = {
    studentId: student.id,
    usn: student.usn,
    studentName: student.name,
    status: 'present',
    method: 'automatic_gps',
    authenticatedStudentId: authenticatedStudentId || student.id,
    deviceId,
    verifiedAt: new Date().toISOString(),
    distanceMeters,
    locationAccuracyMeters: Math.round(location.accuracy),
    remarks: `Own-ID + GPS + Code Verified (${distanceMeters}m from classroom center, ±${Math.round(location.accuracy)}m accuracy)`
  };

  return {
    isSuccess: true,
    distanceMeters,
    permittedRadiusMeters: radiusMeters,
    accuracyMeters: Math.round(location.accuracy),
    entry
  };
}

// -----------------------------------------------------------------------------
// SUBJECT-WISE ATTENDANCE CALCULATION
// -----------------------------------------------------------------------------

export interface SubjectAttendanceDetail {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  classesHeld: number;
  classesAttended: number;
  classesAbsent: number;
  classesLate: number;
  classesExcused: number;
  percentage: number;
  isShortage: boolean; // < 75%
  eligibilityStatus: 'Eligible' | 'Condonation' | 'Shortage' | 'No Classes';
  classesNeededFor75: number;
  recentSessions: {
    sessionId: string;
    date: string;
    slotOrHour: string;
    status: AttendanceStatus;
    method?: string;
    recordedBy?: string;
    verifiedAt?: string;
    distanceMeters?: number;
    locationAccuracyMeters?: number;
    remarks?: string;
    correctedBy?: string;
    correctionReason?: string;
  }[];
}

/**
 * Calculates attendance separately for each subject for a specific student
 * Formula: Attendance Percentage = (Classes Attended / Eligible Classes Held) * 100
 * Prevents duplicate session double-counting and identifies VTU shortage
 */
export function calculateStudentSubjectWiseAttendance(
  student: Student,
  subjects: Subject[],
  sessions: AttendanceSession[],
  policy: AttendancePolicy = 'official_vtu'
): SubjectAttendanceDetail[] {
  // Deduplicate sessions by (subjectId, date, slotOrHour)
  const sessionMap = new Map<string, AttendanceSession>();
  sessions.forEach((sess) => {
    // Check if session belongs to student's class
    if (
      sess.semester === student.semester &&
      (sess.departmentCode === student.departmentCode || sess.departmentCode === 'ALL') &&
      (!sess.section || !student.section || sess.section.toUpperCase() === student.section.toUpperCase() || sess.section === 'ALL')
    ) {
      const key = `${sess.subjectId}__${sess.date}__${sess.slotOrHour}`;
      if (!sessionMap.has(key)) {
        sessionMap.set(key, sess);
      }
    }
  });

  const uniqueSessions = Array.from(sessionMap.values());

  // Filter subjects for this student's semester and department
  const studentSubjects = subjects.filter(
    (sub) => sub.semester === student.semester && (sub.departmentCode === student.departmentCode || sub.departmentCode === 'ASH')
  );

  return studentSubjects.map((sub) => {
    const subSessions = uniqueSessions.filter((sess) => sess.subjectId === sub.id || sess.subjectCode === sub.code);

    let classesHeld = 0;
    let classesAttended = 0;
    let classesAbsent = 0;
    let classesLate = 0;
    let classesExcused = 0;
    const recentSessions: SubjectAttendanceDetail['recentSessions'] = [];

    subSessions.forEach((sess) => {
      const entry = sess.entries.find(
        (e) => e.studentId === student.id || e.usn.trim().toUpperCase() === student.usn.trim().toUpperCase()
      );

      if (!entry || !entry.status) return;

      classesHeld += 1;
      if (entry.status === 'present') {
        classesAttended += 1;
      } else if (entry.status === 'late') {
        classesLate += 1;
        if (policy === 'official_vtu' || policy === 'all_inclusive') {
          classesAttended += 1;
        }
      } else if (entry.status === 'absent') {
        classesAbsent += 1;
      } else if (entry.status === 'excused') {
        classesExcused += 1;
        if (policy === 'condoned' || policy === 'all_inclusive') {
          classesAttended += 1;
        }
      }

      recentSessions.push({
        sessionId: sess.id,
        date: sess.date,
        slotOrHour: sess.slotOrHour,
        status: entry.status,
        method: sess.method || entry.method || 'manual',
        recordedBy: sess.recordedBy,
        verifiedAt: entry.verifiedAt || `${sess.date}T09:00:00.000Z`,
        distanceMeters: entry.distanceMeters,
        locationAccuracyMeters: entry.locationAccuracyMeters,
        remarks: entry.remarks,
        correctedBy: entry.correctedBy || sess.lastModifiedBy,
        correctionReason: entry.correctionReason || sess.correctionReason
      });
    });

    // Sort recent sessions descending by date
    recentSessions.sort((a, b) => b.date.localeCompare(a.date) || b.slotOrHour.localeCompare(a.slotOrHour));

    const percentage = classesHeld > 0 ? Math.round((classesAttended / classesHeld) * 1000) / 10 : 0;
    const isShortage = classesHeld > 0 && percentage < 75;

    let eligibilityStatus: SubjectAttendanceDetail['eligibilityStatus'] = 'No Classes';
    if (classesHeld > 0) {
      if (percentage >= 85) {
        eligibilityStatus = 'Eligible';
      } else if (percentage >= 75) {
        eligibilityStatus = 'Condonation';
      } else {
        eligibilityStatus = 'Shortage';
      }
    }

    // Calculate classes needed to reach 75%
    // (Attended + X) / (Held + X) >= 0.75  =>  Attended + X >= 0.75*Held + 0.75*X  =>  0.25*X >= 0.75*Held - Attended
    let classesNeededFor75 = 0;
    if (classesHeld > 0 && percentage < 75) {
      const required = Math.ceil((0.75 * classesHeld - classesAttended) / 0.25);
      classesNeededFor75 = Math.max(0, required);
    }

    return {
      subjectId: sub.id,
      subjectCode: sub.code,
      subjectName: sub.name,
      classesHeld,
      classesAttended,
      classesAbsent,
      classesLate,
      classesExcused,
      percentage,
      isShortage,
      eligibilityStatus,
      classesNeededFor75,
      recentSessions
    };
  });
}


