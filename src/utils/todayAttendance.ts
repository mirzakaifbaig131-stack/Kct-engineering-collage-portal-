import type {
  AttendanceSession,
  AttendanceStatus,
  SmartAttendanceSession
} from '../types/index.ts';

export interface TodayClassStudentRow {
  studentId: string;
  usn: string;
  studentName: string;
  status: AttendanceStatus;
  remarks?: string;
}

export interface TodayClassCardData {
  id: string;
  source: 'official' | 'live';
  departmentCode: string;
  semester: number;
  section: string;
  subjectCode: string;
  subjectName: string;
  date: string;
  slotOrHour: string;
  classroomName?: string;
  recordedBy: string;
  updatedAt: string;
  presentEntries: TodayClassStudentRow[];
  absentEntries: TodayClassStudentRow[];
  excusedEntries: TodayClassStudentRow[];
  allEntries: TodayClassStudentRow[];
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  totalMarked: number;
}

export interface TodayAttendanceBoardFilters {
  departmentCode?: string;
  semester?: number | 'ALL';
  section?: string;
  searchQuery?: string;
}

export interface TodayAttendanceBoardSummary {
  todayKey: string;
  classes: TodayClassCardData[];
  totalClassesHeld: number;
  totalPresentToday: number;
  totalAbsentToday: number;
  totalLateToday: number;
  attendanceRate: number;
  latestPublishedDate: string | null;
}

/**
 * Returns local calendar date in YYYY-MM-DD format (avoids UTC midnight date drift).
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Extracts a YYYY-MM-DD local date key from an ISO timestamp string.
 */
export function isoToLocalDateKey(isoString?: string | null): string | null {
  if (!isoString) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoString.trim())) {
    return isoString.trim();
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return null;
  return getLocalDateKey(parsed);
}

/**
 * Formats a YYYY-MM-DD date string for readable institutional display.
 */
