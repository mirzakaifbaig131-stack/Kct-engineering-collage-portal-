import React, { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { 
  Student, 
  Subject, 
  SmartAttendanceSession, 
  StudentAttendanceEntry 
} from '../../types/index.ts';
import { SmartAttendanceService } from '../../services/smartAttendanceService.ts';
import {
  AttendanceVerificationResult,
  calculateHaversineDistance
} from '../../utils/attendance.ts';
import {
  acquireDeviceGpsLocation,
  type AcquiredGpsLocation
} from '../../utils/geolocation.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  MapPin,
  Clock,
  CheckCircle2,
  Radio,
  Compass,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  GraduationCap,
  AlertTriangle,
  RotateCcw,
  HelpCircle,
  X,
  Lock,
  LogOut,
  WifiOff
} from 'lucide-react';

interface StudentJoinSmartAttendanceProps {
  students: Student[];
  subjects: Subject[];
  onAttendanceSuccess?: (entry: StudentAttendanceEntry, session: SmartAttendanceSession) => void;
}

export const StudentJoinSmartAttendance: React.FC<StudentJoinSmartAttendanceProps> = ({
  onAttendanceSuccess
}) => {
  const { studentUser, isStudent, isAdmin, deviceId, signOutStudent } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedSessionId = searchParams.get('sessionId') || '';
  const requestedCode = (searchParams.get('code') || '').trim().toUpperCase();

  // Active smart sessions
  const [activeSessions, setActiveSessions] = useState<SmartAttendanceSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>(requestedSessionId);

  // Temporary Code Input (auto-filled when scanned via classroom QR code)
  const [submittedCode, setSubmittedCode] = useState<string>(requestedCode);

  useEffect(() => {
    if (requestedCode) {
      setSubmittedCode(requestedCode);
    }
  }, [requestedCode]);

  const loginRedirectUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (requestedSessionId) params.set('sessionId', requestedSessionId);
    if (requestedCode) params.set('code', requestedCode);
    const suffix = params.toString() ? `?${params.toString()}` : '';
    return `/student/login?redirect=${encodeURIComponent(`/attendance/join${suffix}`)}`;
  }, [requestedSessionId, requestedCode]);

  // Verification state machine
  const [verifyingStatus, setVerifyingStatus] = useState<'idle' | 'gps_reading' | 'backend_verifying' | 'success' | 'error'>('idle');
  const [verificationResult, setVerificationResult] = useState<AttendanceVerificationResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<{
    entry: StudentAttendanceEntry;
    session: SmartAttendanceSession;
  } | null>(null);

  // Optional 1-tap GPS pre-check preview
  const [checkingGpsPreview, setCheckingGpsPreview] = useState(false);
  const [gpsPreview, setGpsPreview] = useState<AcquiredGpsLocation | null>(null);
  const [gpsPreviewError, setGpsPreviewError] = useState<string | null>(null);

  // Teacher manual assistance modal state
  const [teacherHelpModalOpen, setTeacherHelpModalOpen] = useState(false);

  // Real online connectivity tracking (Online GPS check-in requires internet)
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Subscribe to live smart sessions across the campus
  useEffect(() => {
    const unsubscribe = SmartAttendanceService.subscribeToActiveSessions((sessions) => {
      setActiveSessions(sessions);
    });

    return () => unsubscribe();
  }, []);

  // Relevant active sessions strictly matching the logged-in student's class
  const studentClassSessions = useMemo(() => {
    if (!studentUser) return [];
    return activeSessions.filter(
      (s) =>
        s.departmentCode === studentUser.departmentCode &&
        s.semester === studentUser.semester &&
        s.section.toUpperCase() === studentUser.section.toUpperCase()
    );
  }, [activeSessions, studentUser]);

  // Keep selected session synchronized with the student's active class sessions and requested query param
  useEffect(() => {
    if (studentClassSessions.length === 0) {
      setSelectedSessionId('');
      return;
    }
    if (
      requestedSessionId &&
      studentClassSessions.some((s) => s.id === requestedSessionId) &&
      !selectedSessionId
    ) {
      setSelectedSessionId(requestedSessionId);
      return;
    }
    if (!studentClassSessions.some((s) => s.id === selectedSessionId)) {
      const preferred =
        requestedSessionId && studentClassSessions.some((s) => s.id === requestedSessionId)
          ? requestedSessionId
          : studentClassSessions[0].id;
      setSelectedSessionId(preferred);
    }
  }, [studentClassSessions, selectedSessionId, requestedSessionId]);

  const targetSession = useMemo(() => {
    return (
      studentClassSessions.find((s) => s.id === selectedSessionId) ||
      (studentClassSessions.length > 0 ? studentClassSessions[0] : null)
    );
  }, [studentClassSessions, selectedSessionId]);

  // Check whether this logged-in student has already marked attendance in targetSession
  const alreadyMarkedEntry = useMemo(() => {
    if (!studentUser || !targetSession) return null;
    const normalizedUsn = studentUser.usn.trim().toUpperCase();
    return (
      targetSession.entries.find(
        (e) => e.studentId === studentUser.id || e.usn.trim().toUpperCase() === normalizedUsn
      ) || null
    );
  }, [studentUser, targetSession]);

  // Check whether this browser/device has already submitted attendance for another student in targetSession
  const deviceUsedByOtherStudent = useMemo(() => {
    if (!studentUser || !targetSession || !deviceId) return false;
    return targetSession.entries.some(
      (e) => e.deviceId && e.deviceId === deviceId && e.studentId !== studentUser.id
    );
  }, [studentUser, targetSession, deviceId]);

  const gpsPreviewDistance = useMemo(() => {
    if (!gpsPreview || !targetSession) return null;
    return calculateHaversineDistance(
      gpsPreview.latitude,
      gpsPreview.longitude,
      targetSession.centerLatitude,
      targetSession.centerLongitude
    );
  }, [gpsPreview, targetSession]);

  const handleCheckGpsSignal = async () => {
    setCheckingGpsPreview(true);
    setGpsPreviewError(null);
    try {
      const loc = await acquireDeviceGpsLocation();
      setGpsPreview(loc);
    } catch (err: any) {
      setGpsPreview(null);
      setGpsPreviewError(err?.message || 'Unable to acquire device GPS signal.');
    } finally {
      setCheckingGpsPreview(false);
    }
  };

  // Submit attendance strictly bound to the authenticated student's own ID, code, and GPS
  const handleVerifyAndSubmit = async () => {
    if (!isOnline) {
      setErrorMessage('You are currently offline. Online GPS Attendance requires an internet connection. Reconnect or notify your faculty for Offline Manual Attendance.');
      return;
    }

    if (!isStudent || !studentUser) {
      setErrorMessage('You must be signed in with your Student USN to submit attendance.');
      return;
    }

    if (targetSession && alreadyMarkedEntry) {
      setErrorMessage('Your attendance for this session has already been verified and recorded.');
      return;
    }

    if (targetSession && deviceUsedByOtherStudent) {
      setErrorMessage('Anti-Proxy Protection: This device has already submitted attendance for another student in this lecture session.');
      return;
    }

    const cleanCode = submittedCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setErrorMessage('Please enter the 6-digit temporary attendance code displayed on the classroom screen.');
      return;
    }

    setVerifyingStatus('gps_reading');
    setErrorMessage(null);
    setVerificationResult(null);

    try {
      // 1. Acquire live GPS (with automatic indoor network fallback)
      const loc = await acquireDeviceGpsLocation();
      setGpsPreview(loc);
      setGpsPreviewError(null);

      // 2. Resolve live session (either selected class session or direct Firestore lookup by temporary code)
      setVerifyingStatus('backend_verifying');
      let resolvedSession = targetSession;
      if (!resolvedSession) {
        resolvedSession = await SmartAttendanceService.findActiveSessionByCode(cleanCode);
      }

      if (!resolvedSession) {
        setVerifyingStatus('error');
        setErrorMessage(
          `No active live session was found for code "${cleanCode}". Confirm the 6-digit code with your teacher and ensure the session is still open.`
        );
        return;
      }

      // 3. Submit via atomic Firestore transaction with Own-ID, Code, Anti-Proxy & Geofence checks
      const result = await SmartAttendanceService.submitAttendance({
        sessionId: resolvedSession.id,
        student: studentUser,
        authenticatedStudentId: studentUser.id,
        deviceId,
        submittedCode: cleanCode,
        location: {
          latitude: loc.latitude,
          longitude: loc.longitude,
          accuracy: loc.accuracy
        }
      });

      setVerificationResult(result);

      if (result.isSuccess && result.entry) {
        setVerifyingStatus('success');
        setSuccessReceipt({
          entry: result.entry,
          session: resolvedSession
        });
        if (onAttendanceSuccess) {
          onAttendanceSuccess(result.entry, resolvedSession);
        }
      } else {
        setVerifyingStatus('error');
        setErrorMessage(result.errorReason || 'Verification check failed.');
      }
    } catch (err: any) {
      setVerifyingStatus('error');
      setErrorMessage(err?.message || 'Unable to acquire location or verify attendance. Please retry.');
    }
  };

  const handleResetForRetry = (clearCode = false) => {
    setVerifyingStatus('idle');
    setErrorMessage(null);
    setVerificationResult(null);
    if (clearCode) {
      setSubmittedCode('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0B192C] to-slate-900 text-white p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-sm space-y-2">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
            <Radio className={`w-5 h-5 ${activeSessions.length > 0 ? 'animate-pulse text-emerald-400' : 'text-amber-300'}`} />
          </span>
          <h2 className="font-serif text-lg sm:text-xl font-bold text-white tracking-wide">
            Join Live Attendance (Own Student ID + GPS)
          </h2>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
          Every student must sign in with their own University Seat Number (USN). Attendance is strictly locked to your authenticated Student ID, verified classroom GPS geofence, and single-device anti-proxy protection.
        </p>
      </div>

      {!isOnline && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5 shadow-2xs">
          <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold block">Internet Connection Required for Online GPS Check-In</strong>
            <p className="text-[11px] text-amber-900 mt-0.5">
              Your device is currently offline. Reconnect to the internet to join live temporary code sessions, or inform your teacher to mark you present via Offline Manual Attendance.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* AUTHENTICATION GATE: REQUIRE STUDENT USN LOGIN */}
      {/* ========================================================= */}
      {(!isStudent || !studentUser) && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 text-center space-y-5 max-w-2xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-[#0B192C] text-amber-400 flex items-center justify-center mx-auto shadow-sm">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-700">
              Own-ID Attendance Enforcement
            </p>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-slate-900">
              Student USN Login Required
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
              To ensure each student can only mark attendance for their own ID and prevent proxy attendance, you must sign in with your registered University Seat Number (USN) and 4-digit PIN first.
            </p>
          </div>

          {isAdmin && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs max-w-lg mx-auto">
              You are currently signed in as <strong>Faculty / Admin</strong>. Use the <strong>Automatic Attendance (Teacher)</strong> or <strong>Manual Attendance</strong> tabs to conduct sessions, or sign in with a Student USN to test student check-in.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              to={loginRedirectUrl}
              className="px-6 py-3 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-sm transition-colors inline-flex items-center gap-2"
            >
              <GraduationCap className="w-4 h-4 text-amber-400" />
              <span>Sign In with Student USN</span>
              <ArrowRight className="w-4 h-4 text-amber-400" />
            </Link>
          </div>

          <p className="text-[11px] text-slate-500">
            Active live sessions on campus right now: <strong className="font-mono text-slate-800">{activeSessions.length}</strong>
          </p>
        </div>
      )}

      {/* ========================================================= */}
      {/* SUCCESS CONFIRMATION RECEIPT */}
      {/* ========================================================= */}
      {isStudent && studentUser && verifyingStatus === 'success' && successReceipt && (
        <div className="bg-white rounded-2xl border-2 border-emerald-500 shadow-lg p-6 sm:p-8 space-y-6 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 className="w-10 h-10 text-emerald-600" />
          </div>

          <div className="space-y-1">
            <p className="text-emerald-800 font-bold text-xs uppercase tracking-wider font-mono">
              Attendance Recorded · Present · Own-ID Verified
            </p>
            <h3 className="font-serif text-2xl font-bold text-slate-900 mt-1">
              Verification Successful
            </h3>
            <p className="text-xs text-slate-500">
              Your physical presence has been authenticated under your Student ID and recorded in the course lecture register.
            </p>
          </div>

          <div className="max-w-md mx-auto p-4 bg-slate-50 rounded-xl border border-slate-200 text-left text-xs space-y-2.5 font-mono">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-slate-500 font-sans">Student Name:</span>
              <strong className="text-slate-900">{successReceipt.entry.studentName}</strong>
            </div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-slate-500 font-sans">Verified Student USN:</span>
              <strong className="text-blue-900">{successReceipt.entry.usn}</strong>
            </div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-slate-500 font-sans">Course Subject:</span>
              <strong className="text-slate-900">{successReceipt.session.subjectCode} - {successReceipt.session.subjectName}</strong>
            </div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-slate-500 font-sans">Classroom Venue:</span>
              <strong className="text-slate-900">{successReceipt.session.classroomName}</strong>
            </div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-slate-500 font-sans">Recorded Distance:</span>
              <strong className="text-emerald-700">{successReceipt.entry.distanceMeters ?? 0}m (Geofence: ±{successReceipt.session.radiusMeters}m)</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-sans">Timestamp:</span>
              <span className="text-slate-700">{new Date(successReceipt.entry.verifiedAt || '').toLocaleTimeString()}</span>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/student/dashboard"
              className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
            >
              Go to My Student Dashboard
            </Link>
            <button
              type="button"
              onClick={() => handleResetForRetry(true)}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-xl transition-colors"
            >
              Back to Live Sessions
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MAIN LOCKED-ID ATTENDANCE FORM (Authenticated Student) */}
      {/* ========================================================= */}
      {isStudent && studentUser && verifyingStatus !== 'success' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Locked Student Identity & Class Sessions Radar */}
          <div className="lg:col-span-6 space-y-6">
            {/* Step 1: Locked Verified Student Identity */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-700" />
                  <h3 className="font-serif text-sm font-bold text-slate-900">
                    Step 1: Locked Student Identity (Own ID Only)
                  </h3>
                </div>
                <span className="text-[11px] font-mono font-bold text-emerald-800">
                  VERIFIED SESSION
                </span>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{studentUser.name}</h4>
                    <p className="font-mono text-xs text-blue-950 font-bold mt-0.5">
                      USN: {studentUser.usn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={signOutStudent}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-rose-700 transition-colors"
                    title="Sign out of your student session"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-200 text-[11px] text-slate-600">
                  <div>
                    <span className="text-slate-400 block">Department</span>
                    <strong className="text-slate-800">{studentUser.departmentCode}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Semester</span>
                    <strong className="text-slate-800">Sem {studentUser.semester}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Section</span>
                    <strong className="text-slate-800">Sec {studentUser.section}</strong>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 text-[11px] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    Attendance is locked exclusively to <strong>{studentUser.usn}</strong>. Changing or typing another student&apos;s USN is disabled.
                  </span>
                </div>
              </div>
            </div>

            {/* Step 2: Live Classroom Sessions Radar for Student's Class */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Radio className={`w-4 h-4 ${studentClassSessions.length > 0 ? 'text-emerald-600 animate-pulse' : 'text-slate-400'}`} />
                  <h3 className="font-serif text-sm font-bold text-slate-900">
                    Step 2: Live Sessions for {studentUser.departmentCode} Sem {studentUser.semester}{studentUser.section}
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-slate-500 font-mono">
                  {studentClassSessions.length} Active
                </span>
              </div>

              {studentClassSessions.length > 0 ? (
                <div className="space-y-2.5">
                  {studentClassSessions.map((sess) => {
                    const isSelected = targetSession?.id === sess.id;
                    const expiry = new Date(sess.expiresAt);
                    const isMarkedForMe = sess.entries.some(
                      (e) =>
                        e.studentId === studentUser.id ||
                        e.usn.trim().toUpperCase() === studentUser.usn.trim().toUpperCase()
                    );
                    return (
                      <button
                        key={sess.id}
                        type="button"
                        onClick={() => {
                          setSelectedSessionId(sess.id);
                          setErrorMessage(null);
                        }}
                        className={`w-full p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'bg-amber-50/40 border-amber-500 ring-2 ring-amber-400/40 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-[10px] font-bold text-blue-900 uppercase tracking-wider block">
                              {sess.subjectCode} · {sess.departmentCode} Sem {sess.semester} Sec {sess.section}
                            </span>
                            <span className="font-bold text-xs text-slate-900 block mt-0.5">
                              {sess.subjectName}
                            </span>
                          </div>
                          {isMarkedForMe ? (
                            <span className="text-[10px] font-bold text-emerald-800 font-mono shrink-0 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              PRESENT
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-700 font-mono shrink-0">
                              LIVE
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-200/60 pt-2">
                          <span className="flex items-center gap-1 text-slate-700">
                            <MapPin className="w-3 h-3 text-amber-600" />
                            <span>{sess.classroomName}</span>
                          </span>
                          <span className="flex items-center gap-1 font-mono text-slate-500">
                            <Clock className="w-3 h-3" />
                            <span>Expires {expiry.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-300 p-4 space-y-1.5">
                  <Clock className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="font-bold text-xs text-slate-700">
                    No active lecture session running for {studentUser.departmentCode} Sem {studentUser.semester} Sec {studentUser.section}.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    When your instructor starts a smart attendance session for your section, it will appear here automatically.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Code Entry & GPS Verification */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-md space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>Step 3: Enter Code &amp; Verify GPS</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Type the 6-digit classroom code to mark attendance for <strong>{studentUser.usn}</strong>.
                </p>
              </div>

              {alreadyMarkedEntry ? (
                <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-emerald-950">
                  <div className="flex items-center gap-2 font-bold text-emerald-800 text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Already Marked Present for This Lecture</span>
                  </div>
                  <p className="text-emerald-900 leading-relaxed">
                    Your attendance under <strong>{studentUser.usn}</strong> was recorded at{' '}
                    <span className="font-mono">
                      {alreadyMarkedEntry.verifiedAt
                        ? new Date(alreadyMarkedEntry.verifiedAt).toLocaleTimeString()
                        : 'this session'}
                    </span>
                    . Duplicate submissions are automatically blocked.
                  </p>
                </div>
              ) : deviceUsedByOtherStudent ? (
                <div className="p-5 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-950">
                  <div className="flex items-center gap-2 font-bold text-rose-800 text-sm">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>Anti-Proxy Device Lock Active</span>
                  </div>
                  <p className="text-rose-900 leading-relaxed">
                    This browser/device has already submitted attendance for another student in this lecture session. Each student must submit from their own device using their own USN login.
                  </p>
                </div>
              ) : (
                <>
                  {/* Temporary Code Input Box (Always enabled when online so students can join directly by code) */}
                  <div className="space-y-2">
                    <label className="block font-bold text-slate-800 text-xs">
                      Temporary Attendance Code *
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={submittedCode}
                      onChange={(e) => setSubmittedCode(e.target.value.toUpperCase())}
                      placeholder="e.g. 849201"
                      disabled={!isOnline}
                      className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-300 focus:border-amber-500 disabled:bg-slate-100 rounded-xl text-center text-3xl font-mono font-black tracking-widest text-slate-900 focus:outline-hidden"
                    />
                    <p className="text-[11px] text-slate-400 text-center">
                      {targetSession
                        ? `Bound strictly to ${studentUser.usn} for ${targetSession.subjectCode}.`
                        : `Enter the 6-digit code shared by your faculty — we will match the live session automatically.`}
                    </p>
                  </div>

                  {/* Geofence & Live GPS Signal Pre-Check */}
                  <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-100 text-xs text-slate-600 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-blue-900">
                        <Compass className="w-4 h-4 text-blue-800 shrink-0" />
                        <span>Geofence &amp; Location Verification</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCheckGpsSignal}
                        disabled={checkingGpsPreview}
                        className="text-[11px] font-bold text-blue-900 hover:text-blue-700 underline disabled:opacity-50"
                      >
                        {checkingGpsPreview ? 'Checking GPS...' : 'Check My GPS Signal'}
                      </button>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      When you submit, your browser verifies your live location against{' '}
                      <strong>{targetSession ? targetSession.classroomName : 'your classroom geofence'}</strong>.
                    </p>

                    {gpsPreview && (
                      <div className="pt-2 border-t border-blue-200/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-emerald-800 font-semibold">
                          GPS Locked (±{Math.round(gpsPreview.accuracy)}m)
                        </span>
                        {targetSession && gpsPreviewDistance !== null && (
                          <span
                            className={`font-bold ${
                              gpsPreviewDistance <= targetSession.radiusMeters
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {gpsPreviewDistance}m from room ({gpsPreviewDistance <= targetSession.radiusMeters ? 'Inside Geofence' : `Max ${targetSession.radiusMeters}m`})
                          </span>
                        )}
                      </div>
                    )}

                    {gpsPreviewError && (
                      <p className="text-[11px] text-rose-700 font-medium pt-1">
                        {gpsPreviewError}
                      </p>
                    )}
                  </div>

                  {/* Error Alert Display */}
                  {errorMessage && (
                    <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-bold">Verification Failed</strong>
                          <p className="text-[11px] text-red-800 mt-0.5 leading-relaxed">{errorMessage}</p>
                        </div>
                      </div>

                      {verificationResult && verificationResult.distanceMeters !== undefined && (
                        <div className="pt-2 border-t border-red-200/60 font-mono text-[10px] text-red-700 flex justify-between">
                          <span>Detected Distance: <strong>{verificationResult.distanceMeters}m</strong></span>
                          <span>Allowed Radius: <strong>{verificationResult.permittedRadiusMeters}m</strong></span>
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => handleResetForRetry(false)}
                          className="text-xs text-red-900 font-bold underline flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Retry Verification</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTeacherHelpModalOpen(true)}
                          className="text-xs text-blue-900 font-bold hover:underline"
                        >
                          Request Teacher Assistance
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Submit Action Button */}
                  <button
                    type="button"
                    onClick={handleVerifyAndSubmit}
                    disabled={
                      !isOnline ||
                      submittedCode.trim().length < 4 ||
                      verifyingStatus === 'gps_reading' ||
                      verifyingStatus === 'backend_verifying'
                    }
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-bold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                  >
                    {verifyingStatus === 'gps_reading' ? (
                      <>
                        <Compass className="w-4 h-4 animate-spin text-amber-300" />
                        <span>Acquiring Device GPS Coordinates...</span>
                      </>
                    ) : verifyingStatus === 'backend_verifying' ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                        <span>Verifying Own-ID &amp; Classroom Geofence...</span>
                      </>
                    ) : (
                      <>
                        <MapPin className="w-4 h-4 text-amber-300" />
                        <span>Mark My Attendance ({studentUser.usn})</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TEACHER ASSISTANCE GUIDANCE MODAL */}
      {/* ========================================================= */}
      {teacherHelpModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-amber-600" />
                <span>Teacher-Assisted Attendance Correction</span>
              </h3>
              <button
                type="button"
                onClick={() => setTeacherHelpModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <p>
                If your device encounters persistent GPS errors, low battery, or hardware issues inside the classroom:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5 text-slate-700">
                <li>Show this screen to your course instructor in class.</li>
                <li>State your name and registered USN ({studentUser ? studentUser.usn : 'Your USN'}).</li>
                <li>The instructor has a <strong>Teacher Manual Check-in</strong> override button on their active dashboard to record your attendance with an explanation.</li>
              </ol>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-[11px]">
                Note: Own-ID login and GPS verification protect against proxy attendance. Teachers can authorize verified in-person exceptions.
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setTeacherHelpModalOpen(false)}
                className="px-4 py-2 bg-slate-900 text-white font-bold text-xs rounded-xl"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
