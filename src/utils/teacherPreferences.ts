import type { Student, StudentAttendanceSummary } from '../types/index.ts';
import { formatUsn, validateUsn } from './attendance.ts';

export interface TeacherAttendancePrefs {
  departmentCode: string;
  semester: number;
  section: string;
  subjectId: string;
  classroomId?: string;
  radiusMeters?: number;
  durationMinutes?: number;
  updatedAt: string;
}

const TEACHER_PREFS_KEY = 'kct_teacher_attendance_prefs_v1';

export function loadTeacherAttendancePrefs(): TeacherAttendancePrefs | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(TEACHER_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TeacherAttendancePrefs>;
    if (!parsed.departmentCode || typeof parsed.semester !== 'number' || !parsed.section) {
      return null;
    }
    return {
      departmentCode: parsed.departmentCode,
      semester: parsed.semester,
      section: parsed.section,
      subjectId: parsed.subjectId || '',
      classroomId: parsed.classroomId,
      radiusMeters: typeof parsed.radiusMeters === 'number' ? parsed.radiusMeters : undefined,
      durationMinutes: typeof parsed.durationMinutes === 'number' ? parsed.durationMinutes : undefined,
      updatedAt: parsed.updatedAt || new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export function saveTeacherAttendancePrefs(prefs: Omit<TeacherAttendancePrefs, 'updatedAt'>): TeacherAttendancePrefs {
  const payload: TeacherAttendancePrefs = {
    ...prefs,
    updatedAt: new Date().toISOString()
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TEACHER_PREFS_KEY, JSON.stringify(payload));
    }
  } catch {
    // Storage quota or private browsing mode
  }
  return payload;
}

function parseTimeToMinutes(hourStr: string, minStr: string, meridiem?: string): number {
  let hour = parseInt(hourStr, 10);
  const minute = parseInt(minStr, 10);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return -1;
  const mer = meridiem?.toUpperCase();
  if (mer === 'PM' && hour < 12) hour += 12;
  if (mer === 'AM' && hour === 12) hour = 0;
  // Heuristic for Indian college hours without AM/PM (01:00 - 06:00 means PM)
  if (!mer && hour >= 1 && hour <= 6) hour += 12;
  return hour * 60 + minute;
}

/**
 * Matches the current clock time to the active KCT timetable period/hour slot.
 * Example slot: "Hour 1 (09:00 - 10:00 AM)" or "Hour 5 (02:00 - 03:00 PM)"
 */