export function formatDisplayDate(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey;
  const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
  return localDate.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function normalizeSearch(value?: string): string {
  return (value || '').trim().toLowerCase();
}

function mapOfficialSessionToCard(session: AttendanceSession): TodayClassCardData {
  const allEntries: TodayClassStudentRow[] = (session.entries || [])
    .map((e) => ({
      studentId: e.studentId,
      usn: e.usn,
      studentName: e.studentName,
      status: e.status,
      remarks: e.remarks
    }))
    .sort((a, b) => a.usn.localeCompare(b.usn));

  const presentEntries = allEntries.filter((e) => e.status === 'present' || e.status === 'late');
  const absentEntries = allEntries.filter((e) => e.status === 'absent');
  const excusedEntries = allEntries.filter((e) => e.status === 'excused');
  const lateCount = allEntries.filter((e) => e.status === 'late').length;

  return {
    id: session.id,
    source: 'official',
    departmentCode: session.departmentCode,
    semester: session.semester,
    section: session.section,
    subjectCode: session.subjectCode,
    subjectName: session.subjectName,
    date: session.date,
    slotOrHour: session.slotOrHour,
    classroomName: session.classroomName,
    recordedBy: session.recordedBy,
    updatedAt: session.updatedAt || session.createdAt,
    presentEntries,
    absentEntries,
    excusedEntries,
    allEntries,
    presentCount: presentEntries.length,
    lateCount,
    absentCount: absentEntries.length,
    excusedCount: excusedEntries.length,
    totalMarked: allEntries.length
  };
}

function mapSmartSessionToCard(
  session: SmartAttendanceSession,
  todayKey: string
): TodayClassCardData {
  const presentEntries: TodayClassStudentRow[] = (session.entries || [])
    .map((e) => ({
      studentId: e.studentId,
      usn: e.usn,
      studentName: e.studentName,
      status: 'present' as AttendanceStatus,
      remarks: e.remarks
    }))
    .sort((a, b) => a.usn.localeCompare(b.usn));

  const startLabel = new Date(session.startTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  return {
    id: session.id,
    source: 'live',
    departmentCode: session.departmentCode,
    semester: session.semester,
    section: session.section,
    subjectCode: session.subjectCode,
    subjectName: session.subjectName,
    date: todayKey,
    slotOrHour: `Live Class (${startLabel})`,
    classroomName: session.classroomName,
    recordedBy: session.teacherName || session.teacherEmail,
    updatedAt: session.updatedAt || session.startTime,
    presentEntries,
    absentEntries: [],
    excusedEntries: [],
    allEntries: presentEntries,
    presentCount: presentEntries.length,
    lateCount: 0,
    absentCount: 0,
    excusedCount: 0,
    totalMarked: presentEntries.length
  };
}

/**
 * Builds the read-only "Today's Class Present Students" board from official sessions
 * and any active live sessions for today.
 */
export function buildTodayClassBoard(
  sessions: AttendanceSession[],
  activeSmartSessions: SmartAttendanceSession[],
  todayKey: string = getLocalDateKey(),
  filters: TodayAttendanceBoardFilters = {}
): TodayAttendanceBoardSummary {
  const deptFilter = filters.departmentCode && filters.departmentCode !== 'ALL'
    ? filters.departmentCode.toUpperCase()
    : null;
  const semFilter =
    filters.semester !== undefined && filters.semester !== 'ALL'
      ? Number(filters.semester)
      : null;
  const secFilter = filters.section && filters.section !== 'ALL'
    ? filters.section.toUpperCase()
    : null;
  const q = normalizeSearch(filters.searchQuery);

  const allDates = sessions
    .map((s) => s.date)
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .sort((a, b) => b.localeCompare(a));
  const latestPublishedDate = allDates.length > 0 ? allDates[0] : null;

  const finalizedSmartIds = new Set<string>();
  const todayCards: TodayClassCardData[] = [];

  sessions.forEach((session) => {
    if (session.date !== todayKey) return;
    if (session.smartSessionId) {
      finalizedSmartIds.add(session.smartSessionId);
    }
    todayCards.push(mapOfficialSessionToCard(session));
  });

  activeSmartSessions.forEach((smart) => {
    if (finalizedSmartIds.has(smart.id)) return;
    const smartDate = isoToLocalDateKey(smart.startTime) || isoToLocalDateKey(smart.createdAt);
    if (smartDate !== todayKey) return;
    todayCards.push(mapSmartSessionToCard(smart, todayKey));
  });

  const filteredCards: TodayClassCardData[] = [];

  todayCards.forEach((card) => {
    if (deptFilter && card.departmentCode.toUpperCase() !== deptFilter) return;
    if (semFilter !== null && card.semester !== semFilter) return;
    if (secFilter && card.section.toUpperCase() !== secFilter) return;

    if (!q) {
      filteredCards.push(card);
      return;
    }

    const matchesClassMeta =
      card.subjectCode.toLowerCase().includes(q) ||
      card.subjectName.toLowerCase().includes(q) ||
      card.departmentCode.toLowerCase().includes(q) ||
      card.slotOrHour.toLowerCase().includes(q);

    if (matchesClassMeta) {
      filteredCards.push(card);
      return;
    }

    const matchingAll = card.allEntries.filter(
      (entry) =>
        entry.studentName.toLowerCase().includes(q) ||
        entry.usn.toLowerCase().includes(q)
    );

    if (matchingAll.length > 0) {
      const matchingPresent = matchingAll.filter(
        (e) => e.status === 'present' || e.status === 'late'
      );
      const matchingAbsent = matchingAll.filter((e) => e.status === 'absent');
      const matchingExcused = matchingAll.filter((e) => e.status === 'excused');
      filteredCards.push({
        ...card,
        presentEntries: matchingPresent,
        absentEntries: matchingAbsent,
        excusedEntries: matchingExcused,
        allEntries: matchingAll
      });
    }
  });

  filteredCards.sort((a, b) => {
    if (a.source !== b.source) return a.source === 'live' ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  let totalPresentToday = 0;
  let totalAbsentToday = 0;
  let totalLateToday = 0;
  let totalMarkedToday = 0;

  filteredCards.forEach((card) => {
    totalPresentToday += card.presentCount;
    totalAbsentToday += card.absentCount;
    totalLateToday += card.lateCount;
    totalMarkedToday += card.totalMarked;
  });

  const attendanceRate =
    totalMarkedToday > 0
      ? Math.round((totalPresentToday / totalMarkedToday) * 1000) / 10
      : 0;

  return {
    todayKey,
    classes: filteredCards,
    totalClassesHeld: filteredCards.length,
    totalPresentToday,
    totalAbsentToday,
    totalLateToday,
    attendanceRate,
    latestPublishedDate
  };
}
