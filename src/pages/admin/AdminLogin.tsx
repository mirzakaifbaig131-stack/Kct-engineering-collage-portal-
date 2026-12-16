import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';
import { Emblem } from '../../components/common/Emblem.tsx';
import {
  Lock,
  AlertCircle,
  ArrowLeft,
  UserCheck,
  ShieldCheck,
  Eye,
  EyeOff,
  KeyRound
} from 'lucide-react';

export const AdminLogin: React.FC = () => {
  const {
    currentUser,
    isAdmin,
    isLoading,
    authError,
    needsAdminSetup,
    adminApiUnavailable,
    signInAdminWithPassword,
    setupAdminPassword,
    signOut,
    clearError
  } = useAuth();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const redirectTarget =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/admin';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // If already authorized admin, allow direct entry
  if (currentUser && isAdmin) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center space-y-6 shadow-xl">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
            <UserCheck className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 font-serif">
              Administrator Session Active
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Signed in as <strong>{currentUser.displayName || 'College Administrator'}</strong>
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate(redirectTarget, { replace: true })}
              className="w-full py-3 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors"
            >
              {redirectTarget === '/admin' ? 'Enter Admin Dashboard' : 'Continue to Requested Page'}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full py-2.5 text-xs text-slate-600 hover:text-red-700 font-medium"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);

    if (!password.trim()) {
      setLocalError('Please enter the administrator password.');
      return;
    }

    if (needsAdminSetup) {
      if (password.trim().length < 6) {
        setLocalError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match. Please re-enter.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = needsAdminSetup
        ? await setupAdminPassword(password)
        : await signInAdminWithPassword(password);

      if (result.success) {
        setPassword('');
        setConfirmPassword('');
        navigate(redirectTarget, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="flex justify-center">
          <Emblem size={56} />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
          K.C.T. Engineering College
        </h1>
        <p className="text-xs text-slate-400">
          Administrative Content &amp; Attendance Management Portal
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-2xl shadow-xl border border-slate-200 space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-lg font-bold text-slate-900 font-serif flex items-center justify-center gap-2">
              <Lock className="w-4 h-4 text-blue-900" />
              <span>{needsAdminSetup ? 'Set Administrator Password' : 'Administrator Sign In'}</span>
            </h2>
            <p className="text-xs text-slate-500">
              {needsAdminSetup
                ? 'First-time setup: create the administrator password to protect this portal.'
                : 'Enter the administrator password to manage attendance, notices, and college records.'}
            </p>
          </div>

          {adminApiUnavailable && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                The server login endpoint did not respond. If you deployed to Vercel, make sure the latest code (including <strong>api/index.mjs</strong> and <strong>vercel.json</strong>) is deployed and <strong>ADMIN_PASSWORD</strong> is added under Project Settings &rarr; Environment Variables.
              </span>
            </div>
          )}

          {!adminApiUnavailable && needsAdminSetup && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                No administrator password is saved on this server yet. Enter your chosen password below to lock Admin access immediately. For permanent persistence across restarts and Vercel deployments, also save <strong>ADMIN_PASSWORD</strong> in your Environment Variables / Secrets.
              </span>
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {needsAdminSetup ? 'Create Admin Password' : 'Admin Password'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localError) setLocalError(null);
                    if (authError) clearError();
                  }}
                  autoComplete={needsAdminSetup ? 'new-password' : 'current-password'}
                  placeholder="Enter administrator password"
                  required
                  disabled={submitting || isLoading}
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {needsAdminSetup && (
              <div>
                <label htmlFor="admin-password-confirm" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Admin Password
                </label>
                <input
                  id="admin-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  autoComplete="new-password"
                  placeholder="Re-enter administrator password"
                  required
                  disabled={submitting || isLoading}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-900"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isLoading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-[#0B192C] hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors shadow-xs disabled:opacity-50"
            >
              <Lock className="w-4 h-4 text-amber-400" />
              <span>
                {submitting
                  ? 'Verifying Password...'
                  : needsAdminSetup
                  ? 'Save Password & Enter Admin Portal'
                  : 'Sign In to Admin Portal'}
              </span>
            </button>
          </form>

          <div className="text-center pt-2 border-t border-slate-100">
            <Link
              to="/"
              className="text-xs text-blue-900 hover:text-blue-700 font-semibold inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Public College Portal</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
