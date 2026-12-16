import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { 
  Student, 
  Subject, 
  AttendanceSession, 
  AttendanceStatus,
  AttendancePolicy 
} from '../../types/index.ts';
import { 
  formatUsn, 
  validateUsn,
  calculateStudentSubjectWiseAttendance,
  SubjectAttendanceDetail,
  calculateMonthlyStudentAttendance,
  MONTH_NAMES
} from '../../utils/attendance.ts';
import {
  BookOpen,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Calendar,
  AlertTriangle,
  AlertCircle,
  Printer,
  ChevronDown,
  ChevronUp,
  MapPin,
  GraduationCap,
  Sparkles,
  Info,
  Award,
  Compass,
  Lock,
  ArrowRight
} from 'lucide-react';

interface SubjectWiseReportsViewProps {
  students: Student[];
  subjects: Subject[];
  sessions: AttendanceSession[];
  initialStudent?: Student | null;
  lockedStudent?: Student | null;
  isAdmin?: boolean;
  onStudentSelected?: (student: Student) => void;
}

export const SubjectWiseReportsView: React.FC<SubjectWiseReportsViewProps> = ({
  students,
  subjects,
  sessions,
  initialStudent,
  lockedStudent,
  isAdmin = false,
  onStudentSelected
}) => {
  const isLockedToSelf = Boolean(lockedStudent && !isAdmin);
  const effectiveInitial: Student | null = isLockedToSelf
    ? (lockedStudent ?? null)
    : (initialStudent ?? null);

  const [usnInput, setUsnInput] = useState<string>(effectiveInitial ? effectiveInitial.usn : '');
  const [activeStudent, setActiveStudent] = useState<Student | null>(effectiveInitial);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);

  // Sync locked student or initial student changes
  useEffect(() => {
    if (isLockedToSelf && lockedStudent) {
      setActiveStudent(lockedStudent);
      setUsnInput(lockedStudent.usn);
    } else if (!isAdmin && !lockedStudent) {
      setActiveStudent(null);
      setUsnInput('');
    } else if (isAdmin && initialStudent) {
      setActiveStudent(initialStudent);
      setUsnInput(initialStudent.usn);
    }
  }, [isLockedToSelf, lockedStudent, isAdmin, initialStudent]);

  // Expanded subject ID for lecture log inspection
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);

  // Monthly breakdown filter
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [monthlySubjectFilter, setMonthlySubjectFilter] = useState<string>('ALL');

  // Handle USN search
  const handleSearchStudent = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSearchFeedback(null);

    const formatted = formatUsn(usnInput);
    if (!validateUsn(formatted)) {
      setSearchFeedback('Please enter a valid university seat number (e.g. 3KC22CS001).');
      return;
    }

    const found = students.find((s) => s.usn.toUpperCase() === formatted);
    if (!found) {
      setSearchFeedback(`No student record found with USN "${formatted}". Please verify your seat number.`);
      setActiveStudent(null);
      return;
    }

    setActiveStudent(found);
    if (onStudentSelected) {
      onStudentSelected(found);
    }
  };

  const handleSelectQuickStudent = (student: Student) => {
    setActiveStudent(student);
    setUsnInput(student.usn);
    setSearchFeedback(null);
    if (onStudentSelected) {
      onStudentSelected(student);
    }
  };

  // Calculate subject-wise attendance using the exact requested formula:
  // Attendance Percentage = (Classes Attended / Eligible Classes Held) * 100
  const subjectReports = useMemo<SubjectAttendanceDetail[]>(() => {
    if (!activeStudent) return [];
    return calculateStudentSubjectWiseAttendance(activeStudent, subjects, sessions, 'official_vtu');
  }, [activeStudent, subjects, sessions]);

  // Aggregate metrics across all subjects
  const overallMetrics = useMemo(() => {
    if (!subjectReports || subjectReports.length === 0) return null;

    let totalHeld = 0;
    let totalAttended = 0;
    let totalAbsent = 0;
    let totalLate = 0;
    let totalExcused = 0;
    let shortageSubjectsCount = 0;

    subjectReports.forEach((sr) => {
      totalHeld += sr.classesHeld;
      totalAttended += sr.classesAttended;
      totalAbsent += sr.classesAbsent;
      totalLate += sr.classesLate;
      totalExcused += sr.classesExcused;
      if (sr.isShortage) {
        shortageSubjectsCount += 1;
      }
    });

    const aggregatePercentage = totalHeld > 0 ? Math.round((totalAttended / totalHeld) * 1000) / 10 : 0;
    let aggregateStatus: 'Eligible' | 'Condonation' | 'Shortage' | 'No Classes' = 'No Classes';

    if (totalHeld > 0) {
      if (aggregatePercentage >= 85) aggregateStatus = 'Eligible';
      else if (aggregatePercentage >= 75) aggregateStatus = 'Condonation';
      else aggregateStatus = 'Shortage';
    }

    // Classes needed across aggregate
    let neededFor75 = 0;
    if (totalHeld > 0 && aggregatePercentage < 75) {
      neededFor75 = Math.max(0, Math.ceil((0.75 * totalHeld - totalAttended) / 0.25));
    }

    return {
      totalHeld,
      totalAttended,
      totalAbsent,
      totalLate,
      totalExcused,
      aggregatePercentage,
      aggregateStatus,
      shortageSubjectsCount,
      neededFor75
    };
  }, [subjectReports]);

  // Monthly breakdown calculation
  const monthlySummary = useMemo(() => {
    if (!activeStudent) return null;
    return calculateMonthlyStudentAttendance(activeStudent, sessions, {
      year: selectedYear,
      month: selectedMonth,
      subjectId: monthlySubjectFilter
    });
  }, [activeStudent, sessions, selectedYear, selectedMonth, monthlySubjectFilter]);

  const handlePrintSlip = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0B192C] to-slate-900 text-white p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-sm space-y-2">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
              <BookOpen className="w-5 h-5 text-amber-400" />
            </span>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-white tracking-wide">
              Subject-Wise Attendance Reports & Verification
            </h2>
          </div>
          {activeStudent && (
            <button
              type="button"
              onClick={handlePrintSlip}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-white border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Transcript</span>
            </button>
          )}
        </div>
        <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
          Detailed per-subject calculation applying the standard formula <strong>(Classes Attended / Eligible Classes Held) × 100</strong>. Includes statutory VTU 75% examination eligibility alerts, classes needed to reach 75%, and GPS verification records.
        </p>
      </div>

      {/* Student Identification / Access Control Card */}
      {isLockedToSelf && lockedStudent ? (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              <Lock className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-serif text-sm font-bold text-slate-900">
                Personal Attendance Transcript Locked to {lockedStudent.usn}
              </h3>
              <p className="text-xs text-slate-500">
                Showing verified course attendance records exclusively for your signed-in student profile.
              </p>
            </div>
          </div>
          <Link
            to="/student/dashboard"
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>My Student Dashboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : isAdmin ? (
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-blue-900" />
              <span>Faculty / Admin Student Transcript Lookup</span>
            </h3>
            {activeStudent && (
              <span className="text-[11px] font-mono font-bold text-emerald-800">
                ACTIVE RECORD
              </span>
            )}
          </div>

          <form onSubmit={handleSearchStudent} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 text-xs">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Enter University Seat Number (USN) *
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={usnInput}
                  onChange={(e) => setUsnInput(e.target.value)}
                  placeholder="e.g. 3KC22CS001"
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono uppercase font-bold text-slate-900 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-900"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0"
            >
              Generate Subject Report
            </button>
          </form>

          {searchFeedback && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{searchFeedback}</span>
            </div>
          )}

          {/* Quick Sample Students Chips (Faculty/Admin Only) */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 text-[11px]">Quick Student Lookup:</span>
            {students.slice(0, 5).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSelectQuickStudent(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors border ${
                  activeStudent?.id === st.id
                    ? 'bg-blue-950 text-white border-blue-950 font-bold'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {st.usn} ({st.name.split(' ')[0]})
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4 max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#0B192C] text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Sign In to View Personal Attendance Transcripts
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Student attendance records are private. Sign in with your own University Seat Number (USN) to inspect your subject-wise percentages and VTU 75% eligibility, or sign in as Faculty/Admin to audit class records.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to="/student/login?redirect=/attendance/reports"
              className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
            >
              <GraduationCap className="w-4 h-4 text-amber-400" />
              <span>Student USN Login</span>
            </Link>
            <Link
              to="/admin/login"
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Faculty / Admin Login</span>
            </Link>
          </div>
        </div>
      )}

      {/* Student Details & Summary Cards */}
      {activeStudent && overallMetrics && (
        <>
          {/* Student Profile Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-serif text-lg font-bold text-slate-900">
                  {activeStudent.name}
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-mono mt-0.5">
                  <span className="text-blue-900 font-bold">USN: {activeStudent.usn}</span>
                  <span>·</span>
                  <span>{activeStudent.departmentCode} Engineering</span>
                  <span>·</span>
                  <span>Semester {activeStudent.semester} (Section {activeStudent.section})</span>
                </div>
              </div>

              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider font-mono border ${
                overallMetrics.aggregateStatus === 'Eligible'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : overallMetrics.aggregateStatus === 'Condonation'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}>
                {overallMetrics.aggregateStatus} ({overallMetrics.aggregatePercentage}%)
              </span>
            </div>

            {/* 4 Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-slate-500 text-[11px] font-semibold">Eligible Classes Held</span>
                <div className="font-serif text-2xl font-bold text-slate-900 font-mono">
                  {overallMetrics.totalHeld}
                </div>
                <p className="text-[10px] text-slate-400">Total lectures scheduled</p>
              </div>

              <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200 space-y-1">
                <span className="text-emerald-900 text-[11px] font-semibold">Classes Attended</span>
                <div className="font-serif text-2xl font-bold text-emerald-800 font-mono">
                  {overallMetrics.totalAttended}
                </div>
                <p className="text-[10px] text-emerald-700">Present in class</p>
              </div>

              <div className="p-3.5 bg-rose-50/70 rounded-xl border border-rose-200 space-y-1">
                <span className="text-rose-900 text-[11px] font-semibold">Classes Absent</span>
                <div className="font-serif text-2xl font-bold text-rose-800 font-mono">
                  {overallMetrics.totalAbsent}
                </div>
                <p className="text-[10px] text-rose-700">Non-attended lectures</p>
              </div>

              <div className="p-3.5 bg-amber-50/70 rounded-xl border border-amber-200 space-y-1">
                <span className="text-amber-900 text-[11px] font-semibold">Shortage Alert</span>
                <div className="font-serif text-2xl font-bold text-amber-800 font-mono">
                  {overallMetrics.shortageSubjectsCount}
                </div>
                <p className="text-[10px] text-amber-700">
                  {overallMetrics.shortageSubjectsCount > 0 
                    ? `Courses < 75% threshold` 
                    : 'All courses meet 75%'}
                </p>
              </div>
            </div>

            {/* Shortage Advisory Notice */}
            {overallMetrics.neededFor75 > 0 ? (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-950 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <strong className="block font-bold">VTU Statutory Examination Shortage Warning</strong>
                  <p className="text-[11px] text-rose-800 leading-relaxed">
                    Aggregate attendance is currently <strong>{overallMetrics.aggregatePercentage}%</strong> (below the university mandate of 75%). You must attend the next <strong>{overallMetrics.neededFor75} consecutive class{overallMetrics.neededFor75 > 1 ? 'es' : ''}</strong> without absence to regain examination seating eligibility.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Examination Eligibility Met:</strong> Your aggregate attendance ({overallMetrics.aggregatePercentage}%) qualifies for unconditioned semester end examination registration.
                </span>
              </div>
            )}
          </div>

          {/* Subject-Wise Attendance Breakdown Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <h3 className="font-serif text-sm font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-600" />
                <span>Course-Wise Academic Performance & Percentage Register</span>
              </h3>
              <span className="text-[11px] text-slate-500 font-mono">
                Click any subject row to inspect date-wise lecture records & GPS details
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-mono">Course Code</th>
                    <th className="py-3 px-4">Subject Name</th>
                    <th className="py-3 px-4 text-center">Held</th>
                    <th className="py-3 px-4 text-center">Attended</th>
                    <th className="py-3 px-4 text-center">Absent</th>
                    <th className="py-3 px-4 text-center">Late / Exc</th>
                    <th className="py-3 px-4 text-center">Attendance %</th>
                    <th className="py-3 px-4 text-center">VTU Status</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjectReports.map((sr) => {
                    const isExpanded = expandedSubjectId === sr.subjectId;
                    return (
                      <React.Fragment key={sr.subjectId}>
                        <tr 
                          onClick={() => setExpandedSubjectId(isExpanded ? null : sr.subjectId)}
                          className={`cursor-pointer transition-colors ${
                            isExpanded ? 'bg-amber-50/40' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="py-3.5 px-4 font-mono font-bold text-blue-900">
                            {sr.subjectCode}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-slate-900 block">{sr.subjectName}</span>
                            {sr.classesNeededFor75 > 0 && (
                              <span className="text-[10px] text-rose-700 font-semibold block mt-0.5">
                                Needs {sr.classesNeededFor75} upcoming classes for 75%
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono font-semibold">
                            {sr.classesHeld}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono font-bold text-emerald-800">
                            {sr.classesAttended}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono font-bold text-rose-700">
                            {sr.classesAbsent}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono text-slate-500">
                            {sr.classesLate + sr.classesExcused}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="font-mono font-bold text-sm text-slate-900">
                              {sr.percentage}%
                            </span>
                            <span className="block text-[9px] text-slate-400 font-mono">
                              ({sr.classesAttended}/{sr.classesHeld})
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              sr.eligibilityStatus === 'Eligible'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : sr.eligibilityStatus === 'Condonation'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : sr.eligibilityStatus === 'Shortage'
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}>
                              {sr.eligibilityStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedSubjectId(isExpanded ? null : sr.subjectId);
                              }}
                              aria-expanded={isExpanded}
                              className="text-slate-400 hover:text-slate-700 p-1"
                              aria-label="Toggle sessions detail"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4 text-amber-600" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </td>
                        </tr>

                        {/* Expanded Lecture Sessions Details */}
                        {isExpanded && (
                          <tr className="bg-slate-50/90 border-t border-b border-amber-200/50">
                            <td colSpan={9} className="p-4 sm:p-5">
                              <div className="space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                  <h4 className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-blue-900" />
                                    <span>Recorded Lecture Sessions for {sr.subjectCode} ({sr.recentSessions.length} total)</span>
                                  </h4>
                                  <span className="text-[11px] text-slate-500 font-mono">
                                    Formula: (Attended {sr.classesAttended} / Held {sr.classesHeld}) × 100 = <strong>{sr.percentage}%</strong>
                                  </span>
                                </div>

                                {sr.recentSessions.length > 0 ? (
                                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white max-h-72 overflow-y-auto">
                                    {sr.recentSessions.map((sess, idx) => (
                                      <div key={idx} className="p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 hover:bg-slate-50 text-xs">
                                        <div className="space-y-0.5">
                                          <div className="flex items-center gap-2">
                                            <span className="font-semibold text-slate-900">{sess.date}</span>
                                            <span className="text-[11px] text-slate-500 font-mono">({sess.slotOrHour})</span>
                                            {sess.method === 'automatic_gps' ? (
                                              <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                                <MapPin className="w-2.5 h-2.5" />
                                                <span>GPS Verified</span>
                                              </span>
                                            ) : (
                                              <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded">
                                                <span>Manual Roll Call</span>
                                              </span>
                                            )}
                                          </div>

                                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                            {sess.recordedBy && (
                                              <span>Teacher: <strong>{sess.recordedBy}</strong></span>
                                            )}
                                            {sess.distanceMeters !== undefined && (
                                              <span>Distance: <strong>{sess.distanceMeters}m</strong> (±{sess.locationAccuracyMeters ?? 0}m)</span>
                                            )}
                                            {sess.remarks && (
                                              <span className="italic">Note: "{sess.remarks}"</span>
                                            )}
                                            {sess.correctionReason && (
                                              <span className="text-amber-800 font-medium">Correction: {sess.correctionReason}</span>
                                            )}
                                          </div>
                                        </div>

                                        <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase shrink-0 font-mono ${
                                          sess.status === 'present'
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : sess.status === 'absent'
                                            ? 'bg-rose-100 text-rose-800'
                                            : sess.status === 'late'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-indigo-100 text-indigo-800'
                                        }`}>
                                          {sess.status}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="p-4 text-center text-slate-400 bg-white rounded-xl border border-dashed border-slate-200">
                                    No recorded lecture sessions found for this course yet.
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {!activeStudent && isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h4 className="font-serif text-base font-bold text-slate-900">
            Enter a Student USN Above to View Course Reports
          </h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Type any registered university seat number or select a student above to inspect subject-wise calculations, lecture attendance percentages, and VTU examination eligibility.
          </p>
        </div>
      )}

    </div>
  );
};
