import React, { useState, useEffect, useMemo } from 'react';
import type { 
  Student, 
  Subject, 
  AttendanceSession, 
  StudentAttendanceEntry, 
  AttendanceStatus 
} from '../../types/index.ts';
import { 
  filterStudents, 
  checkDuplicateSession,
  generateSessionRegisterCsv 
} from '../../utils/attendance.ts';
import { AttendanceSyncService } from '../../services/attendanceSyncService.ts';
import { AttendanceSyncBar, SyncStatusBadge } from './AttendanceSyncBar.tsx';
import {
  detectCurrentTimeSlot,
  loadTeacherAttendancePrefs,
  saveTeacherAttendancePrefs
} from '../../utils/teacherPreferences.ts';
import {
  ClipboardCheck,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Calendar,
  AlertCircle,
  AlertTriangle,
  Download,
  Filter,
  Check,
  X,
  Users,
  Edit3,
  Info
} from 'lucide-react';

interface ManualAttendanceViewProps {
  students: Student[];
  subjects: Subject[];
  sessions: AttendanceSession[];
  timeSlots: string[];
  currentUserEmail?: string | null;
  onSessionsChange: (updatedSessions: AttendanceSession[]) => void;
  triggerSuccess: (msg: string) => void;
  triggerError: (msg: string) => void;
}

const DEPARTMENTS = [
  { code: 'CSE', name: 'Computer Science & Engineering' },
  { code: 'ECE', name: 'Electronics & Communication Engineering' },
  { code: 'ME', name: 'Mechanical Engineering' },
  { code: 'CE', name: 'Civil Engineering' },
  { code: 'ASH', name: 'Allied Science & Humanities' }
];

