import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { LocalDataService, DEFAULT_TIME_SLOTS } from '../../services/localStorageData.ts';
import { 
  validateUsn, 
  formatUsn, 
  filterStudents, 
  filterAttendanceSessions,
  calculateStudentAttendance, 
  calculateBatchSummaries, 
  checkDuplicateSession,
  generateAttendanceReportCsv,
  generateSessionRegisterCsv,
  getAttendanceHighlights,
  DEFAULT_ATTENDANCE_THRESHOLDS,
  calculateSemesterAttendanceSummary
} from '../../utils/attendance.ts';
import type { 
  Student, 
  Subject, 
  AttendanceSession, 
  StudentAttendanceEntry, 
  AttendanceStatus,
  AttendancePolicy,
  AttendanceThresholdConfig,
  StudentStatus
} from '../../types/index.ts';
import {
  ClipboardCheck,
  Users,
  BookOpen,
  BarChart3,
  Download,
  Upload,
  Plus,
  Edit3,
  Trash2,
  Check,
  X,
  AlertTriangle,
  Search,
  Filter,
  Calendar,
  Clock,
  RefreshCw,
  FileText,
  CheckCircle2,
  XCircle,
  Eye,
  AlertCircle,
  ShieldAlert,
  Info,
  Trophy,
  Award,
  SlidersHorizontal,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserX,
  Settings,
  ArrowUp,
  ArrowDown,
  Sparkles,
  MapPin,
  Radio,
  ExternalLink
} from 'lucide-react';
import { SmartAttendanceTeacherTab } from './SmartAttendanceTeacherTab.tsx';
import { BulkStudentImportModal } from './BulkStudentImportModal.tsx';
import { AttendanceSyncService } from '../../services/attendanceSyncService.ts';
import { SmartAttendanceService } from '../../services/smartAttendanceService.ts';
import { AttendanceSyncBar, SyncStatusBadge } from '../attendance/AttendanceSyncBar.tsx';
import { buildShortageWhatsappText } from '../../utils/teacherPreferences.ts';
import { getLocalDateKey } from '../../utils/todayAttendance.ts';
import { getAdminApiToken } from '../../lib/adminSessionToken.ts';

interface AttendanceManagementProps {
  currentUserEmail?: string | null;
  triggerSuccess: (msg: string) => void;
  triggerError: (msg: string) => void;
}

type AttendanceSubTab = 'smart-gps' | 'mark' | 'records' | 'reports' | 'students' | 'subjects' | 'timings' | 'backup';

const DEPARTMENTS = [
  { code: 'CSE', name: 'Computer Science and Engineering' },
  { code: 'ECE', name: 'Electronics and Communication Engineering' },
  { code: 'ME', name: 'Mechanical Engineering' },
  { code: 'CE', name: 'Civil Engineering' },
  { code: 'ASH', name: 'Allied Science and Humanities' }
];