export function detectCurrentTimeSlot(timeSlots: string[], now: Date = new Date()): string {
  if (!timeSlots || timeSlots.length === 0) {
    return 'Hour 1 (09:00 - 10:00 AM)';
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  for (const slot of timeSlots) {
    const match = slot.match(
      /(\d{1,2}):(\d{2})\s*(AM|PM)?\s*[-–]\s*(\d{1,2}):(\d{2})\s*(AM|PM)?/i
    );
    if (!match) continue;

    const [, sh, sm, sMer, eh, em, eMer] = match;
    const endMinutes = parseTimeToMinutes(eh, em, eMer);
    // If start has no AM/PM but end has PM and start <= end (e.g. 02:00 - 03:00 PM), inherit PM;
    // If start is 11:00 and end is 12:00 PM, 11:00 stays AM.
    let inferredStartMer = sMer;
    if (!inferredStartMer && eMer) {
      const startHourNum = parseInt(sh, 10);
      const endHourNum = parseInt(eh, 10);
      if (eMer.toUpperCase() === 'PM' && startHourNum <= endHourNum && startHourNum < 12 && startHourNum >= 1 && startHourNum <= 6) {
        inferredStartMer = 'PM';
      } else if (eMer.toUpperCase() === 'AM') {
        inferredStartMer = 'AM';
      }
    }
    const startMinutes = parseTimeToMinutes(sh, sm, inferredStartMer);

    if (startMinutes >= 0 && endMinutes > startMinutes) {
      if (nowMinutes >= startMinutes && nowMinutes < endMinutes) {
        return slot;
      }
    }
  }

  return timeSlots[0];
}

/**
 * Builds the direct 1-scan check-in URL embedded in the classroom QR code.
 */
export function buildSessionJoinUrl(origin: string, sessionId: string, code: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('sessionId', sessionId);
  params.set('code', code.trim().toUpperCase());
  return `${cleanOrigin}/attendance/join?${params.toString()}`;
}

export interface CsvRosterParseResult {
  validStudents: Student[];
  duplicateUsns: string[];
  invalidRows: { line: number; raw: string; reason: string }[];
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === '\t') && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses a pasted or uploaded CSV/TSV roster into valid KCT Student records.
 * Supports either full headers (USN,Name,Department,Semester,Section,RollNumber,Email,Phone,PIN)
 * or compact 2-column sheets (USN,Name) using the provided default class values.
 */
export function parseStudentRosterCsv(
  csvText: string,
  existingStudents: Student[],
  defaults: { departmentCode: string; semester: number; section: string }
): CsvRosterParseResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const existingUsns = new Set(existingStudents.map((s) => formatUsn(s.usn)));
  const seenInBatch = new Set<string>();
  const validStudents: Student[] = [];
  const duplicateUsns: string[] = [];
  const invalidRows: { line: number; raw: string; reason: string }[] = [];

  if (lines.length === 0) {
    return { validStudents, duplicateUsns, invalidRows };
  }

  // Detect optional header row
  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const hasHeader =
    firstCols.some((c) => c === 'usn' || c === 'studentusn' || c === 'universityseatnumber') &&
    firstCols.some((c) => c === 'name' || c === 'studentname' || c === 'fullname');

  const idxOf = (aliases: string[], fallback: number): number => {
    if (!hasHeader) return fallback;
    for (const alias of aliases) {
      const i = firstCols.indexOf(alias);
      if (i !== -1) return i;
    }
    return -1;
  };

  const usnIdx = idxOf(['usn', 'studentusn', 'universityseatnumber'], 0);
  const nameIdx = idxOf(['name', 'studentname', 'fullname'], 1);
  const deptIdx = idxOf(['department', 'departmentcode', 'dept', 'branch'], 2);
  const semIdx = idxOf(['semester', 'sem'], 3);
  const secIdx = idxOf(['section', 'sec'], 4);
  const rollIdx = idxOf(['rollnumber', 'rollno', 'roll'], 5);
  const emailIdx = idxOf(['email', 'emailid'], 6);
  const phoneIdx = idxOf(['phone', 'mobile', 'phonenumber', 'contact'], 7);
  const pinIdx = idxOf(['pin', 'verificationpin', 'loginpin'], 8);

  const startIndex = hasHeader ? 1 : 0;
  const nowIso = new Date().toISOString();

  for (let i = startIndex; i < lines.length; i += 1) {
    const raw = lines[i];
    const lineNum = i + 1;
    const cols = splitCsvLine(raw);

    const rawUsn = usnIdx >= 0 ? (cols[usnIdx] || '') : '';
    const rawName = nameIdx >= 0 ? (cols[nameIdx] || '') : '';

    const cleanUsn = formatUsn(rawUsn);
    if (!cleanUsn) {
      invalidRows.push({ line: lineNum, raw, reason: 'Missing USN' });
      continue;
    }

    if (!validateUsn(cleanUsn)) {
      invalidRows.push({ line: lineNum, raw, reason: 'Invalid USN format (expected e.g. 3KC23CS001)' });
      continue;
    }

    if (!rawName || rawName.trim().length < 2) {
      invalidRows.push({ line: lineNum, raw, reason: 'Missing student name' });
      continue;
    }

    if (existingUsns.has(cleanUsn) || seenInBatch.has(cleanUsn)) {
      duplicateUsns.push(cleanUsn);
      continue;
    }

    const rawDept = deptIdx >= 0 && cols[deptIdx] ? cols[deptIdx].trim().toUpperCase() : defaults.departmentCode;
    const rawSem = semIdx >= 0 && cols[semIdx] ? parseInt(cols[semIdx], 10) : defaults.semester;
    const semester = !Number.isNaN(rawSem) && rawSem >= 1 && rawSem <= 8 ? rawSem : defaults.semester;
    const section = secIdx >= 0 && cols[secIdx] ? cols[secIdx].trim().toUpperCase().slice(0, 2) : defaults.section;
    const rollNumber = rollIdx >= 0 && cols[rollIdx] ? cols[rollIdx].trim() : undefined;
    const email = emailIdx >= 0 && cols[emailIdx] ? cols[emailIdx].trim() : undefined;
    const phone = phoneIdx >= 0 && cols[phoneIdx] ? cols[phoneIdx].trim() : undefined;
    const rawPin = pinIdx >= 0 && cols[pinIdx] ? cols[pinIdx].replace(/\D/g, '') : '';
    const passcode = rawPin.length >= 4 ? rawPin.slice(0, 6) : undefined;

    seenInBatch.add(cleanUsn);
    validStudents.push({
      id: `st-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      usn: cleanUsn,
      name: rawName.trim(),
      departmentCode: rawDept,
      semester,
      section,
      rollNumber,
      email,
      phone,
      passcode,
      isActive: true,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso
    });
  }

  return { validStudents, duplicateUsns, invalidRows };
}

/**
 * Generates a clean, shareable WhatsApp/Notice summary of students below VTU shortage threshold.
 */
export function buildShortageWhatsappText(
  meta: { departmentCode: string; semester: number; section: string; subjectLabel?: string },
  shortageSummaries: StudentAttendanceSummary[],
  minPercentage: number = 75
): string {
  const header = [
    `*K.C.T. Engineering College, Kalaburagi*`,
    `VTU Attendance Shortage Alert (<${minPercentage}%)`,
    `Class: ${meta.departmentCode} · Sem ${meta.semester} · Sec ${meta.section}${meta.subjectLabel ? ` · ${meta.subjectLabel}` : ''}`,
    `Date: ${new Date().toLocaleDateString('en-IN')}`,
    ''
  ];

  if (shortageSummaries.length === 0) {
    return [...header, `All enrolled students currently meet the >=${minPercentage}% VTU requirement.`].join('\n');
  }

  const rows = shortageSummaries.map(
    (s, idx) =>
      `${idx + 1}. ${s.student.usn} — ${s.student.name}: *${s.percentage}%* (${s.attendedClasses}/${s.totalClasses})`
  );

  return [
    ...header,
    `Shortage Students (${shortageSummaries.length}):`,
    ...rows,
    '',
    'Students below 75% are advised to attend all upcoming classes and meet their department HOD.'
  ].join('\n');
}
