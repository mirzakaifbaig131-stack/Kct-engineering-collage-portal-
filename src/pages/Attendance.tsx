import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { LocalDataService } from '../services/localStorageData.ts';
import { AttendanceSyncService } from '../services/attendanceSyncService.ts';
import { SmartAttendanceService } from '../services/smartAttendanceService.ts';
import { 
  formatUsn, 
  validateUsn,
  calculateStudentAttendance, 
  calculateBatchSummaries, 
  getAttendanceHighlights
} from '../utils/attendance.ts';
import type { Student, Subject, AttendanceSession, AttendanceStatus, SmartAttendanceSession } from '../types/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { 
  ClipboardCheck, 
  Search, 
  BookOpen, 
  CheckCircle2, 
  AlertTriangle, 
  Calendar, 
  Clock, 
  ShieldCheck, 
  GraduationCap, 
  Info, 
  Check, 
  X, 
  AlertCircle, 
  Trophy, 
  ArrowRight, 
  Radio, 
  MapPin, 
  Users, 
  XCircle, 
  ChevronRight,
  ExternalLink,
  Lock,
  LogOut
} from 'lucide-react';
import { StudentJoinSmartAttendance } from '../components/attendance/StudentJoinSmartAttendance.tsx';
import { SmartAttendanceTeacherTab } from '../components/admin/SmartAttendanceTeacherTab.tsx';
import { ManualAttendanceView } from '../components/attendance/ManualAttendanceView.tsx';
import { SubjectWiseReportsView } from '../components/attendance/SubjectWiseReportsView.tsx';
import { PublicTodayAttendanceView } from '../components/attendance/PublicTodayAttendanceView.tsx';

export type AttendanceTab = 'today' | 'join' | 'auto' | 'manual' | 'reports' | 'register';

interface AttendanceProps {
  defaultTab?: AttendanceTab;
}

