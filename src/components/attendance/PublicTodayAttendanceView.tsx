import React, { useMemo, useState } from 'react';
import type { AttendanceSession, SmartAttendanceSession } from '../../types/index.ts';
import {
  buildTodayClassBoard,
  formatDisplayDate,
  getLocalDateKey
} from '../../utils/todayAttendance.ts';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  XCircle
} from 'lucide-react';

interface PublicTodayAttendanceViewProps {
  sessions: AttendanceSession[];
  activeSmartSessions: SmartAttendanceSession[];
  onRefresh?: () => Promise<void> | void;
  isRefreshing?: boolean;
}

const DEPARTMENTS = [
  { code: 'ALL', label: 'All Departments' },
  { code: 'CSE', label: 'CSE · Computer Science' },
  { code: 'ECE', label: 'ECE · Electronics & Comm.' },
  { code: 'ME', label: 'ME · Mechanical Engg.' },
  { code: 'CE', label: 'CE · Civil Engineering' },
  { code: 'ASH', label: 'ASH · Science & Humanities' }
];

export const PublicTodayAttendanceView: React.FC<PublicTodayAttendanceViewProps> = ({
  sessions,
  activeSmartSessions,
  onRefresh,
  isRefreshing = false
}) => {
  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [semesterFilter, setSemesterFilter] = useState<number | 'ALL'>('ALL');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [rosterFilterMode, setRosterFilterMode] = useState<'present_only' | 'all'>('present_only');

  const board = useMemo(
    () =>
      buildTodayClassBoard(sessions, activeSmartSessions, selectedDateKey, {
        departmentCode: deptFilter,
        semester: semesterFilter,
        section: sectionFilter,
        searchQuery
      }),
    [sessions, activeSmartSessions, selectedDateKey, deptFilter, semesterFilter, sectionFilter, searchQuery]
  );

  const isViewingToday = selectedDateKey === todayKey;

  return (
    <div className="space-y-6">
      {/* Read-Only Public Info Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-700">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
            <Eye className="w-3.5 h-3.5 text-emerald-600" />
            Read-Only View
          </span>
          <span>
            Showing who is <strong>Present</strong> in today&apos;s classes ({formatDisplayDate(selectedDateKey)}). No attendance can be modified on the public site.
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isViewingToday && (
            <button
              type="button"
              onClick={() => setSelectedDateKey(todayKey)}
              className="px-3 py-1.5 rounded-lg bg-[#0B192C] text-white font-semibold hover:bg-slate-800 transition-colors"
            >
              Back to Today
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isRefreshing}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Summary KPI Cards for Today */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-semibold">
              {isViewingToday ? "Today's Classes" : 'Classes Published'}
            </span>
            <Calendar className="w-4 h-4 text-blue-900" />
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {board.totalClassesHeld}
          </div>
          <p className="text-[11px] text-slate-500">Published online</p>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-emerald-900">
            <span className="text-[11px] font-semibold">Present Students</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-emerald-800 tabular-nums">
            {board.totalPresentToday}
          </div>
          <p className="text-[11px] text-emerald-700 font-medium">
            {board.totalLateToday > 0
              ? `Includes ${board.totalLateToday} late arrival${board.totalLateToday === 1 ? '' : 's'}`
              : 'Marked present in class'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-rose-900">
            <span className="text-[11px] font-semibold">Absent Students</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-rose-800 tabular-nums">
            {board.totalAbsentToday}
          </div>
          <p className="text-[11px] text-rose-700 font-medium">Marked absent today</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-semibold">Attendance Rate</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#0B192C] tabular-nums">
            {board.attendanceRate}%
          </div>
          <p className="text-[11px] text-slate-500">Across shown classes</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by Department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-900"
          >
            {DEPARTMENTS.map((d) => (
              <option key={d.code} value={d.code}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Semester"
            value={semesterFilter === 'ALL' ? 'ALL' : String(semesterFilter)}
            onChange={(e) =>
              setSemesterFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
            }
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-900"
          >
            <option value="ALL">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
              <option key={sem} value={sem}>
                Semester {sem}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Section"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-900"
          >
            <option value="ALL">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setRosterFilterMode('present_only')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                rosterFilterMode === 'present_only'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Present Only
            </button>
            <button
              type="button"
              onClick={() => setRosterFilterMode('all')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                rosterFilterMode === 'all'
                  ? 'bg-[#0B192C] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Marked
            </button>
          </div>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student name, USN, subject..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs focus:outline-hidden focus:ring-1 focus:ring-blue-900"
          />
        </div>
      </div>

      {/* Today's Class Attendance List (Read-Only) */}
      {board.classes.length > 0 ? (
        <div className="space-y-5">
          {board.classes.map((cls) => {
            const rowsToDisplay =
              rosterFilterMode === 'present_only' ? cls.presentEntries : cls.allEntries;

            return (
              <article
                key={cls.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
              >
                <div className="p-4 sm:p-5 bg-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-bold">
                        {cls.subjectCode}
                      </span>
                      <span className="text-slate-300">
                        {cls.departmentCode} · Semester {cls.semester} · Section {cls.section}
                      </span>
                      {cls.source === 'live' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-bold">
                          LIVE CLASS
                        </span>
                      )}
                    </div>
                    <h2 className="font-serif text-base sm:text-lg font-bold text-white">
                      {cls.subjectName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        {cls.slotOrHour}
                      </span>
                      {cls.classroomName && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-amber-400" />
                          {cls.classroomName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono shrink-0">
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold">
                      {cls.presentCount} Present
                    </span>
                    {cls.absentCount > 0 && (
                      <span className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200 font-semibold">
                        {cls.absentCount} Absent
                      </span>
                    )}
                  </div>
                </div>

                {rowsToDisplay.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px] tracking-wider">
                        <tr>
                          <th className="py-2.5 px-4 w-12 text-center">#</th>
                          <th className="py-2.5 px-4 font-mono w-36">USN</th>
                          <th className="py-2.5 px-4">Student Name</th>
                          <th className="py-2.5 px-4 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rowsToDisplay.map((entry, idx) => (
                          <tr key={`${cls.id}-${entry.studentId}-${entry.usn}`} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 text-center font-mono text-slate-400 text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-4 font-mono font-bold text-slate-900">
                              {entry.usn}
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-slate-800">
                              {entry.studentName}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {entry.status === 'present' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  Present
                                </span>
                              )}
                              {entry.status === 'late' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                                  Present (Late)
                                </span>
                              )}
                              {entry.status === 'absent' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                  Absent
                                </span>
                              )}
                              {entry.status === 'excused' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                                  Excused
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No students marked present in this class match your current filter.
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Calendar className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-900">
              {isViewingToday
                ? `No Class Attendance Published for Today (${formatDisplayDate(todayKey)}) Yet`
                : `No Classes Found for ${formatDisplayDate(selectedDateKey)}`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Once today&apos;s attendance is taken and hosted online, the list of students present in each class appears here automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 text-xs">
            {(deptFilter !== 'ALL' || semesterFilter !== 'ALL' || sectionFilter !== 'ALL' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setDeptFilter('ALL');
                  setSemesterFilter('ALL');
                  setSectionFilter('ALL');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition-colors"
              >
                Clear Filters
              </button>
            )}

            {isViewingToday && board.latestPublishedDate && board.latestPublishedDate !== todayKey && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(board.latestPublishedDate!)}
                className="px-4 py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-semibold transition-colors"
              >
                View Latest Published ({formatDisplayDate(board.latestPublishedDate)})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
