import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { LocalDataService } from '../services/localStorageData.ts';
import { SmartAttendanceService } from '../services/smartAttendanceService.ts';
import { AttendanceSyncService } from '../services/attendanceSyncService.ts';
import { VtuResultsService } from '../services/vtuResultsService.ts';
import { calculateStudentSubjectWiseAttendance } from '../utils/attendance.ts';
import { formatDisplayDate, getLocalDateKey } from '../utils/todayAttendance.ts';
import type { SmartAttendanceSession, VtuResultRecord } from '../types/index.ts';
import { formatIndianDate } from '../utils/formatters.ts';
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BookOpen,
  FileText,
  Calendar,
  ArrowRight,
  LogOut,
  Library,
  Award,
  ClipboardCheck,
  ExternalLink,
  Calculator
} from 'lucide-react';

export const StudentDashboard: React.FC = () => {
  const { studentUser, isStudent, isLoading, signOutStudent, refreshStudentProfile } = useAuth();
  const { notices, events } = useCollegeData();
  const navigate = useNavigate();

  const [activeClassSessions, setActiveClassSessions] = useState<SmartAttendanceSession[]>([]);
  const [vtuResults, setVtuResults] = useState<VtuResultRecord[]>([]);
  const [subjects] = useState(() => LocalDataService.getSubjects());
  const [attendanceSessions, setAttendanceSessions] = useState(() => LocalDataService.getAttendanceSessions());
  const [libraryBooks] = useState(() => LocalDataService.getLibraryBooks());

  // Redirect unauthenticated visitors to Student USN Login
  useEffect(() => {
    if (!isLoading && (!isStudent || !studentUser)) {
      navigate('/student/login?redirect=/student/dashboard', { replace: true });
    }
  }, [isLoading, isStudent, studentUser, navigate]);

  // Refresh student profile once on mount
  useEffect(() => {
    refreshStudentProfile();
  }, [refreshStudentProfile]);

  // Keep attendance sessions synchronized with local storage and live Firebase hydration
  useEffect(() => {
    AttendanceSyncService.startAutoSync();
    const unsubscribe = AttendanceSyncService.subscribe((snap) => {
      setAttendanceSessions(snap.sessions);
    });
    return unsubscribe;
  }, []);

  const studentDept = studentUser?.departmentCode;
  const studentSem = studentUser?.semester;
  const studentSec = studentUser?.section;
  const studentUsn = studentUser?.usn;

  // Subscribe to active smart GPS sessions for this student's exact class
  useEffect(() => {
    if (!studentDept || !studentSem || !studentSec) return;
    const unsubscribe = SmartAttendanceService.subscribeToActiveSessions(
      (sessions) => {
        setActiveClassSessions(sessions);
      },
      {
        departmentCode: studentDept,
        semester: studentSem,
        section: studentSec
      }
    );
    return () => unsubscribe();
  }, [studentDept, studentSem, studentSec]);

  // Fetch published VTU semester results strictly for this student's USN
  useEffect(() => {
    if (!studentUsn) return;
    let active = true;
    VtuResultsService.fetchResultsByUsn(studentUsn)
      .then((records) => {
        if (active) setVtuResults(records);
      })
      .catch(() => {
        if (active) setVtuResults([]);
      });
    return () => {
      active = false;
    };
  }, [studentUsn]);

  const latestVtuResult = vtuResults.length > 0 ? vtuResults[0] : null;
  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);

  const todayClassStatuses = useMemo(() => {
    if (!studentUser) return [];
    const normalizedUsn = studentUser.usn.trim().toUpperCase();
    const finalizedSmartIds = new Set<string>();

    const officialItems = attendanceSessions
      .filter(
        (sess) =>
          sess.date === todayKey &&
          sess.departmentCode === studentUser.departmentCode &&
          sess.semester === studentUser.semester &&
          sess.section === studentUser.section
      )
      .map((sess) => {
        if (sess.smartSessionId) finalizedSmartIds.add(sess.smartSessionId);
        const entry = sess.entries.find(
          (e) =>
            e.studentId === studentUser.id ||
            e.usn.trim().toUpperCase() === normalizedUsn
        );
        return {
          id: sess.id,
          subjectCode: sess.subjectCode,
          subjectName: sess.subjectName,
          slotOrHour: sess.slotOrHour,
          status: entry?.status || 'not_marked'
        };
      });

    const liveItems = activeClassSessions
      .filter((sess) => !finalizedSmartIds.has(sess.id))
      .map((sess) => {
        const isPresent = sess.entries.some(
          (e) =>
            e.studentId === studentUser.id ||
            e.usn.trim().toUpperCase() === normalizedUsn
        );
        return {
          id: sess.id,
          subjectCode: sess.subjectCode,
          subjectName: sess.subjectName,
          slotOrHour: 'Live Hosted Session',
          status: isPresent ? ('present' as const) : ('not_marked' as const)
        };
      });

    return [...liveItems, ...officialItems];
  }, [attendanceSessions, activeClassSessions, studentUser, todayKey]);

  const subjectReports = useMemo(() => {
    if (!studentUser) return [];
    return calculateStudentSubjectWiseAttendance(studentUser, subjects, attendanceSessions, 'official_vtu');
  }, [studentUser, subjects, attendanceSessions]);

  const overallMetrics = useMemo(() => {
    let totalHeld = 0;
    let totalAttended = 0;
    let totalAbsent = 0;
    let shortageSubjects = 0;

    subjectReports.forEach((sr) => {
      totalHeld += sr.classesHeld;
      totalAttended += sr.classesAttended;
      totalAbsent += sr.classesAbsent;
      if (sr.isShortage) shortageSubjects += 1;
    });

    const percentage = totalHeld > 0 ? Math.round((totalAttended / totalHeld) * 1000) / 10 : 0;
    let status: 'Eligible' | 'Condonation' | 'Shortage' | 'No Classes' = 'No Classes';
    if (totalHeld > 0) {
      if (percentage >= 85) status = 'Eligible';
      else if (percentage >= 75) status = 'Condonation';
      else status = 'Shortage';
    }

    const neededFor75 =
      totalHeld > 0 && percentage < 75
        ? Math.max(0, Math.ceil((0.75 * totalHeld - totalAttended) / 0.25))
        : 0;

    return {
      totalHeld,
      totalAttended,
      totalAbsent,
      percentage,
      status,
      shortageSubjects,
      neededFor75
    };
  }, [subjectReports]);

  const relevantBooks = useMemo(() => {
    if (!studentUser) return [];
    return libraryBooks
      .filter(
        (b) =>
          (b.departmentCode === studentUser.departmentCode || b.departmentCode === 'GEN' || b.departmentCode === 'ASH') &&
          (b.semester === 0 || b.semester === studentUser.semester)
      )
      .slice(0, 4);
  }, [libraryBooks, studentUser]);

  const latestNotices = useMemo(() => {
    return notices.filter((n) => n.status === 'published').slice(0, 4);
  }, [notices]);

  const upcomingEvents = useMemo(() => {
    return events.filter((e) => e.status === 'published').slice(0, 3);
  }, [events]);

  if (!studentUser) {
    return null;
  }

  const handleSignOut = () => {
    signOutStudent();
    navigate('/student/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 text-slate-800">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Verified Student Identity Header */}
        <section className="bg-[#0B192C] text-white rounded-2xl p-6 sm:p-8 shadow-lg border border-slate-800">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Verified Student Session</span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-white font-bold">{studentUser.usn}</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300">
                  {studentUser.departmentCode} · Semester {studentUser.semester} · Section {studentUser.section}
                </span>
              </div>

              <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Welcome, {studentUser.name}
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                View your official attendance hosted by faculty (<span className="font-mono text-white">{studentUser.usn}</span>), today&apos;s present status, and published VTU semester records.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/attendance"
                className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#0B192C] font-bold text-xs rounded-xl transition-colors inline-flex items-center gap-1.5 shadow-sm"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Today&apos;s Class Attendance</span>
              </Link>
              <Link
                to="/vtu"
                className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-xs rounded-xl transition-colors inline-flex items-center gap-1.5 shadow-sm"
              >
                <Award className="w-4 h-4 text-amber-300" />
                <span>VTU Results & SGPA</span>
              </Link>
              <Link
                to="/attendance/reports"
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-semibold text-xs rounded-xl transition-colors inline-flex items-center gap-1.5"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>Full Transcript</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="px-3.5 py-2.5 bg-slate-900 hover:bg-rose-950 text-slate-300 hover:text-rose-200 border border-slate-700 font-medium text-xs rounded-xl transition-colors inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </section>

        {/* Today's Official Class Attendance (Strictly Read-Only, Hosted by Admin) */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <h2 className="font-serif text-base font-bold text-slate-900">
                Today&apos;s Class Attendance · {formatDisplayDate(todayKey)}
              </h2>
            </div>
            <Link
              to="/attendance"
              className="text-xs font-semibold text-blue-950 hover:text-amber-700 inline-flex items-center gap-1"
            >
              <span>View Today&apos;s Present Board</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {todayClassStatuses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {todayClassStatuses.map((item) => {
                const isPresent = item.status === 'present' || item.status === 'late';
                const isAbsent = item.status === 'absent';
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                      isPresent
                        ? 'bg-emerald-50/60 border-emerald-200'
                        : isAbsent
                        ? 'bg-rose-50/50 border-rose-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-blue-950">
                          {item.subjectCode}
                        </span>
                        <span className="font-mono text-[11px] text-slate-600 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {item.slotOrHour}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-slate-900">{item.subjectName}</h3>
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs font-bold">
                      {isPresent ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-800">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>
                            {item.status === 'late' ? 'Marked Present (Late)' : 'Marked Present Today'}
                          </span>
                        </span>
                      ) : isAbsent ? (
                        <span className="inline-flex items-center gap-1.5 text-rose-800">
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>Marked Absent Today</span>
                        </span>
                      ) : (
                        <span className="text-slate-600">Status: {item.status}</span>
                      )}
                      <span className="font-mono text-[10px] font-medium text-slate-500">
                        Hosted by Admin
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <p className="font-semibold text-slate-800">
                  No class attendance has been published yet for {studentUser.departmentCode} Sem {studentUser.semester} Sec {studentUser.section} today.
                </p>
                <p className="text-slate-500">
                  Attendance is recorded by faculty in the Admin Portal and appears here automatically once hosted online.
                </p>
              </div>
              <Link
                to="/attendance"
                className="px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg font-semibold text-slate-800 whitespace-nowrap shrink-0"
              >
                Open Today&apos;s Board
              </Link>
            </div>
          )}
        </section>

        {/* VTU Attendance Summary KPI Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-xs font-semibold text-slate-500">Aggregate Attendance</span>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#0B192C] tabular-nums">
              {overallMetrics.percentage}%
            </div>
            <p className="text-[11px] text-slate-500">
              {overallMetrics.totalAttended} of {overallMetrics.totalHeld} classes attended
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-xs font-semibold text-slate-500">VTU Exam Eligibility</span>
            <div
              className={`font-serif text-xl sm:text-2xl font-bold ${
                overallMetrics.status === 'Eligible'
                  ? 'text-emerald-700'
                  : overallMetrics.status === 'Condonation'
                  ? 'text-amber-700'
                  : overallMetrics.status === 'Shortage'
                  ? 'text-rose-700'
                  : 'text-slate-600'
              }`}
            >
              {overallMetrics.status}
            </div>
            <p className="text-[11px] text-slate-500">Statutory minimum: 75%</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-xs font-semibold text-slate-500">Courses Below 75%</span>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {overallMetrics.shortageSubjects}
            </div>
            <p className="text-[11px] text-slate-500">
              {overallMetrics.shortageSubjects === 0
                ? 'All enrolled subjects on track'
                : 'Requires immediate attendance focus'}
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
            <span className="text-xs font-semibold text-slate-500">Enrolled Profile</span>
            <div className="font-mono text-lg sm:text-xl font-bold text-blue-950 truncate">
              {studentUser.usn}
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              Roll #{studentUser.rollNumber || '—'} · {studentUser.departmentCode} Sem {studentUser.semester}
            </p>
          </div>
        </section>

        {/* Shortage Advisory if below 75% */}
        {overallMetrics.neededFor75 > 0 && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <strong className="font-bold block">VTU 75% Attendance Shortage Advisory</strong>
              <p className="text-rose-800 leading-relaxed">
                Your current aggregate attendance is <strong>{overallMetrics.percentage}%</strong>. Attend the next{' '}
                <strong>{overallMetrics.neededFor75} consecutive lectures</strong> without absence to restore examination eligibility.
              </p>
            </div>
          </div>
        )}

        {/* VTU Semester Results & Friend Comparison Card */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                VTU Examination &amp; Marks Hub
              </p>
              <h2 className="font-serif text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                {latestVtuResult
                  ? `Latest Published Result: Semester ${latestVtuResult.semester} (${latestVtuResult.examSession})`
                  : 'VTU Semester Results & Friend Comparison'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <a
                href="https://www.vtulife.in/vtu-results"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Check Result &amp; Compare with Friends</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              </a>
              <a
                href="https://vtugo.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300 font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-700" />
                <span>Previous Year &amp; Model Papers</span>
                <ExternalLink className="w-3 h-3 text-emerald-700" />
              </a>
              <Link
                to="/vtu?tab=records"
                className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>My Marks Card</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/vtu?tab=calculator"
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-semibold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Calculator className="w-3.5 h-3.5 text-slate-600" />
                <span>SGPA / CGPA</span>
              </Link>
            </div>
          </div>

          {latestVtuResult ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-[11px] font-semibold text-slate-500">Semester SGPA</span>
                <div className="font-mono text-2xl font-bold text-[#0B192C] tabular-nums mt-0.5">
                  {latestVtuResult.sgpa.toFixed(2)}
                </div>
                <span className="text-[11px] text-slate-500">VTU {latestVtuResult.scheme} Scheme</span>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
                <span className="text-[11px] font-semibold text-emerald-900">Equivalent Percentage</span>
                <div className="font-mono text-2xl font-bold text-emerald-800 tabular-nums mt-0.5">
                  {latestVtuResult.percentage}%
                </div>
                <span className="text-[11px] text-emerald-800/80">Official VTU formula</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <span className="text-[11px] font-semibold text-slate-500">Credits Earned</span>
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {latestVtuResult.earnedCredits} / {latestVtuResult.totalCredits}
                </div>
                <span className="text-[11px] text-slate-500">{latestVtuResult.subjects.length} subjects graded</span>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/80">
                <span className="text-[11px] font-semibold text-amber-900">Class Awarded</span>
                <div className="font-serif text-sm font-bold text-amber-950 mt-1 leading-snug">
                  {latestVtuResult.resultClass}
                </div>
                <span className="text-[11px] text-slate-500 block mt-0.5">{vtuResults.length} semester card{vtuResults.length === 1 ? '' : 's'} saved</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-600 leading-relaxed">
              No college-published marks card is on file for <span className="font-mono font-bold text-slate-900">{studentUser.usn}</span> yet. Use <strong>Check Result &amp; Compare with Friends</strong> to view live VTU results or calculate your expected SGPA/CGPA in the VTU Hub.
            </p>
          )}
        </section>

        {/* Subject-Wise Breakdown Table */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <h2 className="font-serif text-base font-bold text-slate-900">
                My Subject-Wise Attendance Breakdown
              </h2>
            </div>
            <Link
              to="/attendance/reports"
              className="text-xs font-semibold text-blue-950 hover:text-amber-700 inline-flex items-center gap-1"
            >
              <span>Inspect Date-Wise Lecture Log</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500 uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-mono">Code</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4 text-center">Attended / Held</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectReports.length > 0 ? (
                  subjectReports.map((sr) => (
                    <tr key={sr.subjectId} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-950 whitespace-nowrap">
                        {sr.subjectCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 block">{sr.subjectName}</span>
                        {sr.classesNeededFor75 > 0 && (
                          <span className="text-[11px] text-rose-700 font-medium">
                            Needs {sr.classesNeededFor75} more classes for 75%
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono tabular-nums font-semibold text-slate-700">
                        {sr.classesAttended} / {sr.classesHeld}
                      </td>
                      <td className="py-3.5 px-4 min-w-[160px]">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                sr.percentage >= 85
                                  ? 'bg-emerald-600'
                                  : sr.percentage >= 75
                                  ? 'bg-amber-500'
                                  : 'bg-rose-600'
                              }`}
                              style={{ width: `${Math.min(100, sr.percentage)}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-slate-900 tabular-nums w-12 text-right">
                            {sr.percentage}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold">
                        <span
                          className={
                            sr.eligibilityStatus === 'Eligible'
                              ? 'text-emerald-700'
                              : sr.eligibilityStatus === 'Condonation'
                              ? 'text-amber-700'
                              : sr.eligibilityStatus === 'Shortage'
                              ? 'text-rose-700'
                              : 'text-slate-500'
                          }
                        >
                          {sr.eligibilityStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No subject sessions recorded yet for Semester {studentUser.semester}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Academic Resources & Campus Updates Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* E-Library for Student's Dept */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
                <Library className="w-4 h-4 text-blue-900" />
                <span>Recommended E-Library</span>
              </h3>
              <Link to="/library" className="text-xs font-semibold text-blue-900 hover:underline">
                View All
              </Link>
            </div>

            <div className="space-y-3">
              {relevantBooks.length > 0 ? (
                relevantBooks.map((book) => (
                  <Link
                    key={book.id}
                    to="/library"
                    className="block p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors"
                  >
                    <span className="text-[10px] font-mono font-bold text-blue-900 uppercase">
                      {book.category} · {book.subjectCode || book.departmentCode}
                    </span>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5 line-clamp-1">
                      {book.title}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{book.author}</p>
                  </Link>
                ))
              ) : (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Explore the full E-Library for VTU textbooks and lecture notes.
                </p>
              )}
            </div>
          </div>

          {/* Official Notices */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-600" />
                <span>Latest Circulars & Notices</span>
              </h3>
              <Link to="/notices" className="text-xs font-semibold text-blue-900 hover:underline">
                Notice Board
              </Link>
            </div>

            <div className="space-y-3">
              {latestNotices.map((notice) => (
                <Link
                  key={notice.id}
                  to="/notices"
                  className="block p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500">
                    <span className="font-bold text-amber-800">{notice.category}</span>
                    <span>{formatIndianDate(notice.publishDate)}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 mt-1 line-clamp-2">
                    {notice.title}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          {/* Upcoming Campus Events */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-700" />
                <span>Upcoming Campus Events</span>
              </h3>
              <Link to="/news" className="text-xs font-semibold text-blue-900 hover:underline">
                All Events
              </Link>
            </div>

            <div className="space-y-3">
              {upcomingEvents.length > 0 ? (
                upcomingEvents.map((ev) => (
                  <Link
                    key={ev.id}
                    to="/news"
                    className="block p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors"
                  >
                    <span className="text-[10px] font-mono font-bold text-emerald-800">
                      {formatIndianDate(ev.eventDate)}
                    </span>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5 line-clamp-1">
                      {ev.title}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{ev.venue}</p>
                  </Link>
                ))
              ) : (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No upcoming events published yet.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