export const ManualAttendanceView: React.FC<ManualAttendanceViewProps> = ({
  students,
  subjects,
  sessions,
  timeSlots,
  currentUserEmail,
  onSessionsChange,
  triggerSuccess,
  triggerError
}) => {
  // Class configuration selectors (hydrated from remembered defaults + current hour)
  const initialPrefs = useMemo(() => loadTeacherAttendancePrefs(), []);
  const [dept, setDept] = useState<string>(() => initialPrefs?.departmentCode || 'CSE');
  const [semester, setSemester] = useState<number>(() => initialPrefs?.semester || 5);
  const [section, setSection] = useState<string>(() => initialPrefs?.section || 'A');
  const [subjectId, setSubjectId] = useState<string>(() => initialPrefs?.subjectId || '');
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [slot, setSlot] = useState<string>(() => detectCurrentTimeSlot(timeSlots));
  const [notes, setNotes] = useState<string>('');
  const [savingQuick, setSavingQuick] = useState<boolean>(false);

  // Student search within class roster
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Student roll call map: studentId -> { status, remarks }
  const [attendanceEntries, setAttendanceEntries] = useState<Record<string, { status: AttendanceStatus | ''; remarks: string }>>({});
  const [existingSession, setExistingSession] = useState<AttendanceSession | null>(null);

  // Confirmation & Explanation modal state
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState<string>('');

  // Available subjects matching selected Department & Semester
  const availableSubjects = useMemo(() => {
    return subjects.filter((s) => s.departmentCode === dept && s.semester === semester);
  }, [subjects, dept, semester]);

  // Keep subjectId valid when Dept or Semester changes
  useEffect(() => {
    if (availableSubjects.length > 0) {
      if (!availableSubjects.some((s) => s.id === subjectId)) {
        setSubjectId(availableSubjects[0].id);
      }
    } else {
      setSubjectId('');
    }
  }, [availableSubjects, subjectId]);

  // Enrolled students in selected class
  const classStudents = useMemo(() => {
    return filterStudents(students, {
      departmentCode: dept,
      semester,
      section,
      activeOnly: true
    }).sort((a, b) => a.usn.localeCompare(b.usn));
  }, [students, dept, semester, section]);

  // Filtered students according to search query
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return classStudents;
    const q = searchQuery.toLowerCase().trim();
    return classStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.usn.toLowerCase().includes(q) ||
        (s.rollNumber && s.rollNumber.toLowerCase().includes(q))
    );
  }, [classStudents, searchQuery]);

  // Load existing session data or initialize fresh entry map
  useEffect(() => {
    if (!subjectId) return;

    const existing = checkDuplicateSession(sessions, {
      departmentCode: dept,
      semester,
      section,
      subjectId,
      date,
      slotOrHour: slot
    });

    if (existing) {
      setExistingSession(existing);
      setNotes(existing.notes || '');
      setCorrectionReason(existing.correctionReason || '');
      const map: Record<string, { status: AttendanceStatus | ''; remarks: string }> = {};
      existing.entries.forEach((entry) => {
        map[entry.studentId] = {
          status: entry.status,
          remarks: entry.remarks || ''
        };
      });
      classStudents.forEach((st) => {
        if (!map[st.id]) {
          map[st.id] = { status: '', remarks: '' };
        }
      });
      setAttendanceEntries(map);
    } else {
      setExistingSession(null);
      setNotes('');
      setCorrectionReason('');
      const map: Record<string, { status: AttendanceStatus | ''; remarks: string }> = {};
      classStudents.forEach((st) => {
        map[st.id] = { status: '', remarks: '' };
      });
      setAttendanceEntries(map);
    }
  }, [dept, semester, section, subjectId, date, slot, sessions, classStudents]);

  // Bulk actions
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

  const handleMarkRemaining = (status: AttendanceStatus) => {
    setAttendanceEntries((prev) => {
      const updated = { ...prev };
      classStudents.forEach((st) => {
        if (!updated[st.id]?.status) {
          updated[st.id] = {
            status,
            remarks: updated[st.id]?.remarks || ''
          };
        }
      });
      return updated;
    });
  };

  const handleClearAll = () => {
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

  // 1-Tap row toggle for rapid classroom roll call (Unmarked -> Present -> Absent -> Present)
  const handleQuickRowToggle = (studentId: string) => {
    setAttendanceEntries((prev) => {
      const current = prev[studentId]?.status || '';
      const next: AttendanceStatus = current === 'present' ? 'absent' : 'present';
      return {
        ...prev,
        [studentId]: {
          status: next,
          remarks: prev[studentId]?.remarks || ''
        }
      };
    });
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

  // Pre-save check (brand-new registers save in 1 tap; existing registers open audit modal)
  const handleInitiateSave = () => {
    if (!subjectId) {
      triggerError('Please select an active subject for roll call.');
      return;
    }
    if (classStudents.length === 0) {
      triggerError('No registered students found in this class.');
      return;
    }

    const unmarked = classStudents.filter((st) => !attendanceEntries[st.id]?.status);
    if (unmarked.length > 0) {
      triggerError(`${unmarked.length} student${unmarked.length > 1 ? 's are' : ' is'} not yet marked. Use "Mark All Present" or "Mark Remaining Absent".`);
      return;
    }

    if (existingSession) {
      setConfirmModalOpen(true);
    } else {
      void handleConfirmSave();
    }
  };

  // Save or overwrite confirmed (Offline-first: durable local + IndexedDB, auto-syncs to Firebase)
  const handleConfirmSave = async () => {
    const currentSubject = subjects.find((s) => s.id === subjectId);
    if (!currentSubject) {
      triggerError('Invalid subject.');
      setConfirmModalOpen(false);
      return;
    }

    setSavingQuick(true);
    try {
      saveTeacherAttendancePrefs({
        departmentCode: dept,
        semester,
        section,
        subjectId: currentSubject.id
      });

    const entriesList: StudentAttendanceEntry[] = classStudents.map((st) => {
      const e = attendanceEntries[st.id] || { status: 'absent' as AttendanceStatus, remarks: '' };
      return {
        studentId: st.id,
        usn: st.usn,
        studentName: st.name,
        status: (e.status || 'absent') as AttendanceStatus,
        method: 'manual',
        remarks: e.remarks || '',
        correctedBy: existingSession ? (currentUserEmail || 'Teacher') : undefined,
        correctionReason: existingSession ? correctionReason.trim() : undefined,
        correctedAt: existingSession ? new Date().toISOString() : undefined
      };
    });

    const presentCount = entriesList.filter((e) => e.status === 'present').length;
    const absentCount = entriesList.filter((e) => e.status === 'absent').length;
    const lateCount = entriesList.filter((e) => e.status === 'late').length;
    const excusedCount = entriesList.filter((e) => e.status === 'excused').length;
    const timestamp = new Date().toISOString();

    const saveResult = await AttendanceSyncService.saveSessionOfflineFirst({
      id: existingSession?.id,
      dedupeKey: existingSession?.dedupeKey,
      departmentCode: dept,
      semester,
      section,
      subjectId: currentSubject.id,
      subjectCode: currentSubject.code,
      subjectName: currentSubject.name,
      date,
      slotOrHour: slot,
      entries: entriesList,
      totalStudents: entriesList.length,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      notes,
      recordedBy: existingSession?.recordedBy || currentUserEmail || 'College Faculty',
      lastModifiedBy: existingSession ? (currentUserEmail || 'Faculty Teacher') : undefined,
      lastModifiedAt: existingSession ? timestamp : undefined,
      correctionReason: existingSession ? (correctionReason.trim() || 'Manual roll call updated') : undefined,
      createdAt: existingSession?.createdAt || timestamp,
      updatedAt: timestamp,
      method: existingSession?.method || 'manual',
      smartSessionId: existingSession?.smartSessionId,
      classroomName: existingSession?.classroomName
    });

    onSessionsChange(saveResult.sessions);
    setConfirmModalOpen(false);

    const actionWord = existingSession ? 'updated' : 'saved';
    if (saveResult.syncOutcome === 'synced') {
      triggerSuccess(
        `Attendance for ${currentSubject.code} (${date}) ${actionWord} and synced to Firebase.`
      );
    } else if (saveResult.syncOutcome === 'pending') {
      triggerSuccess(
        `Attendance for ${currentSubject.code} (${date}) ${actionWord} locally (Pending). It will sync automatically when internet returns.`
      );
    } else {
      triggerError(
        `Saved locally on this device, but Firebase sync failed: ${saveResult.errorMessage || 'Use Retry when ready.'}`
      );
    }
    } finally {
      setSavingQuick(false);
    }
  };

  // Export current session to CSV
  const handleExportCsv = () => {
    if (!existingSession) return;
    const csv = generateSessionRegisterCsv(existingSession, 'K.C.T. Engineering College, Kalaburagi');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KCT_Register_${existingSession.departmentCode}_Sem${existingSession.semester}_${existingSession.subjectCode}_${existingSession.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerSuccess('Register CSV downloaded.');
  };

  // Quick stats
  const markedPresentCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'present').length;
  const markedAbsentCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'absent').length;
  const markedLateCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'late').length;
  const markedExcusedCount = classStudents.filter((st) => attendanceEntries[st.id]?.status === 'excused').length;
  const unmarkedCount = classStudents.filter((st) => !attendanceEntries[st.id]?.status).length;

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0B192C] to-slate-900 text-white p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-sm space-y-2">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
              <ClipboardCheck className="w-5 h-5 text-amber-400" />
            </span>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-white tracking-wide">
              Manual Attendance Roll Call Register
            </h2>
          </div>
          {existingSession && (
            <span className="px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-lg text-xs font-semibold flex items-center gap-1.5 font-mono">
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editing Saved Register</span>
            </span>
          )}
        </div>
        <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
          Select class parameters to conduct manual roll call or correct historical attendance records—even without internet. Records persist locally across refreshes and sync automatically to Firebase once online.
        </p>
      </div>

      {/* Offline Persistence & Firebase Auto-Sync Bar */}
      <AttendanceSyncBar
        modeLabel="offline_manual"
        onSyncComplete={(synced, failed) => {
          onSessionsChange(AttendanceSyncService.getSnapshot().sessions);
          if (synced > 0 && failed === 0) {
            triggerSuccess(`Synced ${synced} pending attendance ${synced === 1 ? 'register' : 'registers'} to Firebase.`);
          } else if (failed > 0) {
            triggerError(`${failed} attendance ${failed === 1 ? 'register' : 'registers'} failed to sync. Check status and retry.`);
          }
        }}
      />

      {/* Class Lecture Session Configuration Form */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-900" />
            <span>Class Lecture Session Configuration</span>
          </h3>
          <span className="text-[11px] text-slate-500">
            {classStudents.length} Students Enrolled
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department</label>
            <select
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
            >
              {DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>{d.code} - {d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Section</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
            >
              {['A', 'B', 'C'].map((sec) => (
                <option key={sec} value={sec}>Section {sec}</option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Course / Subject</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
            >
              {availableSubjects.length > 0 ? (
                availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
                ))
              ) : (
                <option value="">No subjects found for {dept} Sem {semester}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lecture Period / Hour</label>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg font-medium"
            >
              {timeSlots.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lecture Topic / Notes (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Unit 4: Embedded Timers & Interrupts"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Audit Meta Banner if Existing Session Loaded */}
      {existingSession && (
        <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-2xl text-xs text-amber-950 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 pb-2">
            <span className="font-bold flex items-center gap-1.5 text-amber-900">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>Existing Register Loaded for Editing & Audit</span>
            </span>
            <div className="flex items-center gap-2">
              <SyncStatusBadge
                status={existingSession.syncStatus}
                syncError={existingSession.syncError}
              />
              {existingSession.syncStatus === 'failed' && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await AttendanceSyncService.retryItem(existingSession.id);
                    onSessionsChange(AttendanceSyncService.getSnapshot().sessions);
                    if (res.status === 'synced') {
                      triggerSuccess('Attendance register synced to Firebase.');
                    } else if (res.error) {
                      triggerError(res.error);
                    }
                  }}
                  className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold text-[11px]"
                >
                  Retry Sync
                </button>
              )}
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded font-semibold text-[11px] flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-amber-800">Original Recorder:</span>{' '}
              <strong>{existingSession.recordedBy}</strong>{' '}
              <span className="text-slate-500 font-mono">
                ({existingSession.createdAt ? new Date(existingSession.createdAt).toLocaleDateString() : existingSession.date})
              </span>
            </div>
            <div>
              <span className="text-amber-800">Last Modified:</span>{' '}
              <strong>{existingSession.lastModifiedBy || existingSession.recordedBy}</strong>{' '}
              <span className="text-slate-500 font-mono">
                ({new Date(existingSession.lastModifiedAt || existingSession.updatedAt).toLocaleString()})
              </span>
            </div>
          </div>

          {existingSession.correctionReason && (
            <div className="text-[11px] pt-1">
              <span className="text-amber-800 font-semibold">Previous Correction Reason:</span>{' '}
              <span className="italic">{existingSession.correctionReason}</span>
            </div>
          )}
        </div>
      )}

      {/* Student Register Marking Table */}
      {classStudents.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {/* Header Controls: Live counters, Quick fill, and Search filter */}
          <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-50/50">
            <div className="space-y-0.5">
              <h3 className="font-serif text-sm font-bold text-slate-900">
                Roll Call · {dept} Sem {semester} Sec {section}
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
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student or USN..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-900"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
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
                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition-colors text-[11px] shadow-2xs"
              >
                Mark All Present
              </button>
              {unmarkedCount > 0 && unmarkedCount < classStudents.length && (
                <button
                  type="button"
                  onClick={() => handleMarkRemaining('absent')}
                  className="px-2.5 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold rounded-lg transition-colors text-[11px]"
                >
                  Mark Remaining Absent ({unmarkedCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => handleMarkAll('absent')}
                className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-semibold rounded-lg transition-colors text-[11px]"
              >
                All Absent
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium rounded-lg transition-colors text-[11px]"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Fast-Roll-Call Tip / Pending Bar */}
          {!existingSession && (
            <div className="px-4 py-2.5 bg-amber-50/80 border-b border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  <strong>Fast Tip:</strong> Click <strong>Mark All Present</strong>, then tap any absent student&apos;s name to toggle <strong>Present ↔ Absent</strong> in one tap.
                </span>
              </span>
              {unmarkedCount > 0 && (
                <span className="text-[11px] font-semibold text-amber-900 font-mono">
                  {unmarkedCount} unmarked
                </span>
              )}
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="py-3 px-4 w-12 text-center">Sl</th>
                  <th className="py-3 px-4 font-mono w-36">USN</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4 text-center w-64">Attendance Status (P / A / L / E)</th>
                  <th className="py-3 px-4">Remarks / Explanation Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((st, idx) => {
                  const entry = attendanceEntries[st.id] || { status: '', remarks: '' };
                  const isP = entry.status === 'present';
                  const isA = entry.status === 'absent';
                  const isL = entry.status === 'late';
                  const isE = entry.status === 'excused';

                  return (
                    <tr
                      key={st.id}
                      className={`transition-colors ${
                        isA ? 'bg-rose-50/40 hover:bg-rose-50/70' : isP ? 'bg-emerald-50/20 hover:bg-emerald-50/50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                        {idx + 1}
                      </td>
                      <td
                        onClick={() => handleQuickRowToggle(st.id)}
                        title="Tap to toggle Present / Absent"
                        className="py-3 px-4 font-mono font-bold text-slate-900 cursor-pointer select-none"
                      >
                        {st.usn}
                      </td>
                      <td
                        onClick={() => handleQuickRowToggle(st.id)}
                        title="Tap to toggle Present / Absent"
                        className="py-3 px-4 cursor-pointer select-none"
                      >
                        <span className="font-semibold text-slate-900 block">{st.name}</span>
                        {st.rollNumber && (
                          <span className="text-[10px] text-slate-400">Roll: {st.rollNumber}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-100 gap-0.5">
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
                          placeholder="e.g. Medical leave / lab verification"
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

          {/* Sticky Bottom Save Bar for Fast Mobile & Desktop Roll Call */}
          <div className="sticky bottom-0 z-20 p-4 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
              <span className="text-slate-600 font-sans">
                {dept} Sem {semester} Sec {section}:
              </span>
              <span className="font-bold text-emerald-700">{markedPresentCount} P</span>
              <span className="text-slate-300">·</span>
              <span className="font-bold text-rose-700">{markedAbsentCount} A</span>
              {unmarkedCount > 0 && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="font-bold text-amber-700">{unmarkedCount} Unmarked</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {!existingSession && unmarkedCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleMarkAll('present')}
                  className="px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold rounded-xl transition-colors whitespace-nowrap"
                >
                  All Present
                </button>
              )}
              <button
                type="button"
                disabled={savingQuick}
                onClick={handleInitiateSave}
                className="flex-1 sm:flex-none px-6 py-2.5 bg-[#0B192C] hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 shrink-0"
              >
                <ClipboardCheck className="w-4 h-4 text-amber-400" />
                <span>
                  {savingQuick
                    ? 'Saving...'
                    : existingSession
                    ? 'Review & Overwrite Session'
                    : 'Save Attendance Now (1 Tap)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 space-y-4">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-serif text-base font-bold text-slate-900">No Students Found</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              There are currently no active students enrolled for {dept} Semester {semester} Section {section}.
            </p>
          </div>
        </div>
      )}

      {/* Confirmation & Explanation Modal */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                existingSession ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-900'
              }`}>
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-serif text-base font-bold text-slate-900">
                  {existingSession ? 'Confirm Register Correction' : 'Confirm Attendance Save'}
                </h3>
                <p className="text-xs text-slate-500">
                  Verify session counts before writing to official institutional registers.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Class:</span>
                <strong className="text-slate-900">{dept} Sem {semester} Sec {section}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Subject:</span>
                <strong className="text-slate-900 truncate max-w-[200px]">
                  {subjects.find((s) => s.id === subjectId)?.code} - {subjects.find((s) => s.id === subjectId)?.name}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date & Hour:</span>
                <strong className="text-slate-900">{date} ({slot.split(' ')[0]})</strong>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-mono">
                <span className="text-emerald-800 font-bold">{markedPresentCount} Present</span>
                <span className="text-rose-700 font-bold">{markedAbsentCount} Absent</span>
                <span className="text-amber-800 font-bold">{markedLateCount} Late</span>
                <span className="text-indigo-700 font-bold">{markedExcusedCount} Excused</span>
              </div>
            </div>

            {/* Explanation / Reason field */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700">
                {existingSession ? 'Correction Explanation / Reason *' : 'Session Notes / Explanation (Optional)'}
              </label>
              <textarea
                rows={2}
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder={existingSession ? "e.g. Corrected attendance status for student with validated medical note" : "e.g. Regular classroom roll call"}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
              />
              {existingSession && (
                <span className="text-[10px] text-slate-400 block">
                  This explanation and your teacher credentials will be recorded in the audit trail.
                </span>
              )}
            </div>

            {existingSession && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Audit Warning:</strong> This will overwrite the previously recorded session for this hour and recalculate class attendance statistics.
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSave}
                className="px-5 py-2 bg-[#0B192C] hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs"
              >
                {existingSession ? 'Confirm & Overwrite' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