export const AttendanceManagement: React.FC<AttendanceManagementProps> = ({
  currentUserEmail,
  triggerSuccess,
  triggerError
}) => {
  const [subTab, setSubTab] = useState<AttendanceSubTab>('mark');

  // Subscribe to active smart sessions for the live badge
  const [hasActiveSmartSession, setHasActiveSmartSession] = useState(false);
  useEffect(() => {
    return SmartAttendanceService.subscribeToActiveSessions((activeList) => {
      setHasActiveSmartSession(activeList.length > 0);
    });
  }, []);

  // Core data states
  const [students, setStudents] = useState<Student[]>(() => LocalDataService.getStudents());
  const [subjects, setSubjects] = useState<Subject[]>(() => LocalDataService.getSubjects());
  const [sessions, setSessions] = useState<AttendanceSession[]>(() => LocalDataService.getAttendanceSessions());
  const [timeSlots, setTimeSlots] = useState<string[]>(() => LocalDataService.getTimeSlots());

  const syncStudentsToServer = (nextStudents: Student[]) => {
    const token = getAdminApiToken();
    if (!token || typeof fetch === 'undefined' || navigator.onLine === false) return;
    void fetch('/api/admin/students', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ students: nextStudents })
    }).catch(() => {});
  };

  const syncSubjectsToServer = (nextSubjects: Subject[]) => {
    const token = getAdminApiToken();
    if (!token || typeof fetch === 'undefined' || navigator.onLine === false) return;
    void fetch('/api/admin/subjects', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ subjects: nextSubjects })
    }).catch(() => {});
  };

  const syncTimeSlotsToServer = (nextSlots: string[]) => {
    const token = getAdminApiToken();
    if (!token || typeof fetch === 'undefined' || navigator.onLine === false) return;
    void fetch('/api/admin/time-slots', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ timeSlots: nextSlots })
    }).catch(() => {});
  };

  // Save to LocalDataService and server whenever data states change
  const updateStudents = (newStudents: Student[]) => {
    setStudents(newStudents);
    LocalDataService.saveStudents(newStudents);
    syncStudentsToServer(newStudents);
  };

  const updateSubjects = (newSubjects: Subject[]) => {
    setSubjects(newSubjects);
    LocalDataService.saveSubjects(newSubjects);
    syncSubjectsToServer(newSubjects);
  };

  // Keep sessions synchronized with offline queue, IndexedDB, and server/Firebase auto-sync
  useEffect(() => {
    AttendanceSyncService.startAutoSync();
    void AttendanceSyncService.hydrateFromFirestore();

    const token = getAdminApiToken();
    if (typeof fetch !== 'undefined' && navigator.onLine !== false) {
      void fetch('/api/cms/bootstrap', {
        headers: token ? { Accept: 'application/json', Authorization: `Bearer ${token}` } : { Accept: 'application/json' }
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((boot) => {
          if (!boot) return;
          if (Array.isArray(boot.students)) {
            LocalDataService.saveStudents(boot.students);
            setStudents(boot.students);
          }
          if (Array.isArray(boot.subjects)) {
            LocalDataService.saveSubjects(boot.subjects);
            setSubjects(boot.subjects);
          }
          if (Array.isArray(boot.timeSlots)) {
            LocalDataService.saveTimeSlots(boot.timeSlots);
            setTimeSlots(boot.timeSlots);
          }
        })
        .catch(() => {});
    }

    return AttendanceSyncService.subscribe((snap) => {
      setSessions(snap.sessions);
    });
  }, []);

  const updateSessions = (newSessions: AttendanceSession[]) => {
    setSessions(newSessions);
    LocalDataService.saveAttendanceSessions(newSessions);
  };

  const updateTimeSlots = (newSlots: string[]) => {
    setTimeSlots(newSlots);
    LocalDataService.saveTimeSlots(newSlots);
    syncTimeSlotsToServer(newSlots);
  };

  // In-app Delete Confirmation Modal State (replaces window.confirm)
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'student' | 'subject' | 'session' | 'timeSlot' | 'restoreSafety' | 'resetDefaults';
    id: string;
    title: string;
    subtitle?: string;
    warning?: string;
  } | null>(null);

  // Custom Time Slot Modal & Management State
  const [timeSlotModalOpen, setTimeSlotModalOpen] = useState(false);
  const [customSlotRaw, setCustomSlotRaw] = useState('');
  const [customHourLabel, setCustomHourLabel] = useState('Hour 8');
  const [customStartTime, setCustomStartTime] = useState('05:00 PM');
  const [customEndTime, setCustomEndTime] = useState('06:00 PM');
  const [editingTimeSlot, setEditingTimeSlot] = useState<string | null>(null);
  const [editingSlotValue, setEditingSlotValue] = useState<string>('');

  // -------------------------------------------------------------
  // TAB 1: MARK ATTENDANCE STATE
  // -------------------------------------------------------------
  const [markDept, setMarkDept] = useState<string>('CSE');
  const [markSemester, setMarkSemester] = useState<number>(5);
  const [markSection, setMarkSection] = useState<string>('A');
  const [markSubjectId, setMarkSubjectId] = useState<string>('');
  const [markDate, setMarkDate] = useState<string>(() => getLocalDateKey());
  const [markSlot, setMarkSlot] = useState<string>(() => {
    const loaded = LocalDataService.getTimeSlots();
    return loaded[0] || 'Hour 1 (09:00 - 10:00 AM)';
  });
  const [markNotes, setMarkNotes] = useState<string>('');
  const [markStudentSearch, setMarkStudentSearch] = useState<string>('');
  const [markCorrectionReason, setMarkCorrectionReason] = useState<string>('');
  
  // Student entries being marked for current session
  const [attendanceEntries, setAttendanceEntries] = useState<Record<string, { status: AttendanceStatus | ''; remarks: string }>>({});
  const [existingSessionId, setExistingSessionId] = useState<string | null>(null);

  // Save confirmation modal state
  const [confirmSaveModalOpen, setConfirmSaveModalOpen] = useState(false);

  // Available subjects for the selected Dept & Semester
  const availableMarkSubjects = useMemo(() => {
    return subjects.filter((s) => s.departmentCode === markDept && s.semester === markSemester);
  }, [subjects, markDept, markSemester]);

  // Ensure a valid subject is selected when department or semester changes
  useEffect(() => {
    if (availableMarkSubjects.length > 0) {
      if (!availableMarkSubjects.some((s) => s.id === markSubjectId)) {
        setMarkSubjectId(availableMarkSubjects[0].id);
      }
    } else {
      setMarkSubjectId('');
    }
  }, [availableMarkSubjects, markSubjectId]);

  // -------------------------------------------------------------
  // SUMMARY CARDS STATE & FILTERS
  // -------------------------------------------------------------
  const [summarySemester, setSummarySemester] = useState<number>(5);
  const [summarySubjectId, setSummarySubjectId] = useState<string>('');
  const [summaryDate, setSummaryDate] = useState<string>(() => getLocalDateKey());
  const [summarySlot, setSummarySlot] = useState<string>(() => {
    const loaded = LocalDataService.getTimeSlots();
    return loaded[0] || 'Hour 1 (09:00 - 10:00 AM)';
  });
  const [summaryDept, setSummaryDept] = useState<string>('ALL');

  // Subjects available for the summary semester
  const summaryAvailableSubjects = useMemo(() => {
    return subjects.filter((s) => s.semester === summarySemester);
  }, [subjects, summarySemester]);

  // Keep summarySubjectId valid when semester changes
  useEffect(() => {
    if (summaryAvailableSubjects.length > 0) {
      if (!summaryAvailableSubjects.some((s) => s.id === summarySubjectId)) {
        setSummarySubjectId(summaryAvailableSubjects[0].id);
      }
    } else {
      setSummarySubjectId('');
    }
  }, [summaryAvailableSubjects, summarySubjectId]);

  // Keep summary state in sync with marking form when on 'mark' subtab
  useEffect(() => {
    if (subTab === 'mark') {
      setSummarySemester(markSemester);
      if (markSubjectId) setSummarySubjectId(markSubjectId);
      setSummaryDate(markDate);
      setSummarySlot(markSlot);
      setSummaryDept(markDept);
    }
  }, [subTab, markSemester, markSubjectId, markDate, markSlot, markDept]);

  // Automatically calculate the 4 summary cards
  const semesterSummary = useMemo(() => {
    // If currently on mark tab and the filters match the active marking session, evaluate active live entries
    const isLiveMarking = subTab === 'mark' && 
      summarySemester === markSemester && 
      summarySubjectId === markSubjectId &&
      summaryDate === markDate &&
      summarySlot === markSlot;

    return calculateSemesterAttendanceSummary(students, sessions, {
      semester: summarySemester,
      subjectId: summarySubjectId || undefined,
      departmentCode: summaryDept !== 'ALL' ? summaryDept : undefined,
      date: summaryDate,
      slotOrHour: summarySlot,
      activeEntries: isLiveMarking ? attendanceEntries : undefined
    });
  }, [
    students,
    sessions,
    summarySemester,
    summarySubjectId,
    summaryDept,
    summaryDate,
    summarySlot,
    subTab,
    markSemester,
    markSubjectId,
    markDate,
    markSlot,
    attendanceEntries
  ]);


  const classStudents = useMemo(() => {
    return filterStudents(students, {
      departmentCode: markDept,
      semester: markSemester,
      section: markSection,
      activeOnly: true
    }).sort((a, b) => a.usn.localeCompare(b.usn));
  }, [students, markDept, markSemester, markSection]);

  const displayedClassStudents = useMemo(() => {
    if (!markStudentSearch.trim()) return classStudents;
    const q = markStudentSearch.toLowerCase().trim();
    return classStudents.filter((st) =>
      st.name.toLowerCase().includes(q) ||
      st.usn.toLowerCase().includes(q) ||
      (st.rollNumber && st.rollNumber.toLowerCase().includes(q))
    );
  }, [classStudents, markStudentSearch]);

  // Check if an existing session already exists for this class, subject, date, and slot
  useEffect(() => {
    if (!markSubjectId) return;

    const existing = checkDuplicateSession(sessions, {
      departmentCode: markDept,
      semester: markSemester,
      section: markSection,
      subjectId: markSubjectId,
      date: markDate,
      slotOrHour: markSlot
    });

    if (existing) {
      setExistingSessionId(existing.id);
      setMarkNotes(existing.notes || '');
      const map: Record<string, { status: AttendanceStatus | ''; remarks: string }> = {};
      existing.entries.forEach((entry) => {
        map[entry.studentId] = {
          status: entry.status,
          remarks: entry.remarks || ''
        };
      });
      // For any student enrolled after this session was originally created, leave status unassigned
      classStudents.forEach((st) => {
        if (!map[st.id]) {
          map[st.id] = { status: '', remarks: '' };
        }
      });
      setAttendanceEntries(map);
    } else {
      setExistingSessionId(null);
      setMarkNotes('');
      // Do NOT silently mark every student Present by default:
      // Initialize with unassigned status so the teacher actively marks or clicks Quick Fill
      const map: Record<string, { status: AttendanceStatus | ''; remarks: string }> = {};
      classStudents.forEach((st) => {
        map[st.id] = { status: '', remarks: '' };
      });
      setAttendanceEntries(map);
    }
  }, [markDept, markSemester, markSection, markSubjectId, markDate, markSlot, sessions, classStudents]);

  // Quick batch actions for marking attendance
  const handleMarkAll = (status: AttendanceStatus) => {
    const updated: Record<string, { status: AttendanceStatus | ''; remarks: string }> = {};
    classStudents.forEach((st) => {
      updated[st.id] = {
        status,
        remarks: attendanceEntries[st.id]?.remarks || ''
      };
    });
    setAttendanceEntries(updated);
  };

  const handleClearAllStatuses = () => {
    const updated: Record<string, { status: AttendanceStatus | ''; remarks: string }> = {};
    classStudents.forEach((st) => {
      updated[st.id] = {
        status: '',
        remarks: attendanceEntries[st.id]?.remarks || ''
      };
    });
    setAttendanceEntries(updated);
  };

  const handleToggleStudent = (studentId: string, status: AttendanceStatus) => {
    setAttendanceEntries((prev) => ({
      ...prev,
      [studentId]: {
        status,
        remarks: prev[studentId]?.remarks || ''
      }
    }));
  };

  const handleUpdateRemarks = (studentId: string, remarks: string) => {
    setAttendanceEntries((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status || 'present',
        remarks
      }
    }));
  };

  // Pre-save verification before showing confirmation modal
  const handleInitiateSave = () => {
    if (!markSubjectId) {
      triggerError('Please select a subject or create one in Manage Subjects first.');
      return;
    }
    if (classStudents.length === 0) {
      triggerError('No active students found in this class. Please add students first.');
      return;
    }

    // Check if any student has not been marked
    const unmarkedStudents = classStudents.filter((st) => !attendanceEntries[st.id]?.status);
    if (unmarkedStudents.length > 0) {
      triggerError(`${unmarkedStudents.length} student${unmarkedStudents.length > 1 ? 's are' : ' is'} not yet marked. Please assign attendance status for all students or use 'Mark All Present'.`);
      return;
    }

    setConfirmSaveModalOpen(true);
  };

  // Confirmed execution of save/overwrite (Offline-first with Firebase Auto-Sync & duplicate prevention)
  const handleConfirmSaveAttendance = async () => {
    const selectedSubject = subjects.find((s) => s.id === markSubjectId);
    if (!selectedSubject) {
      triggerError('Selected subject could not be verified.');
      setConfirmSaveModalOpen(false);
      return;
    }

    const entriesList: StudentAttendanceEntry[] = classStudents.map((st) => ({
      studentId: st.id,
      usn: st.usn,
      studentName: st.name,
      status: (attendanceEntries[st.id]?.status || 'absent') as AttendanceStatus,
      method: 'manual',
      remarks: attendanceEntries[st.id]?.remarks || ''
    }));

    const presentCount = entriesList.filter((e) => e.status === 'present').length;
    const absentCount = entriesList.filter((e) => e.status === 'absent').length;
    const lateCount = entriesList.filter((e) => e.status === 'late').length;
    const excusedCount = entriesList.filter((e) => e.status === 'excused').length;

    const timestamp = new Date().toISOString();
    const existingRecord = existingSessionId
      ? sessions.find((s) => s.id === existingSessionId)
      : undefined;

    const saveResult = await AttendanceSyncService.saveSessionOfflineFirst({
      id: existingRecord?.id,
      dedupeKey: existingRecord?.dedupeKey,
      departmentCode: markDept,
      semester: markSemester,
      section: markSection,
      subjectId: selectedSubject.id,
      subjectCode: selectedSubject.code,
      subjectName: selectedSubject.name,
      date: markDate,
      slotOrHour: markSlot,
      entries: entriesList,
      totalStudents: entriesList.length,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      notes: markNotes,
      recordedBy: existingRecord?.recordedBy || currentUserEmail || 'College Faculty / Admin',
      lastModifiedBy: existingRecord ? (currentUserEmail || 'Faculty Teacher') : undefined,
      lastModifiedAt: existingRecord ? timestamp : undefined,
      correctionReason: existingRecord
        ? markCorrectionReason.trim() || existingRecord.correctionReason || 'Manual roll call update'
        : undefined,
      method: existingRecord?.method || 'manual',
      smartSessionId: existingRecord?.smartSessionId,
      classroomName: existingRecord?.classroomName,
      createdAt: existingRecord?.createdAt || timestamp,
      updatedAt: timestamp
    });

    setSessions(saveResult.sessions);
    setExistingSessionId(saveResult.savedSession.id);
    if (existingRecord) {
      setMarkCorrectionReason('');
    }
    setConfirmSaveModalOpen(false);

    const verb = existingRecord ? 'updated' : 'saved';
    if (saveResult.syncOutcome === 'synced') {
      triggerSuccess(
        `Attendance for ${selectedSubject.code} (${markDate}) ${verb} and synced to Firebase.`
      );
    } else if (saveResult.syncOutcome === 'pending') {
      triggerSuccess(
        `Attendance for ${selectedSubject.code} (${markDate}) ${verb} offline (Pending). Will auto-sync when internet returns.`
      );
    } else {
      triggerError(
        `Saved locally on this device, but Firebase sync failed: ${saveResult.errorMessage || 'Tap Retry in Sync Queue.'}`
      );
    }
  };

  // -------------------------------------------------------------
  // TAB 2: RECORDS ARCHIVE FILTERING & ACTIONS
  // -------------------------------------------------------------
  const [recordFilterDept, setRecordFilterDept] = useState<string>('ALL');
  const [recordFilterSem, setRecordFilterSem] = useState<number>(0);
  const [recordFilterSec, setRecordFilterSec] = useState<string>('ALL');
  const [recordFilterSubject, setRecordFilterSubject] = useState<string>('ALL');
  const [recordStartDate, setRecordStartDate] = useState<string>('');
  const [recordEndDate, setRecordEndDate] = useState<string>('');
  const [viewingSession, setViewingSession] = useState<AttendanceSession | null>(null);

  const filteredSessions = useMemo(() => {
    return filterAttendanceSessions(sessions, {
      departmentCode: recordFilterDept,
      semester: recordFilterSem,
      section: recordFilterSec,
      subjectId: recordFilterSubject,
      startDate: recordStartDate,
      endDate: recordEndDate
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [sessions, recordFilterDept, recordFilterSem, recordFilterSec, recordFilterSubject, recordStartDate, recordEndDate]);

  const handleDeleteSession = (sessionId: string) => {
    const sess = sessions.find((s) => s.id === sessionId);
    setDeleteTarget({
      type: 'session',
      id: sessionId,
      title: sess ? `${sess.subjectCode} · ${sess.subjectName} (${sess.date})` : 'Attendance Record',
      subtitle: sess ? `${sess.departmentCode} Sem ${sess.semester} Sec ${sess.section} · ${sess.slotOrHour}` : undefined,
      warning: 'This action will permanently delete this lecture register and recalculate student attendance statistics.'
    });
  };

  const handleEditSessionFromList = (session: AttendanceSession) => {
    setMarkDept(session.departmentCode);
    setMarkSemester(session.semester);
    setMarkSection(session.section);
    setMarkSubjectId(session.subjectId);
    setMarkDate(session.date);
    setMarkSlot(session.slotOrHour);
    setSubTab('mark');
  };

  const handleDownloadSessionCsv = (session: AttendanceSession) => {
    const csv = generateSessionRegisterCsv(session, 'K.C.T. Engineering College, Kalaburagi');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KCT_Register_${session.departmentCode}_Sem${session.semester}_${session.subjectCode}_${session.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerSuccess(`Exported daily register CSV for ${session.subjectCode}.`);
  };

  // -------------------------------------------------------------
  // TAB 3: REPORTS & VTU SHORTAGE STATE
  // -------------------------------------------------------------
  const [reportDept, setReportDept] = useState<string>('CSE');
  const [reportSem, setReportSem] = useState<number>(5);
  const [reportSec, setReportSec] = useState<string>('A');
  const [reportSubjectId, setReportSubjectId] = useState<string>('ALL');
  
  // Configurable calculation policy & thresholds
  const [calculationPolicy, setCalculationPolicy] = useState<AttendancePolicy>('official_vtu');
  const [thresholdConfig, setThresholdConfig] = useState<AttendanceThresholdConfig>(DEFAULT_ATTENDANCE_THRESHOLDS);
  const [showConfigPanel, setShowConfigPanel] = useState<boolean>(false);
  const [viewingStudentHistory, setViewingStudentHistory] = useState<Student | null>(null);

  const reportClassStudents = useMemo(() => {
    return filterStudents(students, {
      departmentCode: reportDept,
      semester: reportSem,
      section: reportSec,
      activeOnly: false // Include transferred/inactive students with history
    }).sort((a, b) => a.usn.localeCompare(b.usn));
  }, [students, reportDept, reportSem, reportSec]);

  const studentSummaries = useMemo(() => {
    return calculateBatchSummaries(reportClassStudents, sessions, {
      filterSubjectId: reportSubjectId,
      policy: calculationPolicy,
      thresholds: thresholdConfig
    });
  }, [reportClassStudents, sessions, reportSubjectId, calculationPolicy, thresholdConfig]);

  // Overall batch statistics
  const reportStats = useMemo(() => {
    const active = studentSummaries.filter((s) => s.totalClasses > 0);
    const totalStudents = studentSummaries.length;
    if (active.length === 0) {
      return {
        totalStudents,
        avgAttendance: 0,
        shortages: 0,
        condonations: 0,
        eligible: 0
      };
    }
    const sum = active.reduce((acc, curr) => acc + curr.percentage, 0);
    return {
      totalStudents,
      avgAttendance: Math.round((sum / active.length) * 10) / 10,
      shortages: active.filter((s) => s.isShortage).length,
      condonations: active.filter((s) => s.eligibilityStatus === 'Condonation').length,
      eligible: active.filter((s) => s.eligibilityStatus === 'Eligible').length
    };
  }, [studentSummaries]);

  // Most Present & Most Absent Highlights
  const reportHighlights = useMemo(() => {
    return getAttendanceHighlights(studentSummaries, 3);
  }, [studentSummaries]);

  const handleExportBatchReportCsv = () => {
    const sub = subjects.find((s) => s.id === reportSubjectId);
    const subTitle = sub ? `${sub.code} - ${sub.name}` : 'All Enrolled Subjects';
    const csv = generateAttendanceReportCsv(studentSummaries, {
      collegeName: 'K.C.T. Engineering College, Kalaburagi',
      department: reportDept,
      semester: reportSem,
      section: reportSec,
      subjectName: subTitle,
      generatedAt: new Date().toLocaleDateString('en-IN'),
      policy: calculationPolicy
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KCT_Attendance_Report_${reportDept}_Sem${reportSem}_Sec${reportSec}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerSuccess('Attendance spreadsheet CSV generated and downloaded.');
  };

  const handleExportShortageCsv = () => {
    const shortageList = studentSummaries.filter(
      (s) => s.totalClasses > 0 && s.percentage < thresholdConfig.minimumCondonationPercentage
    );
    if (shortageList.length === 0) {
      triggerSuccess(`No students are below ${thresholdConfig.minimumCondonationPercentage}% in ${reportDept} Sem ${reportSem} Sec ${reportSec}.`);
      return;
    }
    const sub = subjects.find((s) => s.id === reportSubjectId);
    const subTitle = sub ? `${sub.code} - ${sub.name} (Shortage <${thresholdConfig.minimumCondonationPercentage}%)` : `All Subjects (Shortage <${thresholdConfig.minimumCondonationPercentage}%)`;
    const csv = generateAttendanceReportCsv(shortageList, {
      collegeName: 'K.C.T. Engineering College, Kalaburagi',
      department: reportDept,
      semester: reportSem,
      section: reportSec,
      subjectName: subTitle,
      generatedAt: new Date().toLocaleDateString('en-IN'),
      policy: calculationPolicy
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KCT_Shortage_List_${reportDept}_Sem${reportSem}_Sec${reportSec}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerSuccess(`Exported ${shortageList.length} shortage student${shortageList.length === 1 ? '' : 's'} (<${thresholdConfig.minimumCondonationPercentage}%) to CSV.`);
  };

  const handleCopyShortageSummary = () => {
    const shortageList = studentSummaries.filter(
      (s) => s.totalClasses > 0 && s.percentage < thresholdConfig.minimumCondonationPercentage
    );
    const sub = subjects.find((s) => s.id === reportSubjectId);
    const text = buildShortageWhatsappText(
      {
        departmentCode: reportDept,
        semester: reportSem,
        section: reportSec,
        subjectLabel: sub ? `${sub.code} ${sub.name}` : undefined
      },
      shortageList,
      thresholdConfig.minimumCondonationPercentage
    );
    navigator.clipboard.writeText(text);
    triggerSuccess(
      shortageList.length > 0
        ? `Copied shortage alert for ${shortageList.length} student${shortageList.length === 1 ? '' : 's'} — ready to paste in WhatsApp or email.`
        : 'Copied class eligibility summary — all students currently meet attendance threshold.'
    );
  };

  // -------------------------------------------------------------
  // TAB 4: MANAGE STUDENTS STATE & CRUD
  // -------------------------------------------------------------
  const [studentSearch, setStudentSearch] = useState('');
  const [studentFilterDept, setStudentFilterDept] = useState('ALL');
  const [studentFilterSem, setStudentFilterSem] = useState(0);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [bulkImportModalOpen, setBulkImportModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [studentForm, setStudentForm] = useState({
    name: '',
    usn: '',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '',
    dob: '',
    email: '',
    phone: '',
    isActive: true,
    status: 'active' as StudentStatus
  });

  const filteredStudentsList = useMemo(() => {
    return filterStudents(students, {
      departmentCode: studentFilterDept,
      semester: studentFilterSem,
      query: studentSearch,
      activeOnly: false
    }).sort((a, b) => a.usn.localeCompare(b.usn));
  }, [students, studentFilterDept, studentFilterSem, studentSearch]);

  const handleOpenStudentModal = (student?: Student) => {
    if (student) {
      setEditingStudentId(student.id);
      setStudentForm({
        name: student.name,
        usn: student.usn,
        departmentCode: student.departmentCode,
        semester: student.semester,
        section: student.section,
        rollNumber: student.rollNumber || '',
        dob: student.dob || '',
        email: student.email || '',
        phone: student.phone || '',
        isActive: student.isActive,
        status: student.status || (student.isActive ? 'active' : 'inactive')
      });
    } else {
      setEditingStudentId(null);
      setStudentForm({
        name: '',
        usn: '',
        departmentCode: 'CSE',
        semester: 5,
        section: 'A',
        rollNumber: '',
        dob: '',
        email: '',
        phone: '',
        isActive: true,
        status: 'active'
      });
    }
    setStudentModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim()) {
      triggerError('Student name is required.');
      return;
    }
    const cleanUsn = formatUsn(studentForm.usn);
    if (!validateUsn(cleanUsn)) {
      triggerError('Please enter a valid alphanumeric USN (e.g. 3KC22CS001).');
      return;
    }

    // Check USN uniqueness
    const duplicateUsn = students.find((s) => s.usn.toUpperCase() === cleanUsn && s.id !== editingStudentId);
    if (duplicateUsn) {
      triggerError(`USN ${cleanUsn} is already assigned to student "${duplicateUsn.name}".`);
      return;
    }

    const timestamp = new Date().toISOString();

    if (editingStudentId) {
      const oldStudent = students.find((s) => s.id === editingStudentId);
      const updated = students.map((s) => (s.id === editingStudentId ? {
        ...s,
        ...studentForm,
        usn: cleanUsn,
        isActive: studentForm.status === 'active',
        updatedAt: timestamp
      } : s));
      updateStudents(updated);

      // If USN or name changed, update the entry details in existing attendance sessions
      if (oldStudent && (oldStudent.usn !== cleanUsn || oldStudent.name !== studentForm.name)) {
        const updatedSessions = sessions.map((sess) => {
          let hasChange = false;
          const newEntries = sess.entries.map((entry) => {
            if (entry.studentId === editingStudentId || entry.usn.toUpperCase() === oldStudent.usn.toUpperCase()) {
              hasChange = true;
              return {
                ...entry,
                studentId: editingStudentId,
                usn: cleanUsn,
                studentName: studentForm.name
              };
            }
            return entry;
          });
          return hasChange ? { ...sess, entries: newEntries } : sess;
        });
        updateSessions(updatedSessions);
        updatedSessions.forEach((sess, idx) => {
          if (sess !== sessions[idx]) {
            void AttendanceSyncService.saveSessionOfflineFirst(sess);
          }
        });
      }

      triggerSuccess(`Student ${studentForm.name} record updated.`);
    } else {
      const newStudent: Student = {
        id: `std-${Date.now()}`,
        ...studentForm,
        usn: cleanUsn,
        isActive: studentForm.status === 'active',
        createdAt: timestamp,
        updatedAt: timestamp
      };
      updateStudents([...students, newStudent]);
      triggerSuccess(`Student ${studentForm.name} enrolled with USN ${cleanUsn}.`);
    }
    setStudentModalOpen(false);
  };

  const handleDeleteStudent = (studentId: string, name: string) => {
    const st = students.find((s) => s.id === studentId);
    setDeleteTarget({
      type: 'student',
      id: studentId,
      title: name,
      subtitle: st ? `USN: ${st.usn} · ${st.departmentCode} Sem ${st.semester} Sec ${st.section}` : undefined,
      warning: 'Removing this student will erase their enrollment record. Historical session registers where this student was already marked will preserve their historical attendance data.'
    });
  };

  // -------------------------------------------------------------
  // TAB 5: MANAGE SUBJECTS STATE & CRUD
  // -------------------------------------------------------------
  const [subjectSearch, setSubjectSearch] = useState('');
  const [subjectFilterDept, setSubjectFilterDept] = useState('ALL');
  const [subjectFilterSem, setSubjectFilterSem] = useState(0);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjectForm, setSubjectForm] = useState({
    code: '',
    name: '',
    departmentCode: 'CSE',
    semester: 5,
    type: 'Theory' as 'Theory' | 'Practical' | 'Elective',
    credits: 3
  });

  const filteredSubjectsList = useMemo(() => {
    return subjects.filter((s) => {
      if (subjectFilterDept !== 'ALL' && s.departmentCode !== subjectFilterDept) return false;
      if (subjectFilterSem !== 0 && s.semester !== subjectFilterSem) return false;
      if (subjectSearch.trim() !== '') {
        const q = subjectSearch.toLowerCase().trim();
        return s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
      }
      return true;
    }).sort((a, b) => a.code.localeCompare(b.code));
  }, [subjects, subjectFilterDept, subjectFilterSem, subjectSearch]);

  const handleOpenSubjectModal = (sub?: Subject) => {
    if (sub) {
      setEditingSubjectId(sub.id);
      setSubjectForm({
        code: sub.code,
        name: sub.name,
        departmentCode: sub.departmentCode,
        semester: sub.semester,
        type: sub.type || 'Theory',
        credits: sub.credits || 3
      });
    } else {
      setEditingSubjectId(null);
      setSubjectForm({
        code: '',
        name: '',
        departmentCode: 'CSE',
        semester: 5,
        type: 'Theory',
        credits: 3
      });
    }
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectForm.code.trim() || !subjectForm.name.trim()) {
      triggerError('Subject code and subject name are required.');
      return;
    }
    const cleanCode = subjectForm.code.trim().toUpperCase();

    // Check code uniqueness within same department and semester
    const duplicate = subjects.find(
      (s) => s.code.toUpperCase() === cleanCode && 
             s.departmentCode === subjectForm.departmentCode && 
             s.semester === subjectForm.semester &&
             s.id !== editingSubjectId
    );
    if (duplicate) {
      triggerError(`Subject code ${cleanCode} already exists in ${subjectForm.departmentCode} Sem ${subjectForm.semester}.`);
      return;
    }

    if (editingSubjectId) {
      const updated = subjects.map((s) => (s.id === editingSubjectId ? {
        ...s,
        ...subjectForm,
        code: cleanCode
      } : s));
      updateSubjects(updated);
      triggerSuccess(`Subject ${cleanCode} updated.`);
    } else {
      const newSubject: Subject = {
        id: `sub-${Date.now()}`,
        ...subjectForm,
        code: cleanCode,
        createdAt: new Date().toISOString()
      };
      updateSubjects([...subjects, newSubject]);
      triggerSuccess(`Subject ${cleanCode} added successfully.`);
    }
    setSubjectModalOpen(false);
  };

  const handleDeleteSubject = (subjectId: string, code: string) => {
    const sub = subjects.find((s) => s.id === subjectId);
    setDeleteTarget({
      type: 'subject',
      id: subjectId,
      title: code,
      subtitle: sub ? `${sub.name} · ${sub.departmentCode} Sem ${sub.semester}` : undefined,
      warning: 'Attendance records previously recorded under this subject will be preserved in historical records.'
    });
  };

  // -------------------------------------------------------------
  // TAB 6: BACKUP & RESTORE
  // -------------------------------------------------------------
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hasSafetyBackup, setHasSafetyBackup] = useState(() => LocalDataService.hasPreRestoreBackup());

  const handleDownloadBackup = () => {
    const jsonStr = LocalDataService.exportAttendanceBackupJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kct_attendance_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    triggerSuccess('Complete attendance database JSON backup downloaded.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = LocalDataService.importAttendanceBackupJson(content, true);
      if (res.success) {
        setStudents(LocalDataService.getStudents());
        setSubjects(LocalDataService.getSubjects());
        setSessions(LocalDataService.getAttendanceSessions());
        setHasSafetyBackup(true);
        triggerSuccess(res.message);
      } else {
        triggerError(res.message);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleRestoreSafetyBackup = () => {
    setDeleteTarget({
      type: 'restoreSafety',
      id: 'safety-backup',
      title: 'Pre-Operation Safety Backup Snapshot',
      warning: 'This will revert students, subjects, and attendance sessions back to the snapshot saved prior to your previous reset or restore.'
    });
  };

  const handleResetAttendanceDefaults = () => {
    setDeleteTarget({
      type: 'resetDefaults',
      id: 'reset-defaults',
      title: 'Reset Entire Attendance Database to Verified Defaults',
      warning: 'This will reset custom students, subjects, and attendance records to initial verified K.C.T. engineering samples. A safety snapshot will be created automatically.'
    });
  };

  // In-app deletion and destructive action executor (replaces window.confirm)
  const handleExecuteDelete = () => {
    if (!deleteTarget) return;
    const { type, id, title } = deleteTarget;

    if (type === 'session') {
      const updated = sessions.filter((s) => s.id !== id);
      setSessions(updated);
      void AttendanceSyncService.deleteSession(id);
      if (viewingSession?.id === id) {
        setViewingSession(null);
      }
      triggerSuccess('Attendance session record deleted successfully.');
    } else if (type === 'student') {
      const updated = students.filter((s) => s.id !== id);
      updateStudents(updated);
      triggerSuccess(`Student "${title}" deleted successfully.`);
    } else if (type === 'subject') {
      const updated = subjects.filter((s) => s.id !== id);
      updateSubjects(updated);
      triggerSuccess(`Subject "${title}" deleted successfully.`);
    } else if (type === 'timeSlot') {
      const updated = timeSlots.filter((slot) => slot !== id);
      updateTimeSlots(updated);
      if (markSlot === id) {
        setMarkSlot(updated[0] || 'Hour 1 (09:00 - 10:00 AM)');
      }
      if (summarySlot === id) {
        setSummarySlot(updated[0] || 'Hour 1 (09:00 - 10:00 AM)');
      }
      triggerSuccess(`Class time slot "${title}" removed.`);
    } else if (type === 'restoreSafety') {
      const res = LocalDataService.restoreFromPreOperationBackup();
      if (res.success) {
        const restoredStudents = LocalDataService.getStudents();
        const restoredSubjects = LocalDataService.getSubjects();
        setStudents(restoredStudents);
        setSubjects(restoredSubjects);
        setSessions(LocalDataService.getAttendanceSessions());
        syncStudentsToServer(restoredStudents);
        syncSubjectsToServer(restoredSubjects);
        triggerSuccess('Successfully reverted to the pre-operation recovery snapshot.');
      } else {
        triggerError(res.message);
      }
    } else if (type === 'resetDefaults') {
      if (id === 'reset-slots') {
        updateTimeSlots(DEFAULT_TIME_SLOTS);
        setMarkSlot(DEFAULT_TIME_SLOTS[0]);
        setSummarySlot(DEFAULT_TIME_SLOTS[0]);
        triggerSuccess('Reset to standard VTU 7-hour college timetable.');
        setDeleteTarget(null);
        return;
      }
      try {
        LocalDataService.exportAttendanceBackupJson();
        setHasSafetyBackup(true);
      } catch (e) {
        // ignore
      }
      LocalDataService.resetAttendanceToDefaults();
      const resetStudents = LocalDataService.getStudents();
      const resetSubjects = LocalDataService.getSubjects();
      setStudents(resetStudents);
      setSubjects(resetSubjects);
      setSessions(LocalDataService.getAttendanceSessions());
      syncStudentsToServer(resetStudents);
      syncSubjectsToServer(resetSubjects);
      triggerSuccess('Attendance data reset to verified sample records.');
    }

    setDeleteTarget(null);
  };

  // Add custom class time slot configured by admin
  const handleAddCustomTimeSlot = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    let newSlotName = '';
    if (customSlotRaw.trim()) {
      newSlotName = customSlotRaw.trim();
    } else if (customHourLabel.trim() && customStartTime && customEndTime) {
      newSlotName = `${customHourLabel.trim()} (${customStartTime} - ${customEndTime})`;
    } else {
      triggerError('Please enter a time slot name or specify hour label with start & end times.');
      return;
    }

    if (timeSlots.includes(newSlotName)) {
      triggerError('This class time slot already exists in your timetable.');
      return;
    }

    const updated = [...timeSlots, newSlotName];
    updateTimeSlots(updated);
    setMarkSlot(newSlotName);
    setSummarySlot(newSlotName);
    setCustomSlotRaw('');
    triggerSuccess(`Class time "${newSlotName}" added to timetable.`);
    setTimeSlotModalOpen(false);
  };

  const handleQuickAddPresetSlot = (preset: string) => {
    if (timeSlots.includes(preset)) {
      triggerError(`"${preset}" is already in your timetable schedule.`);
      return;
    }
    const updated = [...timeSlots, preset];
    updateTimeSlots(updated);
    setMarkSlot(preset);
    setSummarySlot(preset);
    triggerSuccess(`Added "${preset}" to timetable.`);
  };

  const handleStartEditTimeSlot = (slot: string) => {
    setEditingTimeSlot(slot);
    setEditingSlotValue(slot);
  };

  const handleSaveEditedTimeSlot = (oldSlot: string) => {
    const trimmed = editingSlotValue.trim();
    if (!trimmed) {
      triggerError('Class time slot name cannot be empty.');
      return;
    }
    if (trimmed !== oldSlot && timeSlots.includes(trimmed)) {
      triggerError('A class time slot with this name already exists.');
      return;
    }

    const updated = timeSlots.map((s) => (s === oldSlot ? trimmed : s));
    updateTimeSlots(updated);

    if (markSlot === oldSlot) setMarkSlot(trimmed);
    if (summarySlot === oldSlot) setSummarySlot(trimmed);

    // Update existing session registers referencing this time slot
    const updatedSessions = sessions.map((sess) =>
      sess.slotOrHour === oldSlot ? { ...sess, slotOrHour: trimmed } : sess
    );
    if (updatedSessions.some((s, i) => s.slotOrHour !== sessions[i].slotOrHour)) {
      updateSessions(updatedSessions);
      updatedSessions.forEach((sess, idx) => {
        if (sess.slotOrHour !== sessions[idx].slotOrHour) {
          void AttendanceSyncService.saveSessionOfflineFirst(sess);
        }
      });
    }

    setEditingTimeSlot(null);
    triggerSuccess(`Class time updated to "${trimmed}".`);
  };

  const handleMoveTimeSlot = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= timeSlots.length) return;
    const newSlots = [...timeSlots];
    const [removed] = newSlots.splice(index, 1);
    newSlots.splice(targetIndex, 0, removed);
    updateTimeSlots(newSlots);
    triggerSuccess('Timetable period order updated.');
  };

  const handleDeleteTimeSlot = (slot: string) => {
    const usageCount = sessions.filter((s) => s.slotOrHour === slot).length;
    setDeleteTarget({
      type: 'timeSlot',
      id: slot,
      title: slot,
      subtitle: usageCount > 0 
        ? `Currently used in ${usageCount} recorded lecture register${usageCount > 1 ? 's' : ''}` 
        : 'Not used in any recorded sessions yet',
      warning: 'Removing this class time will remove it from the college timetable and selection dropdowns.'
    });
  };

  const handlePromptResetTimeSlots = () => {
    setDeleteTarget({
      type: 'resetDefaults',
      id: 'reset-slots',
      title: 'Reset Timetable to VTU 7-Hour Default Schedule',
      warning: 'This will reset your class times back to the standard college timetable (Hour 1 to Hour 7, 09:00 AM - 05:00 PM).'
    });
  };

  // Quick stats for marking tab header
  const markedPresentCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'present').length;
  const markedAbsentCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'absent').length;
  const markedLateCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'late').length;
  const markedExcusedCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'excused').length;
  const unmarkedCount = classStudents.filter((st) => !attendanceEntries[st.id]?.status).length;

  return (
    <div className="space-y-6">
      
      {/* Module Title & Institutional Meta */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#0B192C] text-amber-400 shadow-xs">
              <ClipboardCheck className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-serif text-2xl font-bold text-slate-900 tracking-tight">
                Academic Attendance & Timetable Management
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                <span>K.C.T. Engineering College</span>
                <span>·</span>
                <span>VTU Belagavi Compliance</span>
                <span>·</span>
                <span>Department of Academic Affairs</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="font-medium">Active Academic Session</span>
        </div>
      </div>

      {/* Institutional Notice & Live Public Hosting Quick Access */}
      <div className="p-3.5 rounded-xl bg-slate-900 text-slate-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-slate-800 shadow-xs">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed text-slate-300">
            Attendance is recorded exclusively here in Admin and hosted live online. Public visitors can only view who is <strong>Present</strong> in today&apos;s classes on the read-only public board.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/attendance"
            className="px-3.5 py-1.5 text-xs font-bold text-[#0B192C] bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <span>Public Today&apos;s Board</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={() => setSubTab('backup')}
            className="px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700"
          >
            Backup &amp; Export
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 4 AUTOMATICALLY CALCULATED SUMMARY CARDS & FILTERS */}
      {/* ========================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden space-y-0">
        {/* Analytics Header & Register Balance */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-[#0B192C] to-slate-900 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
                <BarChart3 className="w-4 h-4" />
              </span>
              <h3 className="font-serif text-sm sm:text-base font-bold text-white tracking-wide">
                Semester Attendance Live Overview
              </h3>
            </div>
            <p className="text-[11px] text-slate-300">
              Live automated session calculation for Semester {summarySemester} · {summaryAvailableSubjects.find((s) => s.id === summarySubjectId)?.name || 'All Enrolled Courses'}
            </p>
          </div>

          {/* Academic Register Balance */}
          <div className="inline-flex items-center gap-2 bg-slate-800/90 border border-slate-700/80 px-3.5 py-1.5 rounded-xl text-xs text-slate-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Roll Call Balance:</span>
            <span className="font-semibold text-emerald-400">{semesterSummary.presentStudents} Present</span>
            <span>·</span>
            <span className="font-semibold text-rose-400">{semesterSummary.absentStudents} Absent</span>
            <span>·</span>
            <span className="font-semibold text-amber-300">{semesterSummary.notMarkedStudents} Unmarked</span>
            <span>({semesterSummary.totalStudents} Enrolled)</span>
          </div>
        </div>

        {/* Filters Bar: Semester, Subject, Date, and Session Slot */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* 1. Semester Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Filter className="w-3 h-3 text-blue-900" />
              <span>Filter by Semester</span>
            </label>
            <select
              value={summarySemester}
              onChange={(e) => {
                const newSem = Number(e.target.value);
                setSummarySemester(newSem);
                if (subTab === 'mark') {
                  setMarkSemester(newSem);
                }
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s} ({students.filter((st) => st.semester === s && st.isActive !== false).length} Students)
                </option>
              ))}
            </select>
          </div>

          {/* 2. Course / Subject Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <BookOpen className="w-3 h-3 text-blue-900" />
              <span>Filter by Subject</span>
            </label>
            <select
              value={summarySubjectId}
              onChange={(e) => {
                const newSubId = e.target.value;
                setSummarySubjectId(newSubId);
                if (subTab === 'mark' && newSubId) {
                  setMarkSubjectId(newSubId);
                }
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
            >
              {summaryAvailableSubjects.length > 0 ? (
                summaryAvailableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name} ({s.departmentCode})
                  </option>
                ))
              ) : (
                <option value="">No subjects found for Semester {summarySemester}</option>
              )}
            </select>
          </div>

          {/* 3. Session Date Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3 h-3 text-blue-900" />
              <span>Session Date</span>
            </label>
            <input
              type="date"
              value={summaryDate}
              onChange={(e) => {
                setSummaryDate(e.target.value);
                if (subTab === 'mark') {
                  setMarkDate(e.target.value);
                }
              }}
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
            />
          </div>

          {/* 4. Session Slot Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-blue-900" />
              <span>Class Session / Slot</span>
            </label>
            <select
              value={summarySlot}
              onChange={(e) => {
                setSummarySlot(e.target.value);
                if (subTab === 'mark') {
                  setMarkSlot(e.target.value);
                }
              }}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
            >
              {timeSlots.map((slot) => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </select>
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* THE FOUR AUTOMATICALLY CALCULATED SUMMARY CARDS */}
        {/* ----------------------------------------------------------- */}
        <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-white">
          {/* Card 1: Total Students */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 shadow-2xs space-y-2 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Total Students</span>
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-900 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-serif text-3xl font-bold text-slate-900 font-mono">
                {semesterSummary.totalStudents}
              </div>
              <p className="text-[11px] text-slate-500">
                Enrolled in Semester {summarySemester}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-600">
              <span>Class Roster</span>
              <span className="font-semibold text-blue-950 font-mono">{students.length} College Total</span>
            </div>
          </div>

          {/* Card 2: Present Students */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/90 shadow-2xs space-y-2 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-950">Present Students</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-serif text-3xl font-bold text-emerald-800 font-mono">
                {semesterSummary.presentStudents}
              </div>
              <p className="text-[11px] text-emerald-800 font-medium">
                {semesterSummary.totalStudents > 0 
                  ? `${Math.round((semesterSummary.presentStudents / semesterSummary.totalStudents) * 1000) / 10}% Present Rate`
                  : '0% Attendance'}
              </p>
            </div>
            <div className="pt-2 border-t border-emerald-200/80 flex items-center justify-between text-[10px] text-emerald-800">
              <span>Attending Lecture</span>
              <span className="font-semibold font-mono">{semesterSummary.presentStudents} of {semesterSummary.totalStudents}</span>
            </div>
          </div>

          {/* Card 3: Absent Students */}
          <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200/90 shadow-2xs space-y-2 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-950">Absent Students</span>
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-800 flex items-center justify-center">
                <XCircle className="w-4 h-4" />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-serif text-3xl font-bold text-rose-800 font-mono">
                {semesterSummary.absentStudents}
              </div>
              <p className="text-[11px] text-rose-800 font-medium">
                {semesterSummary.totalStudents > 0 
                  ? `${Math.round((semesterSummary.absentStudents / semesterSummary.totalStudents) * 1000) / 10}% Absentee Rate`
                  : '0% Absent'}
              </p>
            </div>
            <div className="pt-2 border-t border-rose-200/80 flex items-center justify-between text-[10px] text-rose-800">
              <span>Absentee Count</span>
              <span className="font-semibold font-mono">{semesterSummary.absentStudents} of {semesterSummary.totalStudents}</span>
            </div>
          </div>

          {/* Card 4: Not Marked Students */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/90 shadow-2xs space-y-2 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-950">Not Marked Students</span>
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="font-serif text-3xl font-bold text-amber-800 font-mono">
                {semesterSummary.notMarkedStudents}
              </div>
              <p className="text-[11px] text-amber-800 font-medium">
                {semesterSummary.notMarkedStudents === 0 
                  ? 'All students marked' 
                  : `${semesterSummary.notMarkedStudents} awaiting roll call`}
              </p>
            </div>
            <div className="pt-2 border-t border-amber-200/80 flex items-center justify-between text-[10px] text-amber-800">
              <span>Register State</span>
              <span className="font-semibold font-mono">
                {semesterSummary.notMarkedStudents === 0 ? 'Register Complete' : 'Pending Roll Call'}
              </span>
            </div>
          </div>
        </div>

        {/* State Notice & Empty Semester Handling */}
        {semesterSummary.totalStudents === 0 ? (
          <div className="p-3 bg-amber-50 border-t border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>No registered students found for Semester {summarySemester}. You can enroll new students via the <strong>Manage Students</strong> tab.</span>
            </span>
            <button
              type="button"
              onClick={() => setSubTab('students')}
              className="px-2.5 py-1 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded font-semibold text-[11px] shrink-0"
            >
              Enroll Students
            </button>
          </div>
        ) : !semesterSummary.sessionFound ? (
          <div className="p-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Info className="w-4 h-4 text-blue-900 shrink-0" />
              <span>
                No attendance register has been saved yet for {summaryAvailableSubjects.find((s) => s.id === summarySubjectId)?.code || 'this course'} on {summaryDate} ({summarySlot.split(' ')[0]}). All {semesterSummary.totalStudents} enrolled students are currently Not Marked.
              </span>
            </span>
            {subTab !== 'mark' && (
              <button
                type="button"
                onClick={() => {
                  setMarkSemester(summarySemester);
                  if (summarySubjectId) setMarkSubjectId(summarySubjectId);
                  setMarkDate(summaryDate);
                  setMarkSlot(summarySlot);
                  setSubTab('mark');
                }}
                className="px-3 py-1 bg-[#0B192C] text-white rounded text-[11px] font-semibold hover:bg-slate-800 shrink-0 flex items-center gap-1"
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Mark Attendance for this Session</span>
              </button>
            )}
          </div>
        ) : null}
      </div>

      {/* Sub Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {[
          { id: 'mark', label: 'Take & Host Attendance', icon: ClipboardCheck },
          { id: 'smart-gps', label: 'GPS Session (Admin)', icon: MapPin, badge: hasActiveSmartSession ? 'LIVE' : undefined },
          { id: 'records', label: 'Attendance Records', icon: Calendar, badge: sessions.length },
          { id: 'reports', label: 'Subject-wise Reports', icon: BarChart3 },
          { id: 'students', label: 'Manage Students', icon: Users, badge: students.length },
          { id: 'subjects', label: 'Manage Subjects', icon: BookOpen, badge: subjects.length },
          { id: 'timings', label: 'Class Timings', icon: Clock, badge: timeSlots.length },
          { id: 'backup', label: 'Backup & Export', icon: Download }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = subTab === tab.id;
          const isLiveBadge = tab.badge === 'LIVE';
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id as AttendanceSubTab)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-[#0B192C] text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-amber-400' : isLiveBadge ? 'text-emerald-500 animate-pulse' : 'text-slate-500'}`} />
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  isLiveBadge 
                    ? 'bg-emerald-500 text-slate-950 font-black animate-pulse'
                    : isActive 
                    ? 'bg-amber-400 text-slate-950 font-bold' 
                    : 'bg-slate-100 text-slate-600'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* SUB-TAB 0: AUTOMATIC GPS ATTENDANCE */}
      {/* ========================================================= */}
      {subTab === 'smart-gps' && (
        <SmartAttendanceTeacherTab
          students={students}
          subjects={subjects}
          timeSlots={timeSlots}
          currentUserEmail={currentUserEmail}
          triggerSuccess={triggerSuccess}
          triggerError={triggerError}
          onSessionFinalized={() => {
            setSessions(AttendanceSyncService.getSnapshot().sessions);
            setSubTab('records');
          }}
          onSwitchToManual={() => setSubTab('mark')}
        />
      )}

      {/* ========================================================= */}
      {/* SUB-TAB 1: MARK ATTENDANCE */}
      {/* ========================================================= */}
      {subTab === 'mark' && (
        <div className="space-y-6">
          <AttendanceSyncBar
            modeLabel="offline_manual"
            onSyncComplete={(synced, failed) => {
              setSessions(AttendanceSyncService.getSnapshot().sessions);
              if (synced > 0 && failed === 0) {
                triggerSuccess(`Synced ${synced} pending attendance ${synced === 1 ? 'register' : 'registers'} to Firebase.`);
              } else if (failed > 0) {
                triggerError(`${failed} attendance ${failed === 1 ? 'register' : 'registers'} failed to sync.`);
              }
            }}
          />
          
          {/* Class & Subject Selector Bar */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-900" />
                <span>Class Lecture Session Configuration</span>
              </h3>
              {existingSessionId ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                  <Edit3 className="w-3 h-3" />
                  <span>Editing Existing Register</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  <span>New Lecture Session</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department</label>
                <select
                  value={markDept}
                  onChange={(e) => setMarkDept(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.code} value={d.code}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Semester</label>
                <select
                  value={markSemester}
                  onChange={(e) => setMarkSemester(Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Section</label>
                <select
                  value={markSection}
                  onChange={(e) => setMarkSection(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
                >
                  {['A', 'B', 'C'].map((sec) => (
                    <option key={sec} value={sec}>Section {sec}</option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Course / Subject</label>
                <select
                  value={markSubjectId}
                  onChange={(e) => setMarkSubjectId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
                >
                  {availableMarkSubjects.length > 0 ? (
                    availableMarkSubjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
                    ))
                  ) : (
                    <option value="">No subjects found for {markDept} Sem {markSemester}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Date</label>
                <input
                  type="date"
                  value={markDate}
                  onChange={(e) => setMarkDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-semibold text-slate-600">Time Slot / Lecture Hour</label>
                  <button
                    type="button"
                    onClick={() => setTimeSlotModalOpen(true)}
                    className="text-[11px] font-semibold text-blue-900 hover:text-blue-700 flex items-center gap-1 hover:underline cursor-pointer"
                    title="Customize class lecture timings and periods"
                  >
                    <Settings className="w-3 h-3 text-amber-600" />
                    <span>Customize Times</span>
                  </button>
                </div>
                <select
                  value={markSlot}
                  onChange={(e) => {
                    if (e.target.value === '__CUSTOM__') {
                      setTimeSlotModalOpen(true);
                    } else {
                      setMarkSlot(e.target.value);
                    }
                  }}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
                >
                  {timeSlots.map((slot) => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                  <option value="__CUSTOM__">+ Add / Customize Class Times...</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lecture Topic / Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Unit 3: Module 2 Microcontrollers"
                  value={markNotes}
                  onChange={(e) => setMarkNotes(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Student Register Marking Table */}
          {classStudents.length > 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-50/50">
                <div className="space-y-0.5">
                  <h3 className="font-serif text-sm font-bold text-slate-900">
                    Roll Call Register · {markDept} Sem {markSemester} Sec {markSection}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 font-mono">
                    <span>Enrolled: <strong>{classStudents.length}</strong></span>
                    <span>·</span>
                    <span className="text-emerald-800 font-bold">Present: {markedPresentCount}</span>
                    <span>·</span>
                    <span className="text-rose-700 font-bold">Absent: {markedAbsentCount}</span>
                    <span>·</span>
                    <span className="text-amber-800 font-bold">Late: {markedLateCount}</span>
                    <span>·</span>
                    <span className="text-indigo-700 font-bold">Excused: {markedExcusedCount}</span>
                    {unmarkedCount > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-amber-600 font-bold animate-pulse">Unmarked: {unmarkedCount}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Batch Mark Buttons & Search Filter */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="relative min-w-[180px] sm:min-w-[220px]">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={markStudentSearch}
                      onChange={(e) => setMarkStudentSearch(e.target.value)}
                      placeholder="Search student or USN..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-900"
                    />
                    {markStudentSearch && (
                      <button
                        type="button"
                        onClick={() => setMarkStudentSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <span className="text-slate-500 text-[11px] font-semibold ml-1">Quick Fill:</span>
                  <button
                    type="button"
                    onClick={() => handleMarkAll('present')}
                    className="px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold rounded-lg transition-colors text-[11px]"
                  >
                    Mark All Present
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkAll('absent')}
                    className="px-2.5 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold rounded-lg transition-colors text-[11px]"
                  >
                    Mark All Absent
                  </button>
                  <button
                    type="button"
                    onClick={handleClearAllStatuses}
                    className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium rounded-lg transition-colors text-[11px]"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Notice if unrecorded session */}
              {!existingSessionId && unmarkedCount > 0 && (
                <div className="p-3 bg-amber-50/80 border-b border-amber-200 text-xs text-amber-950 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>Unmarked attendance register. Select status for each student or use Quick Fill.</span>
                  </span>
                  <span className="text-[11px] font-semibold text-amber-900 font-mono">
                    {unmarkedCount} pending
                  </span>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">Sl</th>
                      <th className="py-3 px-4 font-mono w-36">USN</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4 text-center w-64">Attendance Status (P / A / L / E)</th>
                      <th className="py-3 px-4">Remarks / Condonation Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedClassStudents.map((st, idx) => {
                      const entry = attendanceEntries[st.id] || { status: '', remarks: '' };
                      const isP = entry.status === 'present';
                      const isA = entry.status === 'absent';
                      const isL = entry.status === 'late';
                      const isE = entry.status === 'excused';

                      return (
                        <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {st.usn}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-slate-900 block">{st.name}</span>
                            {st.rollNumber && (
                              <span className="text-[10px] text-slate-400">Roll: {st.rollNumber}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-100 gap-0.5">
                              {/* Present Button */}
                              <button
                                type="button"
                                title="Present"
                                onClick={() => handleToggleStudent(st.id, 'present')}
                                className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                                  isP
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-slate-700 hover:text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                P
                              </button>

                              {/* Absent Button */}
                              <button
                                type="button"
                                title="Absent"
                                onClick={() => handleToggleStudent(st.id, 'absent')}
                                className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                                  isA
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'text-slate-700 hover:text-rose-700 hover:bg-rose-50'
                                }`}
                              >
                                A
                              </button>

                              {/* Late Button */}
                              <button
                                type="button"
                                title="Late"
                                onClick={() => handleToggleStudent(st.id, 'late')}
                                className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                                  isL
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'text-slate-700 hover:text-amber-700 hover:bg-amber-50'
                                }`}
                              >
                                L
                              </button>

                              {/* Excused Button */}
                              <button
                                type="button"
                                title="Excused / Approved Leave"
                                onClick={() => handleToggleStudent(st.id, 'excused')}
                                className={`px-2.5 py-1 rounded text-xs font-bold transition-all ${
                                  isE
                                    ? 'bg-indigo-600 text-white shadow-xs'
                                    : 'text-slate-700 hover:text-indigo-700 hover:bg-indigo-50'
                                }`}
                              >
                                E
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              placeholder="e.g. Approved leave / Medical note"
                              value={entry.remarks || ''}
                              onChange={(e) => handleUpdateRemarks(st.id, e.target.value)}
                              className="w-full px-2.5 py-1 text-[11px] bg-slate-50 border border-slate-200 rounded focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bottom Action Bar */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  Showing {classStudents.length} active students enrolled in {markDept} Sem {markSemester} Sec {markSection}.
                </span>
                <button
                  type="button"
                  onClick={handleInitiateSave}
                  className="px-6 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-2 shrink-0"
                >
                  <ClipboardCheck className="w-4 h-4 text-amber-400" />
                  <span>{existingSessionId ? 'Review & Overwrite Session' : 'Review & Save Register'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-4">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-serif text-base font-bold text-slate-900">No Students Found in this Class</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  There are currently no active students enrolled for {markDept} Semester {markSemester} Section {markSection}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('students')}
                className="px-4 py-2 bg-[#0B192C] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Enroll Students in this Class</span>
              </button>
            </div>
          )}

          {/* Confirmation Modal before Saving / Overwriting */}
          {confirmSaveModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    existingSessionId ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-900'
                  }`}>
                    <ClipboardCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-bold text-slate-900">
                      {existingSessionId ? 'Confirm Register Overwrite' : 'Confirm Attendance Save'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Please verify session details before committing to official records.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Class:</span>
                    <strong className="text-slate-900">{markDept} Sem {markSemester} Sec {markSection}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Subject:</span>
                    <strong className="text-slate-900 truncate max-w-[200px]">
                      {subjects.find(s => s.id === markSubjectId)?.code}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Date & Slot:</span>
                    <strong className="text-slate-900">{markDate} ({markSlot.split(' ')[0]})</strong>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-mono">
                    <span className="text-emerald-800 font-bold">{markedPresentCount} Present</span>
                    <span className="text-rose-700 font-bold">{markedAbsentCount} Absent</span>
                    <span className="text-amber-800 font-bold">{markedLateCount} Late</span>
                    <span className="text-indigo-700 font-bold">{markedExcusedCount} Excused</span>
                  </div>
                </div>

                {/* Correction Explanation / Reason */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    {existingSessionId ? 'Correction Explanation / Reason *' : 'Session Notes / Explanation (Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={markCorrectionReason}
                    onChange={(e) => setMarkCorrectionReason(e.target.value)}
                    placeholder={existingSessionId ? "e.g. Corrected USN 3KC22CS004 from Absent to Present after teacher manual verification" : "e.g. Topic covered: Module 4 Microprocessors"}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                  />
                  {existingSessionId && (
                    <span className="text-[10px] text-slate-400 block">
                      This explanation and your credentials will be attached to this record in the institutional audit trail.
                    </span>
                  )}
                </div>

                {existingSessionId && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Warning:</strong> An attendance register for this exact course, date, and hour already exists. Proceeding will overwrite the existing entry.
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmSaveModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSaveAttendance}
                    className="px-5 py-2 bg-[#0B192C] hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs"
                  >
                    {existingSessionId ? 'Confirm & Overwrite' : 'Confirm & Save'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ========================================================= */}
      {/* SUB-TAB 2: ATTENDANCE RECORDS */}
      {/* ========================================================= */}
      {subTab === 'records' && (
        <div className="space-y-6">
          
          {/* Records Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department</label>
                <select
                  value={recordFilterDept}
                  onChange={(e) => setRecordFilterDept(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="ALL">All Departments</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d.code} value={d.code}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Semester</label>
                <select
                  value={recordFilterSem}
                  onChange={(e) => setRecordFilterSem(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value={0}>All Semesters</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>Semester {s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Section</label>
                <select
                  value={recordFilterSec}
                  onChange={(e) => setRecordFilterSec(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="ALL">All Sections</option>
                  {['A', 'B', 'C'].map((sec) => (
                    <option key={sec} value={sec}>Section {sec}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Subject</label>
                <select
                  value={recordFilterSubject}
                  onChange={(e) => setRecordFilterSubject(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="ALL">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} · {s.departmentCode} Sem {s.semester}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Start Date</label>
                <input
                  type="date"
                  value={recordStartDate}
                  onChange={(e) => setRecordStartDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">End Date</label>
                <input
                  type="date"
                  value={recordEndDate}
                  onChange={(e) => setRecordEndDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>
          </div>

          {/* Saved Sessions Table */}
          {filteredSessions.length > 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Showing {filteredSessions.length} recorded lecture sessions
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Date & Slot</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Subject</th>
                      <th className="py-3 px-4 text-center">Strength</th>
                      <th className="py-3 px-4 text-center">P / A / L / E Counts</th>
                      <th className="py-3 px-4 text-center">Attendance %</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSessions.map((sess) => {
                      const present = sess.presentCount || 0;
                      const absent = sess.absentCount || 0;
                      const late = sess.lateCount || 0;
                      const excused = sess.excusedCount || 0;
                      const pct = sess.totalStudents > 0 
                        ? Math.round((present / sess.totalStudents) * 100) 
                        : 0;

                      return (
                        <tr key={sess.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 px-4">
                            <span className="font-semibold text-slate-900 block">{sess.date}</span>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {sess.slotOrHour}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-slate-800">{sess.departmentCode} Sem {sess.semester}</span>
                            <span className="text-slate-500 text-[11px] block">Sec {sess.section}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-slate-900 block">{sess.subjectCode}</span>
                            <span className="text-slate-500 text-[11px] line-clamp-1">{sess.subjectName}</span>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {sess.method === 'automatic_gps' ? (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                  <MapPin className="w-2.5 h-2.5" />
                                  <span>Automatic (GPS)</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded">
                                  <ClipboardCheck className="w-2.5 h-2.5 text-slate-400" />
                                  <span>Manual</span>
                                </span>
                              )}
                              <SyncStatusBadge
                                status={sess.syncStatus}
                                compact
                                syncError={sess.syncError}
                              />
                              {sess.syncStatus === 'failed' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await AttendanceSyncService.retryItem(sess.id);
                                    setSessions(AttendanceSyncService.getSnapshot().sessions);
                                    if (res.status === 'synced') {
                                      triggerSuccess(`Synced ${sess.subjectCode} (${sess.date}) to Firebase.`);
                                    } else if (res.error) {
                                      triggerError(res.error);
                                    }
                                  }}
                                  className="text-[10px] font-bold text-rose-700 underline hover:text-rose-900 ml-1"
                                >
                                  Retry
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-semibold">
                            {sess.totalStudents}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-[11px]">
                            <span className="text-emerald-700 font-bold">{present}P</span> · 
                            <span className="text-rose-700 font-bold ml-1">{absent}A</span> · 
                            <span className="text-amber-800 font-bold ml-1">{late}L</span> · 
                            <span className="text-indigo-700 font-bold ml-1">{excused}E</span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold font-mono ${
                              pct >= 75 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}>
                              {pct}%
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingSession(sess)}
                                title="View Session Register"
                                className="p-1.5 text-slate-600 hover:text-blue-900 hover:bg-slate-100 rounded"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditSessionFromList(sess)}
                                title="Edit Session"
                                className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-slate-100 rounded"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadSessionCsv(sess)}
                                title="Download CSV Register"
                                className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-slate-100 rounded"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSession(sess.id)}
                                title="Delete Record"
                                className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <h4 className="font-serif text-base font-bold text-slate-900">No Attendance Records Match Filters</h4>
              <p className="text-xs text-slate-500 mt-1">Try broadening your filter criteria or record a new session.</p>
            </div>
          )}

          {/* Session Detail View Modal */}
          {viewingSession && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200">
                <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-base font-bold text-slate-900">
                      Attendance Register: {viewingSession.subjectCode} - {viewingSession.subjectName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {viewingSession.departmentCode} Sem {viewingSession.semester} Sec {viewingSession.section} · {viewingSession.date} ({viewingSession.slotOrHour})
                    </p>
                  </div>
                  <button
                    onClick={() => setViewingSession(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto flex-1 space-y-4">
                  {/* Session Institutional & Audit Meta Banner */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold ${
                          viewingSession.method === 'automatic_gps'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-blue-100 text-blue-900 border border-blue-200'
                        }`}>
                          {viewingSession.method === 'automatic_gps' ? (
                            <>
                              <MapPin className="w-3 h-3 text-emerald-700" />
                              <span>Automatic Attendance (GPS + Code)</span>
                            </>
                          ) : (
                            <>
                              <ClipboardCheck className="w-3 h-3 text-blue-800" />
                              <span>Manual Attendance Register</span>
                            </>
                          )}
                        </span>
                        {viewingSession.classroomName && (
                          <span className="text-slate-600 font-semibold text-[11px]">
                            Venue: {viewingSession.classroomName}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        Session ID: {viewingSession.id}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
                      <div>
                        <span className="text-slate-400 block">Created / Recorded By:</span>
                        <strong className="text-slate-900">{viewingSession.recordedBy}</strong>
                        <span className="text-slate-400 block text-[10px]">
                          {viewingSession.createdAt ? new Date(viewingSession.createdAt).toLocaleString() : viewingSession.date}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Last Modification & Audit:</span>
                        <strong className="text-slate-900">
                          {viewingSession.lastModifiedBy || viewingSession.recordedBy}
                        </strong>
                        <span className="text-slate-400 block text-[10px]">
                          {viewingSession.lastModifiedAt || viewingSession.updatedAt ? new Date(viewingSession.lastModifiedAt || viewingSession.updatedAt).toLocaleString() : 'No subsequent modifications'}
                        </span>
                      </div>
                    </div>

                    {viewingSession.correctionReason && (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-950 text-[11px]">
                        <strong className="font-bold block text-amber-900 mb-0.5">Correction Explanation / Reason:</strong>
                        <p className="italic leading-relaxed">{viewingSession.correctionReason}</p>
                      </div>
                    )}

                    {viewingSession.notes && (
                      <div className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-700 text-[11px]">
                        <strong className="block text-slate-900 mb-0.5">Session Lecture Topic / Notes:</strong>
                        <p>{viewingSession.notes}</p>
                      </div>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {viewingSession.entries.map((entry, idx) => (
                      <div key={idx} className="p-3 flex items-center justify-between text-xs hover:bg-slate-50">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-slate-400 w-6 text-center">{idx + 1}</span>
                          <div>
                            <span className="font-semibold text-slate-900 block">{entry.studentName}</span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-[11px] text-slate-500 font-bold">{entry.usn}</span>
                              {entry.method === 'automatic_gps' && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded font-mono">
                                  GPS: {entry.distanceMeters ?? 0}m (±{entry.locationAccuracyMeters ?? 0}m)
                                </span>
                              )}
                              {entry.correctedBy && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-amber-900 bg-amber-50 px-1.5 py-0.2 rounded">
                                  Override: {entry.correctedBy}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {entry.remarks && (
                            <span className="text-[11px] text-slate-500 italic max-w-xs truncate" title={entry.remarks}>
                              "{entry.remarks}"
                            </span>
                          )}
                          <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase ${
                            entry.status === 'present'
                              ? 'bg-emerald-100 text-emerald-800'
                              : entry.status === 'absent'
                              ? 'bg-rose-100 text-rose-800'
                              : entry.status === 'late'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {entry.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div className="text-xs text-slate-500">
                    Recorded By: <strong>{viewingSession.recordedBy}</strong>
                    {viewingSession.lastModifiedBy && (
                      <span className="ml-2 text-slate-400">
                        (Modified by: <strong>{viewingSession.lastModifiedBy}</strong>)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadSessionCsv(viewingSession)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingSession(null)}
                      className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-lg"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ========================================================= */}
      {/* SUB-TAB 3: REPORTS & VTU SHORTAGE TRACKING */}
      {/* ========================================================= */}
      {subTab === 'reports' && (
        <div className="space-y-6">
          
          {/* Filter & Policy Bar */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-900" />
                <h3 className="font-serif text-sm font-bold text-slate-900">
                  Attendance Reports & VTU Examination Eligibility Filters
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfigPanel(!showConfigPanel)}
                className="text-xs text-blue-900 hover:text-blue-700 font-semibold flex items-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{showConfigPanel ? 'Hide Threshold Config' : 'Configure VTU Thresholds & Policy'}</span>
              </button>
            </div>

            {/* Configurable Thresholds & Policy Panel */}
            {showConfigPanel && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Academic Calculation Policy & Thresholds</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCalculationPolicy('official_vtu');
                      setThresholdConfig(DEFAULT_ATTENDANCE_THRESHOLDS);
                    }}
                    className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset to VTU Defaults</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Calculation Policy</label>
                    <select
                      value={calculationPolicy}
                      onChange={(e) => setCalculationPolicy(e.target.value as AttendancePolicy)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="official_vtu">Official VTU (Present only counts as attended)</option>
                      <option value="condoned">With Medical Condonation (Present + Excused)</option>
                      <option value="all_inclusive">All-Inclusive (Present + Late + Excused)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Minimum Exam Eligibility (%)</label>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      value={thresholdConfig.minimumCondonationPercentage}
                      onChange={(e) => setThresholdConfig(prev => ({ ...prev, minimumCondonationPercentage: Number(e.target.value) }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Satisfactory Eligibility (%)</label>
                    <input
                      type="number"
                      min={60}
                      max={100}
                      value={thresholdConfig.minimumEligiblePercentage}
                      onChange={(e) => setThresholdConfig(prev => ({ ...prev, minimumEligiblePercentage: Number(e.target.value) }))}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department</label>
                <select
                  value={reportDept}
                  onChange={(e) => setReportDept(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d.code} value={d.code}>{d.code} - {d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Semester</label>
                <select
                  value={reportSem}
                  onChange={(e) => setReportSem(Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>Semester {sem}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Section</label>
                <select
                  value={reportSec}
                  onChange={(e) => setReportSec(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  {['A', 'B', 'C'].map((sec) => (
                    <option key={sec} value={sec}>Section {sec}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Subject Scope</label>
                <select
                  value={reportSubjectId}
                  onChange={(e) => setReportSubjectId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="ALL">All Subjects (Cumulative)</option>
                  {subjects
                    .filter((s) => s.departmentCode === reportDept && s.semester === reportSem)
                    .map((s) => (
                      <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
                    ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleExportBatchReportCsv}
                  className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Full CSV</span>
                </button>
              </div>
            </div>

            {/* 1-Click VTU Shortage Action Strip */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 text-[11px]">
                Quick HOD / Mentor Shortage Actions (&lt;{thresholdConfig.minimumCondonationPercentage}%):
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportShortageCsv}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 font-bold text-[11px] rounded-lg inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-rose-600" />
                  <span>Export Shortage CSV ({reportStats.shortages})</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyShortageSummary}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-semibold text-[11px] rounded-lg inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-900" />
                  <span>Copy WhatsApp Shortage List</span>
                </button>
              </div>
            </div>
          </div>

          {/* Shortage Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] text-slate-500 font-medium">Enrolled Students</span>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">{reportStats.totalStudents}</p>
              <span className="text-[10px] text-slate-400 mt-0.5 block">{reportDept} Sem {reportSem} Sec {reportSec}</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[11px] text-slate-500 font-medium">Batch Average</span>
              <p className="text-2xl font-bold font-mono text-blue-900 mt-1">{reportStats.avgAttendance}%</p>
              <span className="text-[10px] text-blue-700 mt-0.5 block">Class Attendance Mean</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-2xs bg-rose-50/20">
              <span className="text-[11px] text-rose-800 font-semibold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>Attendance Shortage</span>
              </span>
              <p className="text-2xl font-bold font-mono text-rose-600 mt-1">{reportStats.shortages}</p>
              <span className="text-[10px] text-rose-700 font-medium mt-0.5 block">&lt; {thresholdConfig.minimumCondonationPercentage}% VTU Exam Ineligible</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-2xs bg-emerald-50/20">
              <span className="text-[11px] text-emerald-800 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Satisfactory Attendance</span>
              </span>
              <p className="text-2xl font-bold font-mono text-emerald-600 mt-1">{reportStats.eligible}</p>
              <span className="text-[10px] text-emerald-700 font-medium mt-0.5 block">&ge; {thresholdConfig.minimumEligiblePercentage}% Normal Eligibility</span>
            </div>
          </div>

          {/* Highlights: Top Attendees & Shortage Watchlist */}
          {reportHighlights.mostPresent.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Card 1: Most Present */}
              <div className="bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-900 border border-emerald-500/30 text-white rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-500/20 pb-2">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-wider">
                    <Trophy className="w-4 h-4 text-emerald-400" />
                    <span>Most Present Students (Honor Roll)</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                    Highest: {reportHighlights.topPercentage}%
                  </span>
                </div>
                <div className="space-y-2">
                  {reportHighlights.mostPresent.map((item, idx) => (
                    <div key={item.student.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 h-5 rounded-full bg-emerald-400/20 text-emerald-300 font-mono text-[10px] font-bold flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-white">{item.student.name}</span>
                            <span className="text-[10px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-300">{item.student.usn}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            {item.attendedClasses} of {item.totalClasses} classes attended · {item.presentCount}P / {item.lateCount}L
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-emerald-400 text-sm">{item.percentage}%</span>
                        <button
                          type="button"
                          onClick={() => setViewingStudentHistory(item.student)}
                          className="px-2 py-1 text-[10px] bg-emerald-600/30 hover:bg-emerald-600 text-emerald-200 hover:text-white rounded transition-colors"
                        >
                          History
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 2: Most Absent */}
              <div className="bg-gradient-to-br from-rose-950 via-slate-900 to-slate-900 border border-rose-500/30 text-white rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between border-b border-rose-500/20 pb-2">
                  <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase tracking-wider">
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                    <span>Most Absent Students (Shortage Watchlist)</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30">
                    Lowest: {reportHighlights.lowestPercentage}%
                  </span>
                </div>
                <div className="space-y-2">
                  {reportHighlights.mostAbsent.map((item, idx) => {
                    const missed = item.totalClasses - item.attendedClasses;
                    return (
                      <div key={item.student.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded-full bg-rose-500/20 text-rose-300 font-mono text-[10px] font-bold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-white">{item.student.name}</span>
                              <span className="text-[10px] font-mono px-1 rounded bg-rose-500/20 text-rose-300">{item.student.usn}</span>
                            </div>
                            <span className="text-[10px] text-rose-300/80 block mt-0.5">
                              {missed} missed classes ({item.absentCount} unexcused absence)
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-rose-400 text-sm">{item.percentage}%</span>
                          <button
                            type="button"
                            onClick={() => setViewingStudentHistory(item.student)}
                            className="px-2 py-1 text-[10px] bg-rose-600/30 hover:bg-rose-600 text-rose-200 hover:text-white rounded transition-colors"
                          >
                            History
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* Cumulative Register Table with Separate Counts */}
          {studentSummaries.length > 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50/50">
                <div>
                  <h3 className="font-serif text-sm font-bold text-slate-900">
                    Official Student Eligibility Register (VTU Standard)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Policy: <strong>{calculationPolicy === 'official_vtu' ? 'Official VTU (Present only)' : calculationPolicy}</strong> · Threshold: &ge; {thresholdConfig.minimumCondonationPercentage}% required.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportBatchReportCsv}
                  className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Spreadsheet</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">Sl</th>
                      <th className="py-3 px-4 w-32 font-mono">USN</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4 text-center">Conducted</th>
                      <th className="py-3 px-4 text-center">Present</th>
                      <th className="py-3 px-4 text-center">Absent</th>
                      <th className="py-3 px-4 text-center">Late</th>
                      <th className="py-3 px-4 text-center">Excused</th>
                      <th className="py-3 px-4 text-center">Attendance %</th>
                      <th className="py-3 px-4 text-center">VTU Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentSummaries.map((item, idx) => {
                      const isShortage = item.isShortage;
                      const isTopPresent = reportHighlights.mostPresent.some(h => h.student.id === item.student.id && h.percentage >= 85);
                      const isMostAbsent = reportHighlights.mostAbsent.some(h => h.student.id === item.student.id && h.percentage < 75);

                      return (
                        <tr 
                          key={item.student.id} 
                          className={`hover:bg-slate-50 transition-colors ${
                            isMostAbsent 
                              ? 'bg-rose-50/50' 
                              : isTopPresent 
                              ? 'bg-emerald-50/40' 
                              : isShortage 
                              ? 'bg-rose-50/30' 
                              : ''
                          }`}
                        >
                          <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">
                            {item.student.usn}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900">{item.student.name}</span>
                              {isTopPresent && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                  <Trophy className="w-2.5 h-2.5 text-amber-600" />
                                  <span>Honor</span>
                                </span>
                              )}
                              {isMostAbsent && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-900 border border-rose-300">
                                  <AlertTriangle className="w-2.5 h-2.5 text-rose-600" />
                                  <span>Shortage</span>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-semibold">
                            {item.totalClasses}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-emerald-800 font-bold">
                            {item.presentCount}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-rose-700">
                            {item.absentCount}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-amber-800">
                            {item.lateCount}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-indigo-700">
                            {item.excusedCount}
                          </td>
                          <td className="py-3 px-4 text-center font-mono">
                            <span className={`inline-block px-2.5 py-0.5 rounded font-bold text-xs ${
                              item.totalClasses === 0
                                ? 'bg-slate-100 text-slate-600'
                                : item.percentage >= thresholdConfig.minimumEligiblePercentage
                                ? 'bg-emerald-100 text-emerald-800'
                                : item.percentage >= thresholdConfig.minimumCondonationPercentage
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              {item.totalClasses === 0 ? 'N/A' : `${item.percentage}%`}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              item.eligibilityStatus === 'Eligible'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : item.eligibilityStatus === 'Condonation'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : item.eligibilityStatus === 'No Classes'
                                ? 'bg-slate-100 text-slate-600 border border-slate-300'
                                : 'bg-rose-100 text-rose-900 border border-rose-300'
                            }`}>
                              {item.eligibilityStatus === 'Shortage' ? `Shortage (<${thresholdConfig.minimumCondonationPercentage}%)` : item.eligibilityStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setViewingStudentHistory(item.student)}
                              className="px-2.5 py-1 text-[11px] font-semibold text-blue-900 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 rounded transition-colors"
                            >
                              History
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <h4 className="font-serif text-base font-bold text-slate-900">No Students in this Batch</h4>
              <p className="text-xs text-slate-500 mt-1">Select another department or semester.</p>
            </div>
          )}

          {/* Student Date-Wise Attendance History Modal */}
          {viewingStudentHistory && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200">
                <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-base font-bold text-slate-900">
                      Attendance History: {viewingStudentHistory.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      USN: {viewingStudentHistory.usn} · {viewingStudentHistory.departmentCode} Sem {viewingStudentHistory.semester} Sec {viewingStudentHistory.section}
                    </p>
                  </div>
                  <button
                    onClick={() => setViewingStudentHistory(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto flex-1 space-y-3">
                  {sessions
                    .filter((s) => 
                      s.departmentCode === viewingStudentHistory.departmentCode &&
                      s.semester === viewingStudentHistory.semester &&
                      s.section.toUpperCase() === viewingStudentHistory.section.toUpperCase()
                    )
                    .map((sess) => {
                      const entry = sess.entries.find(e => e.studentId === viewingStudentHistory.id || e.usn.toUpperCase() === viewingStudentHistory.usn.toUpperCase());
                      const status = entry?.status || 'absent';
                      return (
                        <div key={sess.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">{sess.date}</span>
                              <span className="text-slate-400">· {sess.slotOrHour}</span>
                            </div>
                            <span className="text-slate-600 block">
                              <strong>{sess.subjectCode}</strong>: {sess.subjectName}
                            </span>
                            {entry?.remarks && (
                              <span className="text-slate-400 text-[11px] italic">Remark: {entry.remarks}</span>
                            )}
                          </div>
                          <span className={`px-2.5 py-0.5 rounded font-bold uppercase text-[11px] ${
                            status === 'present'
                              ? 'bg-emerald-100 text-emerald-800'
                              : status === 'absent'
                              ? 'bg-rose-100 text-rose-800'
                              : status === 'late'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {status}
                          </span>
                        </div>
                      );
                    })}
                </div>

                <div className="p-4 border-t border-slate-200 bg-slate-50 text-right">
                  <button
                    type="button"
                    onClick={() => setViewingStudentHistory(null)}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ========================================================= */}
      {/* SUB-TAB 4: MANAGE STUDENTS */}
      {/* ========================================================= */}
      {subTab === 'students' && (
        <div className="space-y-6">
          
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search students by name, USN, roll..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <select
                value={studentFilterDept}
                onChange={(e) => setStudentFilterDept(e.target.value)}
                className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Depts</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>{d.code}</option>
                ))}
              </select>

              <select
                value={studentFilterSem}
                onChange={(e) => setStudentFilterSem(Number(e.target.value))}
                className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value={0}>All Sems</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Sem {s}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setBulkImportModalOpen(true)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Bulk Import CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenStudentModal()}
                className="px-4 py-2 bg-[#0B192C] hover:bg-slate-800 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>Enroll New Student</span>
              </button>
            </div>
          </div>

          {/* Students Roster Table */}
          {filteredStudentsList.length > 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4 font-mono w-32">USN</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Department & Class</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudentsList.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {st.usn}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900 block">{st.name}</span>
                          {st.rollNumber && (
                            <span className="text-[10px] text-slate-400">Roll: {st.rollNumber}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-800">{st.departmentCode}</span>
                          <span className="text-slate-500 text-[11px] block">Sem {st.semester} · Section {st.section}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-slate-600 block">{st.email || '—'}</span>
                          <span className="text-slate-400 text-[11px] font-mono">{st.phone || '—'}</span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            st.isActive && (!st.status || st.status === 'active')
                              ? 'bg-emerald-100 text-emerald-800'
                              : st.status === 'transferred'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-600'
                          }`}>
                            {st.status || (st.isActive ? 'Active' : 'Inactive')}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenStudentModal(st)}
                              className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-slate-100 rounded"
                              title="Edit Student"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudent(st.id, st.name)}
                              className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded"
                              title="Delete Student"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <h4 className="font-serif text-base font-bold text-slate-900">No Students Found</h4>
              <p className="text-xs text-slate-500 mt-1">Try another search or enroll a new student.</p>
            </div>
          )}

          {/* Student Add/Edit Modal */}
          {studentModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="font-serif text-base font-bold text-slate-900">
                    {editingStudentId ? 'Edit Student Details' : 'Enroll New Student'}
                  </h3>
                  <button
                    onClick={() => setStudentModalOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveStudent} className="space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Student Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Syed Mohammed Zaid"
                      value={studentForm.name}
                      onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">VTU USN *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 3KC22CS001"
                        value={studentForm.usn}
                        onChange={(e) => setStudentForm({ ...studentForm, usn: e.target.value.toUpperCase() })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono uppercase"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Class Roll Number</label>
                      <input
                        type="text"
                        placeholder="e.g. 01"
                        value={studentForm.rollNumber}
                        onChange={(e) => setStudentForm({ ...studentForm, rollNumber: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Department</label>
                      <select
                        value={studentForm.departmentCode}
                        onChange={(e) => setStudentForm({ ...studentForm, departmentCode: e.target.value })}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d.code} value={d.code}>{d.code}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Semester</label>
                      <select
                        value={studentForm.semester}
                        onChange={(e) => setStudentForm({ ...studentForm, semester: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>Sem {s}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Section</label>
                      <select
                        value={studentForm.section}
                        onChange={(e) => setStudentForm({ ...studentForm, section: e.target.value })}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {['A', 'B', 'C'].map((sec) => (
                          <option key={sec} value={sec}>Sec {sec}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Email</label>
                      <input
                        type="email"
                        placeholder="student@kctengineering.edu.in"
                        value={studentForm.email}
                        onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Phone</label>
                      <input
                        type="tel"
                        placeholder="e.g. 9845100001"
                        value={studentForm.phone}
                        onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Enrollment Status</label>
                    <select
                      value={studentForm.status}
                      onChange={(e) => setStudentForm({ ...studentForm, status: e.target.value as StudentStatus, isActive: e.target.value === 'active' })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="active">Active Enrolled (Included in class register)</option>
                      <option value="transferred">Transferred (Preserves historical records)</option>
                      <option value="inactive">Inactive / Withdrawn (Excluded from new registers)</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setStudentModalOpen(false)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#0B192C] hover:bg-slate-800 text-white font-bold rounded-lg shadow-xs"
                    >
                      {editingStudentId ? 'Update Student' : 'Enroll Student'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ========================================================= */}
      {/* SUB-TAB 5: MANAGE SUBJECTS */}
      {/* ========================================================= */}
      {subTab === 'subjects' && (
        <div className="space-y-6">
          
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search subjects by code or title..."
                  value={subjectSearch}
                  onChange={(e) => setSubjectSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <select
                value={subjectFilterDept}
                onChange={(e) => setSubjectFilterDept(e.target.value)}
                className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Depts</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>{d.code}</option>
                ))}
              </select>

              <select
                value={subjectFilterSem}
                onChange={(e) => setSubjectFilterSem(Number(e.target.value))}
                className="px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value={0}>All Sems</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Sem {s}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => handleOpenSubjectModal()}
              className="px-4 py-2 bg-[#0B192C] hover:bg-slate-800 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 shrink-0 shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>Add New Subject</span>
            </button>
          </div>

          {/* Subjects Table */}
          {filteredSubjectsList.length > 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4 font-mono w-28">Code</th>
                      <th className="py-3 px-4">Subject Title</th>
                      <th className="py-3 px-4">Department & Sem</th>
                      <th className="py-3 px-4 text-center">Type</th>
                      <th className="py-3 px-4 text-center">Credits</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSubjectsList.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {sub.code}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900 block">{sub.name}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-800">{sub.departmentCode}</span>
                          <span className="text-slate-500 text-[11px] block">Semester {sub.semester}</span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                            {sub.type || 'Theory'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold">
                          {sub.credits || 3}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenSubjectModal(sub)}
                              className="p-1.5 text-slate-600 hover:text-amber-700 hover:bg-slate-100 rounded"
                              title="Edit Subject"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSubject(sub.id, sub.code)}
                              className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded"
                              title="Delete Subject"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <h4 className="font-serif text-base font-bold text-slate-900">No Subjects Found</h4>
              <p className="text-xs text-slate-500 mt-1">Add a new subject to allocate for class lectures.</p>
            </div>
          )}

          {/* Subject Add/Edit Modal */}
          {subjectModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <h3 className="font-serif text-base font-bold text-slate-900">
                    {editingSubjectId ? 'Edit Subject' : 'Add New Subject'}
                  </h3>
                  <button
                    onClick={() => setSubjectModalOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveSubject} className="space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Subject Code * (VTU Format)</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 21CS51"
                      value={subjectForm.code}
                      onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono uppercase"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Subject Title / Course Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Management & Entrepreneurship for IT Industry"
                      value={subjectForm.name}
                      onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Department</label>
                      <select
                        value={subjectForm.departmentCode}
                        onChange={(e) => setSubjectForm({ ...subjectForm, departmentCode: e.target.value })}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d.code} value={d.code}>{d.code}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Semester</label>
                      <select
                        value={subjectForm.semester}
                        onChange={(e) => setSubjectForm({ ...subjectForm, semester: Number(e.target.value) })}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>Semester {s}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Course Type</label>
                      <select
                        value={subjectForm.type}
                        onChange={(e) => setSubjectForm({ ...subjectForm, type: e.target.value as any })}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        <option value="Theory">Theory</option>
                        <option value="Practical">Practical / Lab</option>
                        <option value="Elective">Professional Elective</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Credits</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={subjectForm.credits}
                        onChange={(e) => setSubjectForm({ ...subjectForm, credits: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setSubjectModalOpen(false)}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#0B192C] hover:bg-slate-800 text-white font-bold rounded-lg shadow-xs"
                    >
                      {editingSubjectId ? 'Update Subject' : 'Save Subject'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ========================================================= */}
      {/* SUB-TAB: CLASS TIMETABLE & PERIOD CUSTOMIZATION */}
      {/* ========================================================= */}
      {subTab === 'timings' && (
        <div className="space-y-6">
          
          {/* Header Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-900">
                  <Clock className="w-5 h-5" />
                </span>
                <h3 className="font-serif text-base font-bold text-slate-900">
                  Class Timetable & Period Management
                </h3>
              </div>
              <p className="text-xs text-slate-500 max-w-2xl">
                Configure official lecture slots, practical laboratory blocks, and tutorial hours. Changes apply to the attendance register roll call, semester filters, and analytics across K.C.T. Engineering College.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePromptResetTimeSlots}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
                title="Reset to default VTU 7-hour timetable"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Reset to Standard VTU</span>
              </button>
            </div>
          </div>

          {/* Quick Presets Bar */}
          <div className="bg-gradient-to-r from-blue-950 via-[#0B192C] to-slate-900 text-white p-4 rounded-2xl shadow-xs space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Quick Presets · 1-Click Addition</span>
            </div>
            <p className="text-[11px] text-slate-300">
              Quickly add standard college periods, zero hours, and multi-hour laboratory blocks:
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                'Zero Hour (08:00 - 09:00 AM)',
                'Hour 8 (05:00 - 06:00 PM)',
                'Morning Lab Block (09:00 - 12:00 PM)',
                'Afternoon Lab Block (02:00 - 05:00 PM)',
                'Tutorial / Remedial Slot (04:00 - 05:00 PM)',
                'Saturday Slot 1 (09:00 - 10:30 AM)',
                'Saturday Slot 2 (10:45 - 12:15 PM)'
              ].map((preset) => {
                const isAlreadyAdded = timeSlots.includes(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={isAlreadyAdded}
                    onClick={() => handleQuickAddPresetSlot(preset)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                      isAlreadyAdded
                        ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                        : 'bg-white/10 hover:bg-white/20 text-white border border-white/20 hover:border-amber-400/50'
                    }`}
                  >
                    <Plus className="w-3 h-3 text-amber-400" />
                    <span>{preset}</span>
                    {isAlreadyAdded && <span className="text-[10px] text-emerald-400 font-mono">Added</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add New Custom Class Timing Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-900" />
              <span>Add Custom Class Time Slot</span>
            </h4>

            <form onSubmit={handleAddCustomTimeSlot} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Period Label */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Period / Slot Label
                  </label>
                  <input
                    type="text"
                    value={customHourLabel}
                    onChange={(e) => setCustomHourLabel(e.target.value)}
                    placeholder="e.g. Hour 8, Zero Hour, Lab Session A"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {['Hour 8', 'Zero Hour', 'Morning Lab', 'Afternoon Lab', 'Remedial'].map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setCustomHourLabel(lbl)}
                        className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[10px]"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Start Time */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    value={customStartTime}
                    onChange={(e) => setCustomStartTime(e.target.value)}
                    placeholder="e.g. 05:00 PM, 08:30 AM"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium font-mono focus:ring-1 focus:ring-blue-900 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {['08:00 AM', '09:00 AM', '11:15 AM', '02:00 PM', '04:00 PM', '05:00 PM'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setCustomStartTime(t)}
                        className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[10px] font-mono"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* End Time */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    value={customEndTime}
                    onChange={(e) => setCustomEndTime(e.target.value)}
                    placeholder="e.g. 06:00 PM, 09:30 AM"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium font-mono focus:ring-1 focus:ring-blue-900 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {['09:00 AM', '10:00 AM', '12:15 PM', '03:00 PM', '05:00 PM', '06:00 PM'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setCustomEndTime(t)}
                        className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[10px] font-mono"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Freeform text override */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Or enter direct custom format string (Optional):
                </label>
                <input
                  type="text"
                  value={customSlotRaw}
                  onChange={(e) => setCustomSlotRaw(e.target.value)}
                  placeholder="e.g. Special Extra Lecture (06:00 - 07:00 PM)"
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                />
              </div>

              {/* Live Preview & Add Button */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold text-[11px]">Preview:</span>
                  <span className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-900 font-mono font-bold text-xs">
                    {customSlotRaw.trim() 
                      ? customSlotRaw.trim()
                      : `${customHourLabel.trim() || 'Period'} (${customStartTime || '00:00 AM'} - ${customEndTime || '00:00 PM'})`}
                  </span>
                </div>

                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0B192C] hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Add Class Time to Timetable</span>
                </button>
              </div>
            </form>
          </div>

          {/* Configured Class Timetable Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-900" />
                <span className="text-xs font-bold text-slate-800">
                  Configured College Timetable Schedule ({timeSlots.length} Periods)
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                Active in Mark Attendance & Overview filters
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4 w-16 text-center">#</th>
                    <th className="py-3 px-4">Period / Slot Format</th>
                    <th className="py-3 px-4">Recorded Sessions</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-center">Reorder</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {timeSlots.map((slot, index) => {
                    const usageCount = sessions.filter((s) => s.slotOrHour === slot).length;
                    const isEditing = editingTimeSlot === slot;

                    return (
                      <tr key={slot} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 text-center font-mono font-bold text-slate-500">
                          {index + 1}
                        </td>

                        <td className="py-3 px-4">
                          {isEditing ? (
                            <div className="flex items-center gap-2 max-w-md">
                              <input
                                type="text"
                                value={editingSlotValue}
                                onChange={(e) => setEditingSlotValue(e.target.value)}
                                className="px-2.5 py-1.5 bg-white border border-blue-400 rounded-lg text-xs font-mono font-bold text-slate-900 w-full focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveEditedTimeSlot(slot)}
                                className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold shrink-0"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTimeSlot(null)}
                                className="px-2 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-[11px] shrink-0"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <span className="font-mono font-bold text-slate-900 text-xs block">
                                {slot}
                              </span>
                              {markSlot === slot && (
                                <span className="inline-block text-[10px] text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                  Currently Selected for Marking
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <span className="font-mono text-xs font-semibold text-slate-700">
                            {usageCount} {usageCount === 1 ? 'lecture' : 'lectures'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Active</span>
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => handleMoveTimeSlot(index, 'up')}
                              className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200 disabled:opacity-30 rounded"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === timeSlots.length - 1}
                              onClick={() => handleMoveTimeSlot(index, 'down')}
                              className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200 disabled:opacity-30 rounded"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEditTimeSlot(slot)}
                              className="p-1.5 text-slate-600 hover:text-blue-900 hover:bg-blue-50 rounded"
                              title="Edit Class Time"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTimeSlot(slot)}
                              className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded"
                              title="Delete Class Time Slot"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================= */}
      {/* SUB-TAB 6: BACKUP & RESTORE */}
      {/* ========================================================= */}
      {subTab === 'backup' && (
        <div className="space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Download JSON Backup Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 text-blue-900">
                  <Download className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-slate-900">
                    Download Full JSON Backup
                  </h3>
                  <p className="text-xs text-slate-500">
                    Save all students, allocated subjects, and lecture attendance sessions into a validated JSON file.
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl text-xs space-y-1 text-slate-600 font-mono">
                <div>Students in database: <strong>{students.length}</strong></div>
                <div>Subjects allocated: <strong>{subjects.length}</strong></div>
                <div>Recorded sessions: <strong>{sessions.length}</strong></div>
              </div>

              <button
                type="button"
                onClick={handleDownloadBackup}
                className="w-full py-2.5 px-4 bg-[#0B192C] hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs"
              >
                <Download className="w-4 h-4 text-amber-400" />
                <span>Download JSON Backup File</span>
              </button>
            </div>

            {/* Import & Restore JSON Backup Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-50 text-amber-900">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-slate-900">
                    Restore from JSON Backup
                  </h3>
                  <p className="text-xs text-slate-500">
                    Upload a previously exported backup file. Pre-operation safety snapshot is saved automatically.
                  </p>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="hidden"
                id="attendanceBackupInput"
              />

              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-950">
                <p className="leading-relaxed text-[11px]">
                  <strong>Validation Enforced:</strong> The import strictly verifies every student USN, subject code, and session date structure. Malformed files are rejected with error descriptions.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-2.5 px-4 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs"
                >
                  <Upload className="w-4 h-4" />
                  <span>Choose Backup File to Restore</span>
                </button>

                {hasSafetyBackup && (
                  <button
                    type="button"
                    onClick={handleRestoreSafetyBackup}
                    className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                    title="Undo last restore"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Undo to Safety Snapshot</span>
                  </button>
                )}
              </div>
            </div>

          </div>

          {/* Reset Defaults Warning Box */}
          <div className="bg-white p-6 rounded-2xl border border-rose-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2 text-rose-800 font-serif font-bold text-sm">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>Danger Zone: Reset Attendance Records</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
              Resetting will clear custom students and sessions from this browser's LocalStorage and reload verified sample records for K.C.T. Engineering College. A safety recovery snapshot is saved before reset.
            </p>
            <button
              type="button"
              onClick={handleResetAttendanceDefaults}
              className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Attendance to Default Verified Samples</span>
            </button>
          </div>

        </div>
      )}

      {/* ========================================================= */}
      {/* CLASS TIME CUSTOMIZATION MODAL (FROM MARK ATTENDANCE) */}
      {/* ========================================================= */}
      {timeSlotModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-900">
                  <Clock className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-serif text-base font-bold text-slate-900">
                    Customize Class Lecture Timings
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Add new periods or edit existing hours in your timetable
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTimeSlotModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Add Presets */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Quick Add Standard Periods</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Zero Hour (08:00 - 09:00 AM)',
                  'Hour 8 (05:00 - 06:00 PM)',
                  'Morning Lab Block (09:00 - 12:00 PM)',
                  'Afternoon Lab Block (02:00 - 05:00 PM)',
                  'Tutorial Slot (04:00 - 05:00 PM)'
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={timeSlots.includes(preset)}
                    onClick={() => handleQuickAddPresetSlot(preset)}
                    className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-950 border border-slate-200 disabled:opacity-40 rounded-lg text-[11px] font-medium transition-colors"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Time Form */}
            <form onSubmit={handleAddCustomTimeSlot} className="space-y-3">
              <span className="text-xs font-bold text-slate-800 block">Create Custom Period</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Period Label</label>
                  <input
                    type="text"
                    value={customHourLabel}
                    onChange={(e) => setCustomHourLabel(e.target.value)}
                    placeholder="e.g. Hour 8"
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Start Time</label>
                  <input
                    type="text"
                    value={customStartTime}
                    onChange={(e) => setCustomStartTime(e.target.value)}
                    placeholder="e.g. 05:00 PM"
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">End Time</label>
                  <input
                    type="text"
                    value={customEndTime}
                    onChange={(e) => setCustomEndTime(e.target.value)}
                    placeholder="e.g. 06:00 PM"
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-slate-500 mb-0.5">Or direct name:</label>
                <input
                  type="text"
                  value={customSlotRaw}
                  onChange={(e) => setCustomSlotRaw(e.target.value)}
                  placeholder="e.g. Hour 8 (05:00 - 06:00 PM)"
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="text-[11px] text-slate-500">
                  Preview: <strong className="text-slate-800 font-mono">{customSlotRaw.trim() || `${customHourLabel} (${customStartTime} - ${customEndTime})`}</strong>
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-[#0B192C] text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors"
                >
                  Add to Timetable
                </button>
              </div>
            </form>

            {/* Current Active Timetable List */}
            <div className="border-t border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Current Timetable Slots ({timeSlots.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTimeSlotModalOpen(false);
                    setSubTab('timings');
                  }}
                  className="text-[11px] text-blue-900 font-semibold hover:underline"
                >
                  Open Full Timetable Manager →
                </button>
              </div>

              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-slate-50/50">
                {timeSlots.map((slot, index) => (
                  <div key={slot} className="p-2.5 flex items-center justify-between gap-2 hover:bg-white text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <span className="font-mono font-medium text-slate-900 text-xs">
                        {slot}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setMarkSlot(slot);
                          setTimeSlotModalOpen(false);
                          triggerSuccess(`Selected "${slot}" for roll call.`);
                        }}
                        className="px-2 py-1 bg-blue-50 text-blue-900 hover:bg-blue-100 rounded text-[11px] font-semibold"
                        title="Select this time slot"
                      >
                        Select
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTimeSlot(slot)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        title="Delete slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={handlePromptResetTimeSlots}
                className="text-slate-500 hover:text-slate-800 flex items-center gap-1 text-[11px]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset to Standard VTU</span>
              </button>

              <button
                type="button"
                onClick={() => setTimeSlotModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DELETE & DESTRUCTIVE ACTION CONFIRMATION MODAL */}
      {/* ========================================================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl border border-red-200">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto ${
              deleteTarget.type === 'resetDefaults' || deleteTarget.type === 'restoreSafety'
                ? 'bg-amber-100 text-amber-700'
                : 'bg-rose-100 text-rose-600'
            }`}>
              {deleteTarget.type === 'resetDefaults' || deleteTarget.type === 'restoreSafety' ? (
                <RotateCcw className="w-6 h-6" />
              ) : (
                <Trash2 className="w-6 h-6" />
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="font-serif text-lg font-bold text-slate-900">
                {deleteTarget.type === 'student' && 'Delete Student Record'}
                {deleteTarget.type === 'subject' && 'Delete Course / Subject'}
                {deleteTarget.type === 'session' && 'Delete Attendance Register'}
                {deleteTarget.type === 'timeSlot' && 'Remove Class Time Slot'}
                {deleteTarget.type === 'resetDefaults' && 'Reset Attendance Records'}
                {deleteTarget.type === 'restoreSafety' && 'Undo & Restore Snapshot'}
              </h3>
              
              <p className="text-sm font-semibold text-slate-800">
                "{deleteTarget.title}"
              </p>

              {deleteTarget.subtitle && (
                <p className="text-xs text-slate-500 font-mono">
                  {deleteTarget.subtitle}
                </p>
              )}

              {deleteTarget.warning && (
                <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-left text-xs text-amber-900 leading-relaxed">
                  <span className="font-semibold block mb-0.5">Warning / Note:</span>
                  {deleteTarget.warning}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 px-4 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                className={`flex-1 py-2.5 px-4 text-white rounded-xl text-xs font-bold transition-colors shadow-xs ${
                  deleteTarget.type === 'resetDefaults' || deleteTarget.type === 'restoreSafety'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {deleteTarget.type === 'resetDefaults' 
                  ? 'Yes, Reset' 
                  : deleteTarget.type === 'restoreSafety'
                  ? 'Yes, Restore'
                  : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BulkStudentImportModal
        isOpen={bulkImportModalOpen}
        onClose={() => setBulkImportModalOpen(false)}
        existingStudents={students}
        defaultDepartmentCode={studentFilterDept !== 'ALL' ? studentFilterDept : 'CSE'}
        defaultSemester={studentFilterSem > 0 ? studentFilterSem : 5}
        defaultSection="A"
        onImportStudents={(newStudents) => {
          updateStudents([...newStudents, ...students]);
          triggerSuccess(`Imported ${newStudents.length} student${newStudents.length === 1 ? '' : 's'} into the KCT roster.`);
        }}
      />

    </div>
  );
};