export const Attendance: React.FC<AttendanceProps> = ({ defaultTab = 'today' }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentUser, isAdmin, studentUser, isStudent, signOutStudent } = useAuth();
  const isPublicVisitor = !isAdmin && !isStudent;

  // Determine active tab from URL path, query params, or role-aware default
  const currentTabFromUrl = useMemo<AttendanceTab>(() => {
    const path = location.pathname.toLowerCase();

    // Public visitors strictly have read-only access (Today's Present Students or Subject-Wise Reports)
    if (isPublicVisitor) {
      if (path.includes('/attendance/reports') || searchParams.get('tab') === 'reports') {
        return 'reports';
      }
      return 'today';
    }

    if (path.includes('/attendance/today')) return 'today';
    if (path.includes('/attendance/join')) return 'join';
    if (path.includes('/attendance/auto')) return 'auto';
    if (path.includes('/attendance/manual')) return 'manual';
    if (path.includes('/attendance/reports')) return 'reports';
    if (path.includes('/attendance/register')) return 'register';

    const paramTab = searchParams.get('tab');
    if (paramTab && ['today', 'join', 'auto', 'manual', 'reports', 'register'].includes(paramTab)) {
      return paramTab as AttendanceTab;
    }

    // When faculty/admin opens base /attendance, land directly on Teacher GPS Attendance
    if (isAdmin && (defaultTab === 'join' || defaultTab === 'today')) {
      return 'auto';
    }

    return defaultTab;
  }, [location.pathname, searchParams, defaultTab, isAdmin, isPublicVisitor]);

  const [activeTab, setActiveTab] = useState<AttendanceTab>(currentTabFromUrl);

  // Sync tab if URL changes
  useEffect(() => {
    setActiveTab(currentTabFromUrl);
  }, [currentTabFromUrl]);

  const handleTabChange = (tab: AttendanceTab) => {
    setActiveTab(tab);
    navigate(`/attendance/${tab}`, { replace: true });
  };

  // Toast feedback state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const triggerSuccess = (msg: string) => {
    setToast({ message: msg, type: 'success' });
    setTimeout(() => setToast(null), 4000);
  };
  const triggerError = (msg: string) => {
    setToast({ message: msg, type: 'error' });
    setTimeout(() => setToast(null), 5000);
  };

  // Subscribe to live smart GPS sessions across Firestore and local cache for LIVE badge & Today's board
  const [activeSmartSessions, setActiveSmartSessions] = useState<SmartAttendanceSession[]>([]);
  const [isRefreshingBoard, setIsRefreshingBoard] = useState(false);
  const hasActiveSmartSession = activeSmartSessions.length > 0;
  useEffect(() => {
    const unsubscribe = SmartAttendanceService.subscribeToActiveSessions((activeList) => {
      setActiveSmartSessions(activeList);
    });
    return () => unsubscribe();
  }, []);

  const handleRefreshBoard = async () => {
    setIsRefreshingBoard(true);
    try {
      const updated = await AttendanceSyncService.hydrateFromFirestore();
      setSessions(updated);
      setSubjects(LocalDataService.getSubjects());
      setTimeSlots(LocalDataService.getTimeSlots());
    } finally {
      setIsRefreshingBoard(false);
    }
  };

  // College core data
  const [students, setStudents] = useState<Student[]>(() => LocalDataService.getStudents());
  const [subjects, setSubjects] = useState<Subject[]>(() => LocalDataService.getSubjects());
  const [sessions, setSessions] = useState<AttendanceSession[]>(() => LocalDataService.getAttendanceSessions());
  const [timeSlots, setTimeSlots] = useState<string[]>(() => LocalDataService.getTimeSlots());

  // Keep attendance roster & sessions fresh across tabs, server hydration, and offline auto-sync
  useEffect(() => {
    setStudents(LocalDataService.getStudents());
    setSubjects(LocalDataService.getSubjects());
    setSessions(LocalDataService.getAttendanceSessions());
    setTimeSlots(LocalDataService.getTimeSlots());
  }, [activeTab]);

  useEffect(() => {
    AttendanceSyncService.startAutoSync();
    void AttendanceSyncService.hydrateFromFirestore().then((updated) => {
      setSessions(updated);
      setSubjects(LocalDataService.getSubjects());
      setTimeSlots(LocalDataService.getTimeSlots());
    });
    const unsubscribe = AttendanceSyncService.subscribe((snap) => {
      setSessions(snap.sessions);
    });
    return unsubscribe;
  }, []);

  const handleSessionsChange = (updated: AttendanceSession[]) => {
    setSessions(updated);
  };

  // Selected student passed across tabs (e.g. from semester roster to reports)
  const [selectedStudentForReport, setSelectedStudentForReport] = useState<Student | null>(null);

  // -----------------------------------------------------------
  // SEMESTER-WISE ATTENDANCE STATE & CALCULATIONS (for 'register' tab)
  // -----------------------------------------------------------
  const [selectedSemester, setSelectedSemester] = useState<number>(5);
  const [semesterSubjectFilter, setSemesterSubjectFilter] = useState<string>('ALL');
  const [semesterStatusFilter, setSemesterStatusFilter] = useState<'ALL' | 'present' | 'absent' | 'late' | 'excused'>('ALL');
  const [semesterSearchQuery, setSemesterSearchQuery] = useState<string>('');

  const availableSemesterSubjects = useMemo(() => {
    return subjects.filter((s) => s.semester === selectedSemester);
  }, [subjects, selectedSemester]);

  useEffect(() => {
    if (semesterSubjectFilter !== 'ALL' && !availableSemesterSubjects.some((s) => s.id === semesterSubjectFilter)) {
      setSemesterSubjectFilter('ALL');
    }
  }, [availableSemesterSubjects, semesterSubjectFilter]);

  const semesterStudents = useMemo(() => {
    return students.filter((s) => s.semester === selectedSemester && s.isActive !== false);
  }, [students, selectedSemester]);

  const semesterSessions = useMemo(() => {
    return sessions.filter((sess) => {
      if (sess.semester !== selectedSemester) return false;
      if (semesterSubjectFilter !== 'ALL' && sess.subjectId !== semesterSubjectFilter) return false;
      return true;
    });
  }, [sessions, selectedSemester, semesterSubjectFilter]);

  const semesterRosterWithAttendance = useMemo(() => {
    const sortedSessions = [...semesterSessions].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    );
    const latestSession = sortedSessions.length > 0 ? sortedSessions[0] : null;

    return semesterStudents.map((student) => {
      let latestStatus: AttendanceStatus | 'not_marked' = 'not_marked';
      let latestRemarks: string | undefined;

      if (latestSession) {
        const entry = latestSession.entries.find(
          (e) => e.studentId === student.id || e.usn.toUpperCase() === student.usn.toUpperCase()
        );
        if (entry) {
          latestStatus = entry.status;
          latestRemarks = entry.remarks;
        }
      }

      const summary = calculateStudentAttendance(student, semesterSessions);

      return {
        student,
        latestStatus,
        latestRemarks,
        latestSession,
        summary
      };
    });
  }, [semesterStudents, semesterSessions]);

  const filteredSemesterRoster = useMemo(() => {
    return semesterRosterWithAttendance.filter(({ student, latestStatus }) => {
      if (semesterStatusFilter !== 'ALL') {
        if (latestStatus !== semesterStatusFilter) {
          return false;
        }
      }

      if (semesterSearchQuery.trim() !== '') {
        const q = semesterSearchQuery.toLowerCase().trim();
        const matchName = student.name.toLowerCase().includes(q);
        const matchUsn = student.usn.toLowerCase().includes(q);
        const matchDept = student.departmentCode.toLowerCase().includes(q);
        if (!matchName && !matchUsn && !matchDept) {
          return false;
        }
      }

      return true;
    });
  }, [semesterRosterWithAttendance, semesterStatusFilter, semesterSearchQuery]);

  const semesterStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;
    let notMarked = 0;

    semesterRosterWithAttendance.forEach(({ latestStatus }) => {
      if (latestStatus === 'present') present += 1;
      else if (latestStatus === 'absent') absent += 1;
      else if (latestStatus === 'late') late += 1;
      else if (latestStatus === 'excused') excused += 1;
      else notMarked += 1;
    });

    const total = semesterRosterWithAttendance.length;
    const attended = present + late;
    const rate = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;

    return { total, present, absent, late, excused, notMarked, rate };
  }, [semesterRosterWithAttendance]);

  const allCollegeSummaries = useMemo(() => {
    return calculateBatchSummaries(students, sessions);
  }, [students, sessions]);

  const collegeHighlights = useMemo(() => {
    return getAttendanceHighlights(allCollegeSummaries, 3);
  }, [allCollegeSummaries]);

  const handleSelectStudentFromRoster = (student: Student) => {
    setSelectedStudentForReport(student);
    handleTabChange('reports');
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 text-slate-800">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* Toast Notification Banner */}
        {toast && (
          <div
            className={`fixed top-20 right-4 z-50 p-4 rounded-xl shadow-xl border flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-top-3 ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : 'bg-rose-900 text-white border-rose-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-2 text-slate-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Institutional Header Banner */}
        <div className="bg-[#0B192C] text-white rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-slate-800">
          <div className="relative z-10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                <span className="flex items-center gap-1.5 bg-amber-400/20 border border-amber-400/30 px-2.5 py-0.5 rounded text-[11px]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  VTU Statutory Compliance
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300">K.C.T. Engineering College</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300">Kalaburagi</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {isStudent && studentUser ? (
                  <>
                    <Link
                      to="/student/dashboard"
                      className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#0B192C] rounded-lg font-bold transition-colors flex items-center gap-1.5"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>{studentUser.usn} · Dashboard</span>
                    </Link>
                    <button
                      type="button"
                      onClick={signOutStudent}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg font-medium transition-colors flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </>
                ) : isAdmin ? (
                  <Link
                    to="/admin"
                    className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white border border-emerald-700 rounded-lg font-semibold transition-colors flex items-center gap-1.5"
                  >
                    <span>Faculty / Admin Portal</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/student/login?redirect=/attendance/join"
                      className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#0B192C] rounded-lg font-bold transition-colors flex items-center gap-1.5"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Student USN Login</span>
                    </Link>
                    <Link
                      to="/admin/login"
                      className="px-3 py-1.5 bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 rounded-lg font-semibold transition-colors flex items-center gap-1.5"
                    >
                      <Lock className="w-3 h-3 text-amber-400" />
                      <span>Faculty Login</span>
                    </Link>
                  </>
                )}
              </div>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
              {isPublicVisitor ? "Today's Class Attendance" : 'Academic Attendance Management System'}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl font-light">
              {isPublicVisitor
                ? "Read-only public view of students marked Present in today's classes. No attendance can be recorded or edited on the public site."
                : 'Automatic GPS + Temporary Code verification, manual faculty roll call registers, individual course attendance percentage transcripts, and semester examination eligibility monitoring.'}
            </p>
          </div>
        </div>

        {/* Responsive Role-Aware Segmented Tab Switcher */}
        <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <div className="flex items-center justify-between gap-2 min-w-max text-xs font-bold">
            <div className="flex items-center gap-1.5">
              {isAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleTabChange('auto')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'auto'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <MapPin className={`w-4 h-4 ${activeTab === 'auto' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>Automatic Attendance (Teacher)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('manual')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'manual'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ClipboardCheck className={`w-4 h-4 ${activeTab === 'manual' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>Manual Roll Call</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('register')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'register'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Users className={`w-4 h-4 ${activeTab === 'register' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>Semester Register</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('reports')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'reports'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <BookOpen className={`w-4 h-4 ${activeTab === 'reports' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>Subject-Wise Reports</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('today')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'today'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className={`w-4 h-4 ${activeTab === 'today' ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span>Today&apos;s Present</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('join')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'join'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Radio className={`w-4 h-4 ${hasActiveSmartSession ? 'text-emerald-500' : 'text-slate-400'}`} />
                    <span>Student Check-In View</span>
                  </button>
                </>
              ) : isStudent ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleTabChange('today')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'today'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className={`w-4 h-4 ${activeTab === 'today' ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span>Today&apos;s Present Students</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('join')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'join'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Radio className={`w-4 h-4 ${hasActiveSmartSession ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span>Join Attendance (My ID Only)</span>
                    {hasActiveSmartSession && (
                      <span className="font-mono text-[10px] font-bold text-emerald-400">
                        · LIVE
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('reports')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'reports'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <BookOpen className={`w-4 h-4 ${activeTab === 'reports' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>My Attendance Reports</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleTabChange('today')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'today'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <CheckCircle2 className={`w-4 h-4 ${activeTab === 'today' ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span>Today&apos;s Present Students</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTabChange('reports')}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                      activeTab === 'reports'
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <BookOpen className={`w-4 h-4 ${activeTab === 'reports' ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>Subject-Wise Reports</span>
                  </button>
                </>
              )}
            </div>

            {isPublicVisitor && (
              <Link
                to="/admin/login?redirect=/admin?tab=attendance"
                className="px-3.5 py-2 text-slate-600 hover:text-[#0B192C] hover:bg-slate-100 rounded-xl font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Admin Attendance Login</span>
              </Link>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* TAB 0: PUBLIC TODAY'S PRESENT STUDENTS (STRICTLY READ-ONLY) */}
        {/* ========================================================= */}
        {activeTab === 'today' && (
          <PublicTodayAttendanceView
            sessions={sessions}
            activeSmartSessions={activeSmartSessions}
            onRefresh={handleRefreshBoard}
            isRefreshing={isRefreshingBoard}
          />
        )}

        {/* ========================================================= */}
        {/* TAB 1: STUDENT JOIN ATTENDANCE (STUDENT/ADMIN ONLY — NEVER PUBLIC) */}
        {/* ========================================================= */}
        {activeTab === 'join' && (
          <div className="space-y-6">
            {isPublicVisitor ? (
              <PublicTodayAttendanceView
                sessions={sessions}
                activeSmartSessions={activeSmartSessions}
                onRefresh={handleRefreshBoard}
                isRefreshing={isRefreshingBoard}
              />
            ) : (
              <StudentJoinSmartAttendance
                students={students}
                subjects={subjects}
                onAttendanceSuccess={(entry, session) => {
                  triggerSuccess(`Attendance verified and marked Present for ${entry.studentName} (${entry.usn}) in ${session.subjectCode}.`);
                  setSessions(LocalDataService.getAttendanceSessions());
                }}
              />
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: AUTOMATIC ATTENDANCE (FACULTY / ADMIN ONLY) */}
        {/* ========================================================= */}
        {activeTab === 'auto' && (
          <div className="space-y-6">
            {isAdmin ? (
              <SmartAttendanceTeacherTab
                students={students}
                subjects={subjects}
                timeSlots={timeSlots}
                currentUserEmail={currentUser?.email || 'faculty@kctengineering.edu.in'}
                triggerSuccess={triggerSuccess}
                triggerError={triggerError}
                onSessionFinalized={() => {
                  setSessions(AttendanceSyncService.getSnapshot().sessions);
                  handleTabChange('reports');
                }}
                onSwitchToManual={() => handleTabChange('manual')}
              />
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center space-y-4 max-w-2xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-[#0B192C] text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-xl font-bold text-slate-900">
                  Faculty / Admin Authorization Required
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Starting live GPS classroom sessions and generating temporary attendance codes is restricted to authorized faculty and college administrators.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    to="/admin/login?redirect=/attendance/auto"
                    className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Sign In as Faculty / Admin</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleTabChange('join')}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl"
                  >
                    Go to Student Attendance Check-In
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: MANUAL ATTENDANCE (FACULTY / ADMIN ONLY) */}
        {/* ========================================================= */}
        {activeTab === 'manual' && (
          <div className="space-y-6">
            {isAdmin ? (
              <ManualAttendanceView
                students={students}
                subjects={subjects}
                sessions={sessions}
                timeSlots={timeSlots}
                currentUserEmail={currentUser?.email || 'faculty@kctengineering.edu.in'}
                onSessionsChange={handleSessionsChange}
                triggerSuccess={triggerSuccess}
                triggerError={triggerError}
              />
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center space-y-4 max-w-2xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-[#0B192C] text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-xl font-bold text-slate-900">
                  Faculty Roll Call Access Restricted
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Manual roll call registers and attendance corrections can only be submitted by authenticated faculty or department administrators.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    to="/admin/login?redirect=/attendance/manual"
                    className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Sign In as Faculty / Admin</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleTabChange('join')}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl"
                  >
                    Go to Student Attendance Check-In
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: SUBJECT-WISE REPORTS & VTU SHORTAGE */}
        {/* ========================================================= */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <SubjectWiseReportsView
              students={students}
              subjects={subjects}
              sessions={sessions}
              initialStudent={selectedStudentForReport}
              lockedStudent={isAdmin ? null : studentUser}
              isAdmin={isAdmin}
              onStudentSelected={(st) => setSelectedStudentForReport(st)}
            />
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: SEMESTER CLASS REGISTER (FACULTY / ADMIN ONLY) */}
        {/* ========================================================= */}
        {activeTab === 'register' && (
          <div className="space-y-6">
            {!isAdmin ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center space-y-4 max-w-2xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-[#0B192C] text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-xl font-bold text-slate-900">
                  Class Semester Register Restricted to Faculty
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  Full class rosters and peer attendance records are visible only to authorized faculty and administrators. Students can inspect their personal record in <strong>My Attendance Reports</strong>.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    to="/admin/login?redirect=/attendance/register"
                    className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Sign In as Faculty / Admin</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleTabChange('reports')}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl"
                  >
                    View My Attendance Reports
                  </button>
                </div>
              </div>
            ) : (
            <>
            {/* Semester-Wise Class Attendance Register Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-0">
              
              {/* Header & Semester Selection Tabs */}
              <div className="p-5 sm:p-6 bg-gradient-to-r from-slate-900 via-[#0B192C] to-slate-900 text-white space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
                        <ClipboardCheck className="w-5 h-5" />
                      </span>
                      <h2 className="font-serif text-lg sm:text-xl font-bold text-white tracking-wide">
                        Semester-Wise Class Attendance Register
                      </h2>
                    </div>
                    <p className="text-xs text-slate-300">
                      Select an academic semester to view enrolled students, roll call status, and examination eligibility.
                    </p>
                  </div>
                </div>

                {/* Semester Selection Tabs */}
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Choose Academic Semester:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                      const semCount = students.filter((s) => s.semester === sem && s.isActive !== false).length;
                      const isSelected = selectedSemester === sem;
                      return (
                        <button
                          key={sem}
                          type="button"
                          onClick={() => setSelectedSemester(sem)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                            isSelected
                              ? 'bg-amber-400 text-slate-950 shadow-md scale-102 ring-2 ring-amber-300/50'
                              : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700 hover:text-white border border-slate-700'
                          }`}
                        >
                          <span>Semester {sem}</span>
                          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                            isSelected ? 'bg-slate-950 text-amber-300' : 'bg-slate-900 text-slate-400'
                          }`}>
                            {semCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 4 Summary Stats Cards for Selected Semester */}
              <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-[11px] font-semibold">Total Enrolled</span>
                    <Users className="w-4 h-4 text-blue-900" />
                  </div>
                  <div className="font-serif text-2xl font-bold text-slate-900 font-mono">
                    {semesterStats.total}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Semester {selectedSemester} Cohort
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between text-emerald-900">
                    <span className="text-[11px] font-semibold">Present Students</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="font-serif text-2xl font-bold text-emerald-800 font-mono">
                    {semesterStats.present}
                  </div>
                  <p className="text-[10px] text-emerald-700 font-medium">
                    {semesterStats.total > 0 ? `${Math.round((semesterStats.present / semesterStats.total) * 100)}% active roll call` : '0%'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between text-rose-900">
                    <span className="text-[11px] font-semibold">Absent Students</span>
                    <XCircle className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="font-serif text-2xl font-bold text-rose-800 font-mono">
                    {semesterStats.absent}
                  </div>
                  <p className="text-[10px] text-rose-700 font-medium">
                    {semesterStats.total > 0 ? `${Math.round((semesterStats.absent / semesterStats.total) * 100)}% absent rate` : '0%'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between text-amber-900">
                    <span className="text-[11px] font-semibold">Late / Excused</span>
                    <Clock className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="font-serif text-2xl font-bold text-amber-800 font-mono flex items-baseline gap-2">
                    <span>{semesterStats.late + semesterStats.excused}</span>
                    <span className="text-[10px] font-normal text-amber-700">
                      ({semesterStats.late}L · {semesterStats.excused}E)
                    </span>
                  </div>
                  <p className="text-[10px] text-amber-700 font-medium">
                    Approved leaves & late arrivals
                  </p>
                </div>
              </div>

              {/* Filters Bar: Subject filter, Status Pills, Search */}
              <div className="p-4 border-b border-slate-200 bg-white flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 mr-1">Status:</span>
                  {[
                    { id: 'ALL', label: 'All', count: semesterStats.total, color: 'text-slate-700' },
                    { id: 'present', label: 'Present', count: semesterStats.present, color: 'text-emerald-700' },
                    { id: 'absent', label: 'Absent', count: semesterStats.absent, color: 'text-rose-700' },
                    { id: 'late', label: 'Late', count: semesterStats.late, color: 'text-amber-800' },
                    { id: 'excused', label: 'Excused', count: semesterStats.excused, color: 'text-indigo-700' }
                  ].map((filter) => {
                    const isSelected = semesterStatusFilter === filter.id;
                    return (
                      <button
                        key={filter.id}
                        type="button"
                        onClick={() => setSemesterStatusFilter(filter.id as any)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[#0B192C] text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <span>{filter.label}</span>
                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                          isSelected ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-white text-slate-600'
                        }`}>
                          {filter.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={semesterSubjectFilter}
                    onChange={(e) => setSemesterSubjectFilter(e.target.value)}
                    className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium focus:outline-hidden focus:ring-1 focus:ring-blue-900"
                  >
                    <option value="ALL">All Semester {selectedSemester} Subjects</option>
                    {availableSemesterSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>{sub.code} · {sub.name}</option>
                    ))}
                  </select>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={semesterSearchQuery}
                      onChange={(e) => setSemesterSearchQuery(e.target.value)}
                      placeholder="Search student or USN..."
                      className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs w-44 sm:w-56 focus:outline-hidden focus:ring-1 focus:ring-blue-900"
                    />
                  </div>
                </div>
              </div>

              {/* Roster Table */}
              {filteredSemesterRoster.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                      <tr>
                        <th className="py-3 px-4 w-12 text-center">Sl</th>
                        <th className="py-3 px-4 font-mono w-32">USN</th>
                        <th className="py-3 px-4">Student Name</th>
                        <th className="py-3 px-4 text-center">Department</th>
                        <th className="py-3 px-4 text-center">Latest Status</th>
                        <th className="py-3 px-4 text-center">Overall %</th>
                        <th className="py-3 px-4 text-center">VTU Eligibility</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSemesterRoster.map(({ student, latestStatus, latestRemarks, summary }, idx) => {
                        const isPresent = latestStatus === 'present';
                        const isAbsent = latestStatus === 'absent';
                        const isLate = latestStatus === 'late';
                        const isExcused = latestStatus === 'excused';

                        return (
                          <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3 px-4 text-center font-mono text-slate-400 text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-slate-900">
                              {student.usn}
                            </td>
                            <td className="py-3 px-4">
                              <span className="font-semibold text-slate-900 block">{student.name}</span>
                              {student.rollNumber && (
                                <span className="text-[10px] text-slate-400">Roll: {student.rollNumber}</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]">
                                {student.departmentCode} - {student.section}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              {isPresent && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Present</span>
                                </span>
                              )}
                              {isAbsent && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                  <span>Absent</span>
                                </span>
                              )}
                              {isLate && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                                  <span>Late</span>
                                </span>
                              )}
                              {isExcused && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                                  <span>Excused</span>
                                </span>
                              )}
                              {latestStatus === 'not_marked' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                  <span>Not Marked</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="font-mono font-bold text-xs text-slate-900">
                                {summary.percentage}%
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {summary.attendedClasses}/{summary.totalClasses}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                summary.eligibilityStatus === 'Eligible'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : summary.eligibilityStatus === 'Condonation'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                              }`}>
                                {summary.eligibilityStatus}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleSelectStudentFromRoster(student)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors"
                              >
                                <span>Subject Report</span>
                                <ChevronRight className="w-3 h-3 text-slate-500" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center bg-white space-y-2">
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Users className="w-5 h-5" />
                  </div>
                  <h4 className="font-serif text-sm font-bold text-slate-900">
                    No Students Match Selected Criteria
                  </h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Try adjusting the search query or status filter to see other students in Semester {selectedSemester}.
                  </p>
                </div>
              )}
            </div>

            {/* Campus Attendance Distinction Roll */}
            {collegeHighlights.mostPresent.length > 0 && (
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h2 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    <span>Campus Attendance Distinction Roll (Semester 2025)</span>
                  </h2>
                  <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Highest Active: {collegeHighlights.topPercentage}%
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {collegeHighlights.mostPresent.slice(0, 3).map((item) => (
                    <div 
                      key={item.student.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <span className="font-semibold text-slate-900 block">{item.student.name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {item.student.usn} · {item.student.departmentCode} Sem {item.student.semester}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-sm text-emerald-800 block">
                          {item.percentage}%
                        </span>
                        <span className="text-[9px] text-emerald-700 font-semibold uppercase">
                          Exemplary
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </>
            )}

          </div>
        )}

        {/* VTU Academic Regulations & Attendance Policy Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-serif font-bold text-base">
            <Info className="w-4 h-4 text-blue-900" />
            <span>Visvesvaraya Technological University (VTU) Academic Regulations</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <strong className="text-slate-900 font-semibold block">1. Minimum 75% Requirement</strong>
              <p className="leading-relaxed text-[11px]">
                Every engineering student must maintain at least 75% attendance in each registered theory, laboratory, and tutorial course to be eligible for VTU semester end examinations.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <strong className="text-slate-900 font-semibold block">2. Condonation Provisions (65% - 75%)</strong>
              <p className="leading-relaxed text-[11px]">
                Shortage between 65% and 75% may be condoned by the Principal under university rules exclusively on genuine medical grounds or approved sports/technical representation.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <strong className="text-slate-900 font-semibold block">3. Ineligibility & Detention (NSAR)</strong>
              <p className="leading-relaxed text-[11px]">
                Students having less than 75% aggregate attendance without sanctioned condonation are marked as NSAR (Not Satisfied Attendance Requirement) and are ineligible to appear for examinations.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
