import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { LocalDataService } from '../services/localStorageData.ts';
import { getStudentVerificationPin } from '../utils/attendance.ts';
import { Emblem } from '../components/common/Emblem.tsx';
import {
  GraduationCap,
  ShieldCheck,
  Lock,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  UserCheck,
  KeyRound
} from 'lucide-react';

function getSafeRedirectPath(raw: string | null): string {
  if (!raw) return '/student/dashboard';
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  return '/student/dashboard';
}

export const StudentLogin: React.FC = () => {
  const { isStudent, studentUser, signInStudentByUsn, clearError } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = getSafeRedirectPath(searchParams.get('redirect'));

  const [usn, setUsn] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Sample active students from the roster for instant testing/verification
  const sampleStudents = useMemo(() => {
    const all = LocalDataService.getStudents().filter((s) => s.isActive !== false);
    const preferredUsns = ['3KC22CS001', '3KC22CS002', '3KC22EC001', '3KC22ME001'];
    const picked = preferredUsns
      .map((code) => all.find((s) => s.usn.toUpperCase() === code))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    return picked.length >= 2 ? picked : all.slice(0, 4);
  }, []);

  useEffect(() => {
    if (isStudent && studentUser) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isStudent, studentUser, navigate, redirectTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();
    setSubmitting(true);

    try {
      const result = await signInStudentByUsn(usn, pin);
      if (result.success) {
        navigate(redirectTarget, { replace: true });
      } else {
        setLocalError(result.error || 'Unable to sign in. Please verify your USN and PIN.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemoStudent = (sampleUsn: string, samplePin: string) => {
    setUsn(sampleUsn);
    setPin(samplePin);
    setLocalError(null);
  };

  return (
    <div className="min-h-screen bg-[#0B192C] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-4xl w-full mx-auto space-y-6">
        {/* Top Return Link */}
        <div className="flex items-center justify-between text-xs text-slate-400">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to K.C.T. Engineering College Home</span>
          </Link>
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 text-amber-400 hover:text-amber-300 font-medium transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Faculty / Admin Login</span>
          </Link>
        </div>

        {/* Main Split Authentication Surface */}
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-800">
          {/* Left Panel: Institutional Identity & Anti-Proxy Policy */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#0F233F] via-[#0B192C] to-[#081220] text-white p-7 sm:p-8 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-slate-800">
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <Emblem size={44} className="shrink-0" />
                <div>
                  <span className="block font-serif text-lg font-bold tracking-tight text-white">
                    K.C.T. Engineering College
                  </span>
                  <span className="block text-[11px] text-amber-400 tracking-wide">
                    Student Academic Portal · Kalaburagi
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-400">
                  VTU Affiliated · Own-ID Verification
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold leading-tight text-white">
                  Sign in with your University Seat Number
                </h1>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Access your personalized attendance dashboard, mark classroom GPS attendance strictly under your own Student ID, and track your VTU 75% examination eligibility.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-800/90 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-700/80 space-y-2">
                <div className="flex items-center gap-2 text-amber-300 font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Strict Own-ID Attendance Policy</span>
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Attendance submission is permanently locked to your signed-in USN.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>One device cannot submit attendance for another student in the same lecture.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>View your subject-wise percentages and E-Library study materials in one place.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Right Panel: USN + Verification PIN Form */}
          <div className="lg:col-span-7 p-7 sm:p-9 space-y-6 bg-white">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-blue-950">
                <GraduationCap className="w-5 h-5 text-amber-600" />
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Student USN Sign In
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Enter your registered VTU University Seat Number and 4-digit Verification PIN.
              </p>
            </div>

            {localError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{localError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="student-usn"
                  className="block text-xs font-bold text-slate-800 mb-1.5"
                >
                  University Seat Number (USN) *
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="student-usn"
                    type="text"
                    required
                    autoComplete="username"
                    value={usn}
                    onChange={(e) => setUsn(e.target.value.toUpperCase())}
                    placeholder="e.g. 3KC22CS001"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold uppercase tracking-wider text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="student-pin"
                    className="block text-xs font-bold text-slate-800"
                  >
                    4-Digit Verification PIN *
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Last 4 digits of registered mobile
                  </span>
                </div>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="student-pin"
                    type={showPin ? 'text' : 'password'}
                    required
                    maxLength={8}
                    autoComplete="current-password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="e.g. 0001"
                    className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold tracking-widest text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    aria-label={showPin ? 'Hide verification PIN' : 'Show verification PIN'}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 bg-[#0B192C] hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <span>{submitting ? 'Verifying Student Identity...' : 'Sign In to Student Portal'}</span>
                <ArrowRight className="w-4 h-4 text-amber-400" />
              </button>
            </form>

            {/* Quick Registered Student Directory for Instant Testing */}
            {sampleStudents.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">
                    Registered Sample Students (Click to Auto-Fill)
                  </span>
                  <span className="font-mono">USN · PIN</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sampleStudents.map((st) => {
                    const stPin = getStudentVerificationPin(st);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleFillDemoStudent(st.usn, stPin)}
                        className="p-2.5 rounded-xl bg-slate-50 hover:bg-amber-50/60 border border-slate-200 hover:border-amber-400 text-left transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-blue-950">
                            {st.usn}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-slate-600">
                            PIN: {stPin}
                          </span>
                        </div>
                        <span className="block text-[11px] text-slate-600 truncate mt-0.5">
                          {st.name} · {st.departmentCode} Sem {st.semester}{st.section}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
