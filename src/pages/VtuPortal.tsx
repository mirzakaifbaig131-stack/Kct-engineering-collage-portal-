import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { LocalDataService } from '../services/localStorageData.ts';
import { VtuResultsService } from '../services/vtuResultsService.ts';
import {
  OFFICIAL_VTU_SERVICES,
  calculateVtuCgpa,
  calculateVtuSgpa,
  evaluateVtuSubject
} from '../utils/vtu.ts';
import { formatUsn, validateUsn } from '../utils/attendance.ts';
import type { VtuResultRecord, VtuScheme } from '../types/index.ts';
import {
  ExternalLink,
  Award,
  Calculator,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Info,
  Lock,
  Printer,
  Search,
  Plus,
  Trash2,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

type VtuTab = 'official' | 'records' | 'calculator';

interface CalcRow {
  id: string;
  subjectCode: string;
  subjectName: string;
  internalMarks: number;
  externalMarks: number;
  credits: number;
}

export const VtuPortal: React.FC = () => {
  const { isStudent, studentUser, isAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as VtuTab) || 'official';
  const [activeTab, setActiveTab] = useState<VtuTab>(
    ['official', 'records', 'calculator'].includes(initialTab) ? initialTab : 'official'
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab') as VtuTab | null;
    const nextTab: VtuTab =
      paramTab && ['official', 'records', 'calculator'].includes(paramTab)
        ? paramTab
        : 'official';
    setActiveTab((prev) => (prev === nextTab ? prev : nextTab));
  }, [searchParams]);

  // College-Verified Results state
  const [resultRecords, setResultRecords] = useState<VtuResultRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [adminSearchUsn, setAdminSearchUsn] = useState('');
  const [adminSearchError, setAdminSearchError] = useState<string | null>(null);

  // SGPA & CGPA Calculator state
  const [scheme, setScheme] = useState<VtuScheme>('2022');
  const [calcMode, setCalcMode] = useState<'sgpa' | 'cgpa'>('sgpa');
  const [calcRows, setCalcRows] = useState<CalcRow[]>(() => {
    const subs = LocalDataService.getSubjects();
    const targetDept = studentUser?.departmentCode || 'CSE';
    const targetSem = studentUser?.semester || 5;
    const matched = subs.filter((s) => s.departmentCode === targetDept && s.semester === targetSem).slice(0, 6);
    if (matched.length > 0) {
      return matched.map((s, idx) => ({
        id: `row-${idx}`,
        subjectCode: s.code,
        subjectName: s.name,
        internalMarks: 42,
        externalMarks: 38,
        credits: s.credits || 3
      }));
    }
    return [
      { id: 'row-1', subjectCode: 'BCS501', subjectName: 'Software Engineering & Project Management', internalMarks: 44, externalMarks: 39, credits: 3 },
      { id: 'row-2', subjectCode: 'BCS502', subjectName: 'Computer Networks', internalMarks: 42, externalMarks: 37, credits: 4 },
      { id: 'row-3', subjectCode: 'BCS503', subjectName: 'Theory of Computation', internalMarks: 40, externalMarks: 36, credits: 4 },
      { id: 'row-4', subjectCode: 'BCSL504', subjectName: 'Web Technology Lab', internalMarks: 47, externalMarks: 44, credits: 1 }
    ];
  });
  const [cgpaSemesters, setCgpaSemesters] = useState<
    { id: string; semester: number; sgpa: string; credits: string }[]
  >([
    { id: 'cg-1', semester: 1, sgpa: '8.20', credits: '20' },
    { id: 'cg-2', semester: 2, sgpa: '8.45', credits: '20' },
    { id: 'cg-3', semester: 3, sgpa: '8.10', credits: '21' },
    { id: 'cg-4', semester: 4, sgpa: '8.55', credits: '21' }
  ]);

  const handleTabSwitch = (tab: VtuTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  // Load verified results for logged-in student (or all for admin)
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (isStudent && studentUser && !isAdmin) {
        setLoadingRecords(true);
        const list = await VtuResultsService.fetchResultsByUsn(studentUser.usn);
        if (active) {
          setResultRecords(list);
          setLoadingRecords(false);
        }
      } else if (isAdmin) {
        setLoadingRecords(true);
        const all = await VtuResultsService.fetchAllResults();
        if (active) {
          setResultRecords(all);
          setLoadingRecords(false);
        }
      } else {
        setResultRecords([]);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [isStudent, studentUser, isAdmin]);

  const handleAdminUsnLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminSearchError(null);
    const clean = formatUsn(adminSearchUsn);
    if (!clean) {
      const all = await VtuResultsService.fetchAllResults();
      setResultRecords(all);
      return;
    }
    if (!validateUsn(clean)) {
      setAdminSearchError('Enter a valid VTU USN (e.g., 3KC22CS001).');
      return;
    }
    setLoadingRecords(true);
    const found = await VtuResultsService.fetchResultsByUsn(clean);
    setResultRecords(found);
    setLoadingRecords(false);
    if (found.length === 0) {
      setAdminSearchError(`No college-published result records found for ${clean}. Publish or import results from Admin Portal.`);
    }
  };

  // Evaluated calculator metrics
  const evaluatedCalcSubjects = useMemo(() => {
    return calcRows.map((r) => evaluateVtuSubject(r));
  }, [calcRows]);

  const sgpaMetrics = useMemo(() => {
    return calculateVtuSgpa(evaluatedCalcSubjects, scheme);
  }, [evaluatedCalcSubjects, scheme]);

  const cgpaMetrics = useMemo(() => {
    return calculateVtuCgpa(
      cgpaSemesters.map((s) => ({
        sgpa: Number(s.sgpa) || 0,
        credits: Number(s.credits) || 0
      })),
      scheme
    );
  }, [cgpaSemesters, scheme]);

  const updateCalcRow = (id: string, field: keyof CalcRow, value: string | number) => {
    setCalcRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const addCalcRow = () => {
    setCalcRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}`,
        subjectCode: `BCS50${prev.length + 1}`,
        subjectName: 'Course Subject',
        internalMarks: 40,
        externalMarks: 35,
        credits: 3
      }
    ]);
  };

  const removeCalcRow = (id: string) => {
    setCalcRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 text-slate-800">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Institutional Header */}
        <section className="bg-[#0B192C] text-white rounded-2xl p-6 sm:p-8 shadow-lg border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-medium">
              <Award className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Visvesvaraya Technological University (VTU), Belagavi</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300">K.C.T. Engineering College Hub</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {isStudent && studentUser ? (
                <Link
                  to="/student/dashboard"
                  className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#0B192C] rounded-lg font-bold inline-flex items-center gap-1.5"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{studentUser.usn} · Dashboard</span>
                </Link>
              ) : isAdmin ? (
                <Link
                  to="/admin?tab=vtu"
                  className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg font-semibold inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Publish / Upload VTU Results</span>
                </Link>
              ) : (
                <Link
                  to="/student/login?redirect=/vtu?tab=records"
                  className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#0B192C] rounded-lg font-bold inline-flex items-center gap-1.5"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Student USN Login</span>
                </Link>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
              VTU Results, Official Portals &amp; SGPA Hub
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Check VTU results and compare scores with friends, access official VTU Belagavi portals, view college-published semester marks cards, and calculate CBCS SGPA/CGPA accurately.
            </p>
          </div>

          {/* Honest Technical Transparency Note */}
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs text-slate-300 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-white">About Live VTU Database Access:</strong> VTU Belagavi does not offer a public third-party API and protects <span className="font-mono text-amber-300">results.vtu.ac.in</span> with live CAPTCHA verification. Use <strong>Check Result &amp; Compare with Friends</strong> or the official VTU portal links below for live checks, and view <strong>College-Verified Results</strong> published here by the K.C.T. Examination Cell.
            </p>
          </div>
        </section>

        {/* Segmented Tab Switcher */}
        <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max text-xs font-bold">
            <button
              type="button"
              onClick={() => handleTabSwitch('official')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'official'
                  ? 'bg-[#0B192C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ExternalLink className={`w-4 h-4 ${activeTab === 'official' ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>Official VTU Live Portals</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabSwitch('records')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'records'
                  ? 'bg-[#0B192C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className={`w-4 h-4 ${activeTab === 'records' ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>College-Verified Results &amp; Marks</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabSwitch('calculator')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'calculator'
                  ? 'bg-[#0B192C] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Calculator className={`w-4 h-4 ${activeTab === 'calculator' ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>VTU SGPA &amp; CGPA Calculator</span>
            </button>
          </div>
        </div>

        {/* ============================================================= */}
        {/* TAB 1: OFFICIAL VTU LIVE PORTALS + 1-CLICK USN LAUNCHER */}
        {/* ============================================================= */}
        {activeTab === 'official' && (
          <div className="space-y-6">
            {/* Direct VTU Results & Previous Year / Model Papers Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Card 1: VTU Results & Friend Comparison */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-amber-700">
                        VTU Results &amp; Friend Comparison
                      </p>
                      <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                        Check VTU Exam Results &amp; Compare with Friends
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                      vtulife.in/vtu-results
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Open <span className="font-mono text-slate-800">vtulife.in/vtu-results</span> to check your latest VTU semester result and compare SGPA and subject marks with friends, or view your college-published marks card.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <a
                    href="https://www.vtulife.in/vtu-results"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>Check Result &amp; Compare with Friends</span>
                    <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                  </a>

                  <button
                    type="button"
                    onClick={() => handleTabSwitch('records')}
                    className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-semibold text-xs rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <span>View College Marks Card</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Card 2: Previous Year & Model Question Papers (VTUGo) */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-wider font-bold text-emerald-700">
                        Exam Preparation Archive
                      </p>
                      <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                        Previous Year &amp; Model Question Papers
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                      vtugo.in
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Browse and download VTU previous year university question papers, model question papers, and branch-wise exam sets for CSE, ECE, ME, CE, and First Year on <span className="font-mono text-slate-800">vtugo.in</span>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <a
                    href="https://vtugo.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>Open Previous Year &amp; Model Papers</span>
                    <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                  </a>

                  <Link
                    to="/library"
                    className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-semibold text-xs rounded-xl transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-blue-900" />
                    <span>College E-Library</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Verified Official VTU Services Directory */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {OFFICIAL_VTU_SERVICES.map((service) => (
                <a
                  key={service.id}
                  href={service.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group bg-white p-5 rounded-2xl border border-slate-200 hover:border-amber-500 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="font-bold uppercase text-amber-700">{service.category}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-950 transition-colors" />
                    </div>
                    <h3 className="font-serif text-base font-bold text-slate-900 group-hover:text-blue-950 transition-colors">
                      {service.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {service.description}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span className="truncate">{service.hostLabel}</span>
                    <span className="font-sans font-semibold text-blue-950 group-hover:text-amber-700 shrink-0">
                      Open Portal
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 2: COLLEGE-VERIFIED RESULTS & CIE MARKS (FIRESTORE) */}
        {/* ============================================================= */}
        {activeTab === 'records' && (
          <div className="space-y-6">
            {!isStudent && !isAdmin ? (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center space-y-4 max-w-2xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-[#0B192C] text-amber-400 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Student USN Login Required to View Marks Cards
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  College-verified semester marks and CIE internal records are private. Sign in with your own USN to view and print your personal result cards, or sign in as Admin to upload official VTU CSV result sheets.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    to="/student/login?redirect=/vtu?tab=records"
                    className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                  >
                    <GraduationCap className="w-4 h-4 text-amber-400" />
                    <span>Sign In with Student USN</span>
                  </Link>
                  <Link
                    to="/admin/login?redirect=/vtu?tab=records"
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Faculty / Exam Cell Login</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {/* Admin Search & Publish Bar OR Student Locked Notice */}
                {isAdmin ? (
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-serif text-base font-bold text-slate-900">
                          Examination Cell Result Lookup (Firebase Firestore)
                        </h2>
                        <p className="text-xs text-slate-500">
                          Search any student&apos;s published result by USN or upload official VTU CSV sheets in Admin Portal.
                        </p>
                      </div>
                      <Link
                        to="/admin?tab=vtu"
                        className="px-4 py-2 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
                        <span>Manage / Upload CSV Results</span>
                      </Link>
                    </div>

                    <form onSubmit={handleAdminUsnLookup} className="flex flex-col sm:flex-row gap-2.5 text-xs">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={adminSearchUsn}
                          onChange={(e) => setAdminSearchUsn(e.target.value.toUpperCase())}
                          placeholder="Filter by USN (e.g. 3KC22CS001) or leave blank for all..."
                          className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold uppercase text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white font-semibold rounded-xl"
                      >
                        Search Records
                      </button>
                    </form>

                    {adminSearchError && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>{adminSearchError}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
                        <Lock className="w-4 h-4" />
                      </span>
                      <div>
                        <h2 className="font-serif text-sm font-bold text-slate-900">
                          Marks Cards Locked to Your Student USN ({studentUser?.usn})
                        </h2>
                        <p className="text-xs text-slate-500">
                          Showing college-verified VTU semester results &amp; CIE marks published by K.C.T. Examination Cell.
                        </p>
                      </div>
                    </div>
                    {resultRecords.length > 0 && (
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Marks Card</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Results List */}
                {loadingRecords ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                    Loading semester result records...
                  </div>
                ) : resultRecords.length > 0 ? (
                  <div className="space-y-6">
                    {resultRecords.map((rec) => (
                      <article
                        key={rec.id}
                        className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                      >
                        <div className="p-5 sm:p-6 bg-slate-50 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-blue-950">
                              Semester {rec.semester} · {rec.examSession} · VTU {rec.scheme} Scheme
                            </p>
                            <h3 className="font-serif text-lg font-bold text-slate-900">
                              {rec.studentName} <span className="font-mono text-sm text-blue-900">({rec.usn})</span>
                            </h3>
                            <p className="text-xs text-slate-500">
                              Department: {rec.departmentCode} · Published by {rec.publishedBy}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-right">
                            <div>
                              <span className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                                SGPA
                              </span>
                              <span className="font-mono text-2xl font-bold text-[#0B192C] tabular-nums">
                                {rec.sgpa.toFixed(2)}
                              </span>
                            </div>
                            <div className="h-8 w-px bg-slate-200 hidden sm:block" />
                            <div>
                              <span className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                                Equivalent %
                              </span>
                              <span className="font-mono text-xl font-bold text-emerald-800 tabular-nums">
                                {rec.percentage}%
                              </span>
                            </div>
                            <div className="h-8 w-px bg-slate-200 hidden sm:block" />
                            <div className="text-left sm:text-right">
                              <span className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                                Class Awarded
                              </span>
                              <span className="text-xs font-bold text-slate-900">
                                {rec.resultClass}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase text-[11px] tracking-wider">
                              <tr>
                                <th className="py-3 px-4 font-mono">Code</th>
                                <th className="py-3 px-4">Subject Title</th>
                                <th className="py-3 px-4 text-center">CIE (Int)</th>
                                <th className="py-3 px-4 text-center">SEE (Ext)</th>
                                <th className="py-3 px-4 text-center">Total</th>
                                <th className="py-3 px-4 text-center">Credits</th>
                                <th className="py-3 px-4 text-center">Grade</th>
                                <th className="py-3 px-4 text-center">Result</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {rec.subjects.map((sub, idx) => (
                                <tr key={`${rec.id}-${sub.subjectCode}-${idx}`} className="hover:bg-slate-50/70">
                                  <td className="py-3 px-4 font-mono font-bold text-blue-950 whitespace-nowrap">
                                    {sub.subjectCode}
                                  </td>
                                  <td className="py-3 px-4 font-medium text-slate-900">
                                    {sub.subjectName}
                                  </td>
                                  <td className="py-3 px-4 text-center font-mono tabular-nums">
                                    {sub.internalMarks}
                                  </td>
                                  <td className="py-3 px-4 text-center font-mono tabular-nums">
                                    {sub.externalMarks}
                                  </td>
                                  <td className="py-3 px-4 text-center font-mono font-bold tabular-nums text-slate-900">
                                    {sub.totalMarks}
                                  </td>
                                  <td className="py-3 px-4 text-center font-mono tabular-nums">
                                    {sub.credits}
                                  </td>
                                  <td className="py-3 px-4 text-center font-mono font-bold text-blue-950">
                                    {sub.grade} ({sub.gradePoints})
                                  </td>
                                  <td className="py-3 px-4 text-center font-mono font-bold">
                                    <span className={sub.result === 'P' ? 'text-emerald-700' : 'text-rose-700'}>
                                      {sub.result === 'P' ? 'PASS' : 'FAIL'}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {rec.sourceNote && (
                          <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
                            <span>{rec.sourceNote}</span>
                            <span className="font-mono">
                              Credits Earned: {rec.earnedCredits} / {rec.totalCredits}
                            </span>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                    <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                    <h3 className="font-serif text-base font-bold text-slate-900">
                      No College-Published Result Cards Found Yet
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Once K.C.T. Examination Cell uploads semester marks for your USN, they appear here automatically. You can also check official results directly on <span className="font-mono">results.vtu.ac.in</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('official')}
                      className="px-4 py-2 bg-[#0B192C] text-white text-xs font-semibold rounded-xl"
                    >
                      Open VTU Results &amp; Portals
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ============================================================= */}
        {/* TAB 3: OFFICIAL VTU CBCS SGPA & CGPA CALCULATOR */}
        {/* ============================================================= */}
        {activeTab === 'calculator' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-slate-900">
                    Official VTU CBCS SGPA &amp; CGPA Calculator
                  </h2>
                  <p className="text-xs text-slate-500">
                    Exact VTU credit-weighted grading scale (O=10 down to F=0) with scheme-accurate percentage conversion.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setCalcMode('sgpa')}
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        calcMode === 'sgpa' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                      }`}
                    >
                      Semester SGPA
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalcMode('cgpa')}
                      className={`px-3 py-1.5 rounded-lg font-semibold ${
                        calcMode === 'cgpa' ? 'bg-[#0B192C] text-white' : 'text-slate-600'
                      }`}
                    >
                      Multi-Sem CGPA
                    </button>
                  </div>

                  <select
                    value={scheme}
                    onChange={(e) => setScheme(e.target.value as VtuScheme)}
                    aria-label="VTU CBCS Scheme"
                    className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-semibold text-slate-800"
                  >
                    <option value="2022">2022 Scheme (GPA × 10)</option>
                    <option value="2021">2021 Scheme ((GPA - 0.75) × 10)</option>
                    <option value="2018">2018 Scheme ((GPA - 0.75) × 10)</option>
                  </select>
                </div>
              </div>

              {calcMode === 'sgpa' ? (
                <div className="space-y-5">
                  {/* Live SGPA Summary Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-semibold text-slate-500">Calculated SGPA</span>
                      <div className="font-mono text-2xl font-bold text-[#0B192C] tabular-nums mt-0.5">
                        {sgpaMetrics.sgpa.toFixed(2)}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <span className="text-[11px] font-semibold text-emerald-900">Equivalent Percentage</span>
                      <div className="font-mono text-2xl font-bold text-emerald-800 tabular-nums mt-0.5">
                        {sgpaMetrics.percentage}%
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-semibold text-slate-500">Credits Earned</span>
                      <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                        {sgpaMetrics.earnedCredits} / {sgpaMetrics.totalCredits}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200">
                      <span className="text-[11px] font-semibold text-amber-900">VTU Class Awarded</span>
                      <div className="font-serif text-sm font-bold text-amber-950 mt-1">
                        {sgpaMetrics.resultClass}
                      </div>
                    </div>
                  </div>

                  {/* Subject Input Table */}
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                        <tr>
                          <th className="py-2.5 px-3">Code</th>
                          <th className="py-2.5 px-3">Subject</th>
                          <th className="py-2.5 px-3 text-center">CIE (0-50)</th>
                          <th className="py-2.5 px-3 text-center">SEE (0-50)</th>
                          <th className="py-2.5 px-3 text-center">Credits</th>
                          <th className="py-2.5 px-3 text-center">Total / Grade</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {calcRows.map((row, idx) => {
                          const ev = evaluatedCalcSubjects[idx];
                          return (
                            <tr key={row.id}>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={row.subjectCode}
                                  onChange={(e) => updateCalcRow(row.id, 'subjectCode', e.target.value.toUpperCase())}
                                  className="w-24 px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold uppercase"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="text"
                                  value={row.subjectName}
                                  onChange={(e) => updateCalcRow(row.id, 'subjectName', e.target.value)}
                                  className="w-full min-w-[160px] px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={50}
                                  value={row.internalMarks}
                                  onChange={(e) => updateCalcRow(row.id, 'internalMarks', Number(e.target.value))}
                                  className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={60}
                                  value={row.externalMarks}
                                  onChange={(e) => updateCalcRow(row.id, 'externalMarks', Number(e.target.value))}
                                  className="w-16 px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <input
                                  type="number"
                                  min={1}
                                  max={6}
                                  value={row.credits}
                                  onChange={(e) => updateCalcRow(row.id, 'credits', Number(e.target.value))}
                                  className="w-14 px-2 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold whitespace-nowrap">
                                <span className={ev.result === 'P' ? 'text-emerald-800' : 'text-rose-700'}>
                                  {ev.totalMarks} · {ev.grade} ({ev.gradePoints})
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeCalcRow(row.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600"
                                  aria-label="Remove subject row"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={addCalcRow}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Subject Row</span>
                    </button>

                    {isStudent && resultRecords.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const latest = resultRecords[0];
                          setScheme(latest.scheme);
                          setCalcRows(
                            latest.subjects.map((sub, i) => ({
                              id: `loaded-${latest.id}-${i}`,
                              subjectCode: sub.subjectCode,
                              subjectName: sub.subjectName,
                              internalMarks: sub.internalMarks,
                              externalMarks: sub.externalMarks,
                              credits: sub.credits
                            }))
                          );
                        }}
                        className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-700" />
                        <span>Load My Sem {resultRecords[0].semester} Published Marks</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[11px] font-semibold text-slate-500">Overall CGPA</span>
                      <div className="font-mono text-2xl font-bold text-[#0B192C] tabular-nums mt-0.5">
                        {cgpaMetrics.cgpa.toFixed(2)}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                      <span className="text-[11px] font-semibold text-emerald-900">Equivalent Percentage</span>
                      <div className="font-mono text-2xl font-bold text-emerald-800 tabular-nums mt-0.5">
                        {cgpaMetrics.percentage}%
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200">
                      <span className="text-[11px] font-semibold text-amber-900">Class Awarded</span>
                      <div className="font-serif text-sm font-bold text-amber-950 mt-1">
                        {cgpaMetrics.resultClass}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {cgpaSemesters.map((item) => (
                      <div key={item.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">Semester {item.semester}</span>
                          {cgpaSemesters.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setCgpaSemesters((p) => p.filter((x) => x.id !== item.id))}
                              className="text-slate-400 hover:text-rose-600"
                              aria-label="Remove semester"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-1">SGPA</label>
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              max={10}
                              value={item.sgpa}
                              onChange={(e) =>
                                setCgpaSemesters((prev) =>
                                  prev.map((x) => (x.id === item.id ? { ...x, sgpa: e.target.value } : x))
                                )
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500 mb-1">Credits</label>
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={item.credits}
                              onChange={(e) =>
                                setCgpaSemesters((prev) =>
                                  prev.map((x) => (x.id === item.id ? { ...x, credits: e.target.value } : x))
                                )
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {cgpaSemesters.length < 8 && (
                    <button
                      type="button"
                      onClick={() =>
                        setCgpaSemesters((prev) => [
                          ...prev,
                          {
                            id: `cg-${Date.now()}`,
                            semester: prev.length + 1,
                            sgpa: '8.00',
                            credits: '20'
                          }
                        ])
                      }
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Semester {cgpaSemesters.length + 1}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
