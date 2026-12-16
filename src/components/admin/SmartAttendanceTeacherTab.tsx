import React, { useState, useEffect, useMemo } from 'react';
import type { 
  Student, 
  Subject, 
  AttendanceSession, 
  SmartAttendanceSession, 
  ClassroomLocation,
  StudentAttendanceEntry
} from '../../types/index.ts';
import { 
  KCT_CAMPUS_CLASSROOMS, 
  calculateHaversineDistance 
} from '../../utils/attendance.ts';
import { SmartAttendanceService } from '../../services/smartAttendanceService.ts';
import { LocalDataService } from '../../services/localStorageData.ts';
import { AttendanceSyncBar, SyncStatusBadge } from '../attendance/AttendanceSyncBar.tsx';
import { SessionQrCode } from '../attendance/SessionQrCode.tsx';
import { acquireDeviceGpsLocation } from '../../utils/geolocation.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { isFirebaseActive } from '../../lib/firebase.ts';
import {
  buildSessionJoinUrl,
  detectCurrentTimeSlot,
  loadTeacherAttendancePrefs,
  saveTeacherAttendancePrefs
} from '../../utils/teacherPreferences.ts';
import {
  MapPin,
  Clock,
  Users,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Sparkles,
  Play,
  StopCircle,
  PlusCircle,
  RotateCcw,
  Compass,
  Radio,
  FileCheck,
  UserCheck,
  Calendar,
  BookOpen,
  GraduationCap,
  Info,
  ShieldCheck,
  QrCode,
  X,
  Search,
  ExternalLink
} from 'lucide-react';

interface SmartAttendanceTeacherTabProps {
  students: Student[];
  subjects: Subject[];
  timeSlots: string[];
  currentUserEmail?: string | null;
  triggerSuccess: (msg: string) => void;
  triggerError: (msg: string) => void;
  onSessionFinalized: (officialSession: AttendanceSession) => void;
  onSwitchToManual?: () => void;
}

export const SmartAttendanceTeacherTab: React.FC<SmartAttendanceTeacherTabProps> = ({
  students,
  subjects,
  timeSlots,
  currentUserEmail,
  triggerSuccess,
  triggerError,
  onSessionFinalized,
  onSwitchToManual
}) => {
  const { isAdmin } = useAuth();

  // Active session and historical smart sessions
  const [activeSession, setActiveSession] = useState<SmartAttendanceSession | null>(null);
  const [smartHistory, setSmartHistory] = useState<SmartAttendanceSession[]>(() =>
    LocalDataService.getSmartAttendanceSessions()
  );

  // Countdown timer state
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number>(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [projectorMode, setProjectorMode] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [retryingSmartSync, setRetryingSmartSync] = useState(false);
  const [repinningActiveGps, setRepinningActiveGps] = useState(false);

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

  // Load remembered teacher defaults for fast 1-click session setup
  const [savedPrefs, setSavedPrefs] = useState(() => loadTeacherAttendancePrefs());
  const [copiedLink, setCopiedLink] = useState(false);

  // New Session Creator Form State (hydrated from remembered defaults)
  const [dept, setDept] = useState<string>(() => savedPrefs?.departmentCode || 'CSE');
  const [semester, setSemester] = useState<number>(() => savedPrefs?.semester || 5);
  const [section, setSection] = useState<string>(() => savedPrefs?.section || 'A');
  const [subjectId, setSubjectId] = useState<string>(() => savedPrefs?.subjectId || '');
  const [selectedClassroom, setSelectedClassroom] = useState<ClassroomLocation>(() => {
    if (savedPrefs?.classroomId) {
      const found = KCT_CAMPUS_CLASSROOMS.find((c) => c.id === savedPrefs.classroomId);
      if (found) return found;
    }
    return KCT_CAMPUS_CLASSROOMS[0];
  });
  const [radiusMeters, setRadiusMeters] = useState<number>(() => savedPrefs?.radiusMeters || 100);
  const [maxAccuracyMeters, setMaxAccuracyMeters] = useState<number>(500);
  const [durationMinutes, setDurationMinutes] = useState<number>(() => savedPrefs?.durationMinutes || 15);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [detectedGpsInfo, setDetectedGpsInfo] = useState<{ lat: number; lng: number; acc: number } | null>(null);

  // Teacher manual override modal state
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [overrideStudentId, setOverrideStudentId] = useState<string>('');
  const [overrideReason, setOverrideReason] = useState<string>('Device GPS failure, physical attendance verified in classroom');
  const [overrideQuery, setOverrideQuery] = useState<string>('');

  // Finalize Session Modal state (auto-detects current KCT period/hour)
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);
  const [finalizeSlot, setFinalizeSlot] = useState<string>(() => detectCurrentTimeSlot(timeSlots));

  // Close Projector Mode cleanly with Escape key
  useEffect(() => {
    if (!projectorMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProjectorMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectorMode]);

  const activeJoinUrl = useMemo(() => {
    if (!activeSession || typeof window === 'undefined') return '';
    return buildSessionJoinUrl(window.location.origin, activeSession.id, activeSession.code);
  }, [activeSession]);

  // Filter subjects for the selected department and semester
  const availableSubjects = useMemo(() => {
    return subjects.filter((s) => s.departmentCode === dept && s.semester === semester);
  }, [subjects, dept, semester]);

  // Set default subject if not selected
  useEffect(() => {
    if (availableSubjects.length > 0) {
      if (!availableSubjects.some((s) => s.id === subjectId)) {
        setSubjectId(availableSubjects[0].id);
      }
    } else {
      setSubjectId('');
    }
  }, [availableSubjects, subjectId]);

  // Enrolled students matching session class
  const classStudents = useMemo(() => {
    return students.filter(
      (s) =>
        s.departmentCode === dept &&
        s.semester === semester &&
        s.section.toUpperCase() === section.toUpperCase() &&
        s.isActive !== false
    );
  }, [students, dept, semester, section]);

  // Subscribe to active smart sessions across tabs and Firestore
  useEffect(() => {
    const unsubscribe = SmartAttendanceService.subscribeToActiveSessions((sessions) => {
      setSmartHistory(LocalDataService.getSmartAttendanceSessions());
      // Pick the most recent active session
      const current = sessions.length > 0 ? sessions[0] : null;
      setActiveSession(current);
    });

    return () => unsubscribe();
  }, []);

  // Update real-time countdown timer every second
  useEffect(() => {
    if (!activeSession || !activeSession.isActive) {
      setTimeRemainingSeconds(0);
      return;
    }

    const calculateRemaining = () => {
      const expiry = new Date(activeSession.expiresAt).getTime();
      const diff = Math.max(0, Math.floor((expiry - Date.now()) / 1000));
      setTimeRemainingSeconds(diff);

      if (diff === 0 && activeSession.isActive) {
        SmartAttendanceService.endSession(activeSession.id).then((ended) => {
          if (ended) {
            setActiveSession(ended);
            setSmartHistory(LocalDataService.getSmartAttendanceSessions());
            triggerError(`Attendance session code ${activeSession.code} has expired.`);
          }
        });
      }
    };

    calculateRemaining();
    const interval = setInterval(calculateRemaining, 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  // Format seconds to MM:SS
  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Copy temporary code
  const handleCopyCode = () => {
    if (!activeSession) return;
    navigator.clipboard.writeText(activeSession.code);
    setCopiedCode(true);
    triggerSuccess(`Temporary code ${activeSession.code} copied to clipboard.`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Copy direct 1-tap join link (auto-fills session & code for students)
  const handleCopyJoinLink = () => {
    if (!activeJoinUrl) return;
    navigator.clipboard.writeText(activeJoinUrl);
    setCopiedLink(true);
    triggerSuccess('Direct student check-in link copied. Paste in WhatsApp/class group for 1-tap GPS join.');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Handle GPS location capture for classroom (with indoor Wi-Fi/network fallback)
  const handleDetectCurrentGps = async () => {
    setIsDetectingGps(true);
    try {
      const loc = await acquireDeviceGpsLocation();
      setDetectedGpsInfo({ lat: loc.latitude, lng: loc.longitude, acc: loc.accuracy });

      const baseName = selectedClassroom.name.replace(/\s*\(Live Teacher GPS\)$/, '');
      const customLoc: ClassroomLocation = {
        id: `custom-venue-${Date.now()}`,
        name: `${baseName} (Live Teacher GPS)`,
        building: 'Live Teacher Location',
        latitude: loc.latitude,
        longitude: loc.longitude,
        defaultRadiusMeters: radiusMeters
      };
      setSelectedClassroom(customLoc);
      triggerSuccess(
        `Classroom GPS pinned to your current location (Lat: ${loc.latitude.toFixed(5)}, Lng: ${loc.longitude.toFixed(5)}, ±${Math.round(loc.accuracy)}m).`
      );
    } catch (err: any) {
      triggerError(err?.message || 'Unable to capture GPS. Please allow location access.');
    } finally {
      setIsDetectingGps(false);
    }
  };

  // Re-pin geofence center on an already running live GPS session
  const handleRepinActiveSessionGps = async () => {
    if (!activeSession) return;
    setRepinningActiveGps(true);
    try {
      const loc = await acquireDeviceGpsLocation();
      const baseName = activeSession.classroomName.replace(/\s*\(Live Teacher GPS\)$/, '');
      const updated = await SmartAttendanceService.updateSessionLocation({
        sessionId: activeSession.id,
        latitude: loc.latitude,
        longitude: loc.longitude,
        classroomName: `${baseName} (Live Teacher GPS)`
      });
      if (updated) {
        setActiveSession(updated);
        setSmartHistory(LocalDataService.getSmartAttendanceSessions());
        triggerSuccess(
          `Active session geofence updated to your live location (±${Math.round(loc.accuracy)}m accuracy).`
        );
      }
    } catch (err: any) {
      triggerError(err?.message || 'Unable to acquire live GPS location.');
    } finally {
      setRepinningActiveGps(false);
    }
  };

  // Core launcher reused by form submit and 1-click Quick Repeat button
  const launchSessionWithConfig = async (config: {
    departmentCode: string;
    semester: number;
    section: string;
    subject: Subject;
    classroom: ClassroomLocation;
    durationMinutes: number;
    radiusMeters: number;
    eligibleCount: number;
  }) => {
    try {
      const updatedPrefs = saveTeacherAttendancePrefs({
        departmentCode: config.departmentCode,
        semester: config.semester,
        section: config.section,
        subjectId: config.subject.id,
        classroomId: config.classroom.id,
        radiusMeters: config.radiusMeters,
        durationMinutes: config.durationMinutes
      });
      setSavedPrefs(updatedPrefs);

      const newSession = await SmartAttendanceService.createSession({
        departmentCode: config.departmentCode,
        semester: config.semester,
        section: config.section,
        subject: config.subject,
        classroom: config.classroom,
        durationMinutes: config.durationMinutes,
        radiusMeters: config.radiusMeters,
        maxAccuracyMeters,
        teacherEmail: currentUserEmail || 'teacher@kct.edu.in',
        totalEligibleStudents: config.eligibleCount
      });

      setActiveSession(newSession);
      setFinalizeSlot(detectCurrentTimeSlot(timeSlots));
      setSmartHistory(LocalDataService.getSmartAttendanceSessions());
      if (newSession.syncStatus === 'failed') {
        triggerError(
          `Session started locally (Code: ${newSession.code}), but Firebase cloud sync failed: ${newSession.syncError || 'Tap Retry Sync.'}`
        );
      } else if (newSession.syncStatus === 'pending') {
        triggerSuccess(
          `GPS session started locally (Code: ${newSession.code}). Saved on this device and queued for sync.`
        );
      } else {
        triggerSuccess(`Online GPS session started & synced. Temporary Code: ${newSession.code}`);
      }
    } catch (err: any) {
      triggerError(`Failed to start session: ${err.message || 'Error'}`);
    }
  };

  // Start new smart session
  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!subjectId) {
      triggerError('Please select an active course subject.');
      return;
    }

    const currentSub = availableSubjects.find((s) => s.id === subjectId);
    if (!currentSub) {
      triggerError('Invalid subject selected.');
      return;
    }

    if (classStudents.length === 0) {
      triggerError(`No active students found in ${dept} Semester ${semester} Section ${section}.`);
      return;
    }

    await launchSessionWithConfig({
      departmentCode: dept,
      semester,
      section,
      subject: currentSub,
      classroom: selectedClassroom,
      durationMinutes,
      radiusMeters,
      eligibleCount: classStudents.length
    });
  };

  const handleRetrySmartSessionSync = async () => {
    if (!activeSession) return;
    setRetryingSmartSync(true);
    try {
      const updated = await SmartAttendanceService.retrySyncSmartSession(activeSession.id);
      if (updated) {
        setActiveSession(updated);
        setSmartHistory(LocalDataService.getSmartAttendanceSessions());
        if (updated.syncStatus === 'synced') {
          triggerSuccess(`Live GPS session ${updated.code} synced to Firebase.`);
        } else {
          triggerError(updated.syncError || 'Firebase sync failed.');
        }
      }
    } finally {
      setRetryingSmartSync(false);
    }
  };

  // Extend active session duration
  const handleExtendSession = async () => {
    if (!activeSession) return;
    try {
      const extended = await SmartAttendanceService.extendSession(activeSession.id, 5);
      if (extended) {
        setActiveSession(extended);
        setSmartHistory(LocalDataService.getSmartAttendanceSessions());
        triggerSuccess('Session extended by +5 minutes.');
      }
    } catch (err: any) {
      triggerError('Failed to extend session.');
    }
  };

  // End active session immediately
  const handleEndSessionEarly = async () => {
    if (!activeSession) return;
    try {
      const ended = await SmartAttendanceService.endSession(activeSession.id);
      if (ended) {
        setActiveSession(ended);
        setSmartHistory(LocalDataService.getSmartAttendanceSessions());
        triggerSuccess('Attendance session closed.');
      }
    } catch (err: any) {
      triggerError('Failed to close session.');
    }
  };

  // Finalize session into official AttendanceSession register
  const handleFinalizeToRegister = async () => {
    if (!activeSession) return;

    try {
      const official = await SmartAttendanceService.finalizeSmartSessionToRegister({
        smartSession: activeSession,
        allClassStudents: students,
        slotOrHour: finalizeSlot,
        teacherEmail: currentUserEmail || 'teacher@kct.edu.in'
      });

      setActiveSession(null);
      setFinalizeModalOpen(false);
      setSmartHistory(LocalDataService.getSmartAttendanceSessions());
      onSessionFinalized(official);
      if (official.syncStatus === 'synced') {
        triggerSuccess(`Attendance register saved & synced to Firebase! ${official.presentCount} present, ${official.absentCount} absent.`);
      } else if (official.syncStatus === 'pending') {
        triggerSuccess(`Attendance register saved locally (Pending sync). ${official.presentCount} present, ${official.absentCount} absent.`);
      } else {
        triggerError(`Attendance register saved locally, but Firebase sync failed. Use Retry in Sync Queue.`);
      }
    } catch (err: any) {
      triggerError(`Failed to save official register: ${err.message || 'Error'}`);
    }
  };

  // Teacher manual override check-in
  const handleManualOverride = async () => {
    if (!activeSession || !overrideStudentId) {
      triggerError('Please select a student.');
      return;
    }

    const student = classStudents.find((s) => s.id === overrideStudentId);
    if (!student) {
      triggerError('Selected student not found in this class.');
      return;
    }

    try {
      const res = await SmartAttendanceService.recordTeacherManualOverride({
        sessionId: activeSession.id,
        student,
        teacherEmail: currentUserEmail || 'faculty@kct.edu.in',
        reason: overrideReason
      });

      if (res.success) {
        // Refresh local active session
        const updated = LocalDataService.getSmartAttendanceSessions().find((s) => s.id === activeSession.id);
        if (updated) {
          setActiveSession(updated);
        }
        setOverrideModalOpen(false);
        setOverrideStudentId('');
        triggerSuccess(res.message);
      } else {
        triggerError(res.message);
      }
    } catch (err: any) {
      triggerError('Failed to record teacher override.');
    }
  };

  // Filter unverified students for manual override list
  const absentStudentsForOverride = useMemo(() => {
    if (!activeSession) return [];
    const verifiedIds = new Set(activeSession.entries.map((e) => e.studentId));
    const verifiedUsns = new Set(activeSession.entries.map((e) => e.usn.toUpperCase()));

    return classStudents.filter((s) => {
      if (verifiedIds.has(s.id) || verifiedUsns.has(s.usn.toUpperCase())) {
        return false;
      }
      if (overrideQuery.trim() !== '') {
        const q = overrideQuery.toLowerCase().trim();
        return s.name.toLowerCase().includes(q) || s.usn.toLowerCase().includes(q);
      }
      return true;
    });
  }, [activeSession, classStudents, overrideQuery]);

  return (
    <div className="space-y-6">
      
      {/* Overview Banner */}
      <div className="bg-gradient-to-r from-[#0B192C] via-slate-900 to-[#0B192C] text-white p-5 sm:p-6 rounded-2xl border border-slate-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-400/20 text-amber-300">
              <MapPin className="w-5 h-5" />
            </span>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-white tracking-wide flex items-center gap-2">
              <span>Automatic Attendance (GPS + Temporary Code)</span>
              {activeSession && activeSession.isActive && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-sans text-[10px] font-black uppercase tracking-wider animate-pulse flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-950"></span>
                  <span>Session Live</span>
                </span>
              )}
            </h2>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Generate dynamic, short-lived classroom codes combined with strict Haversine GPS geofencing. Students verify physical presence with their mobile devices while preventing proxy attendance.
          </p>
        </div>

        {activeSession && activeSession.isActive && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setProjectorMode(true)}
              className="px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Projector Mode</span>
            </button>
            <button
              onClick={handleEndSessionEarly}
              className="px-3.5 py-2 bg-red-600/90 hover:bg-red-600 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <StopCircle className="w-4 h-4" />
              <span>End Session</span>
            </button>
          </div>
        )}
      </div>

      {/* Live Connectivity & Attendance Sync Bar */}
      <AttendanceSyncBar
        modeLabel="online_gps"
        onSwitchToManual={onSwitchToManual}
        onSyncComplete={(synced, failed) => {
          if (synced > 0 && failed === 0) {
            triggerSuccess(`Synced ${synced} attendance ${synced === 1 ? 'register' : 'registers'} to Firebase.`);
          } else if (failed > 0) {
            triggerError(`${failed} attendance ${failed === 1 ? 'register' : 'registers'} failed to sync.`);
          }
        }}
      />



      {/* ========================================================= */}
      {/* 1. ACTIVE LIVE SMART SESSION DASHBOARD */}
      {/* ========================================================= */}
      {activeSession && activeSession.isActive ? (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border-2 border-emerald-500/40 shadow-md p-6 space-y-6">
            
            {/* Top Bar: Live Code & Countdown Clock */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center border-b border-slate-100 pb-6">
              
              {/* Temporary Attendance Code + Scannable QR Card */}
              <div className="lg:col-span-5 bg-gradient-to-br from-slate-950 via-[#0B192C] to-slate-900 text-white rounded-2xl p-5 shadow-inner relative overflow-hidden flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2 text-xs text-amber-300">
                  <span className="font-mono font-bold uppercase tracking-wider text-[11px] flex items-center gap-1">
                    <Radio className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
                    <span>Live Code &amp; QR Join</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[11px] px-2"
                      title="Copy 6-Digit Code"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? 'Copied' : 'Code'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyJoinLink}
                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex items-center gap-1 text-[11px] px-2"
                      title="Copy 1-Tap Join Link"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <ExternalLink className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Link Copied' : 'Link'}</span>
                    </button>
                  </div>
                </div>

                {/* Big Code + Scannable QR Side-by-Side */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 my-1">
                  <div className="text-center sm:text-left flex-1">
                    <span className="font-mono text-4xl sm:text-5xl font-black text-amber-400 tracking-widest selection:bg-amber-400 selection:text-slate-950 block">
                      {activeSession.code}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">
                      Students scan the QR code to auto-fill this code, or enter it manually.
                    </p>
                  </div>

                  {activeJoinUrl && (
                    <div className="shrink-0 flex flex-col items-center gap-1">
                      <SessionQrCode value={activeJoinUrl} size={112} />
                      <span className="text-[10px] font-mono text-amber-300/90 flex items-center gap-1">
                        <QrCode className="w-3 h-3" />
                        <span>Scan to Join</span>
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-slate-800 text-[11px] text-slate-300">
                  <span>Class: <strong>{activeSession.departmentCode} Sem {activeSession.semester} Sec {activeSession.section}</strong></span>
                  <span>Radius: <strong>{activeSession.radiusMeters}m</strong></span>
                </div>
              </div>

              {/* Timer & Live Status Card */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Active Class Lecture
                    </span>
                    <h3 className="font-serif text-lg font-bold text-slate-900">
                      {activeSession.subjectCode} - {activeSession.subjectName}
                    </h3>
                    <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{activeSession.classroomName}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 font-mono text-[11px]">
                        Geofence: ±{activeSession.radiusMeters}m
                      </span>
                      <span className="text-slate-300">·</span>
                      <SyncStatusBadge
                        status={activeSession.syncStatus}
                        compact
                        syncError={activeSession.syncError}
                      />
                      {(activeSession.syncStatus === 'failed' || activeSession.syncStatus === 'pending') && (
                        <button
                          type="button"
                          onClick={handleRetrySmartSessionSync}
                          disabled={!isOnline || retryingSmartSync}
                          className={`text-[11px] font-bold underline disabled:opacity-50 ${
                            activeSession.syncStatus === 'failed'
                              ? 'text-rose-700 hover:text-rose-900'
                              : 'text-amber-700 hover:text-amber-900'
                          }`}
                        >
                          {retryingSmartSync
                            ? 'Syncing...'
                            : activeSession.syncStatus === 'failed'
                            ? 'Retry Sync'
                            : 'Sync to Firebase'}
                        </button>
                      )}
                    </p>
                  </div>

                  {/* Countdown Clock */}
                  <div className={`p-3 rounded-2xl border text-center px-5 flex flex-col items-center justify-center shrink-0 ${
                    timeRemainingSeconds < 60
                      ? 'bg-rose-50 border-rose-300 text-rose-900 animate-pulse'
                      : timeRemainingSeconds < 180
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  }`}>
                    <span className="text-[10px] uppercase font-bold tracking-wider flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Time Remaining</span>
                    </span>
                    <span className="font-mono text-2xl font-black tracking-tight">
                      {formatTimer(timeRemainingSeconds)}
                    </span>
                  </div>
                </div>

                {/* Progress bar of time */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="font-medium">
                      Attendance Verified: <strong className="text-slate-900">{activeSession.presentCount}</strong> / {activeSession.totalEligibleStudents} Students
                    </span>
                    <span className="font-mono font-bold text-emerald-700">
                      {activeSession.totalEligibleStudents > 0
                        ? Math.round((activeSession.presentCount / activeSession.totalEligibleStudents) * 100)
                        : 0}% Turnout
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 transition-all duration-500 rounded-full"
                      style={{
                        width: `${activeSession.totalEligibleStudents > 0 ? (activeSession.presentCount / activeSession.totalEligibleStudents) * 100 : 0}%`
                      }}
                    />
                  </div>
                </div>

                {/* Controls & Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExtendSession}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs rounded-lg border border-slate-300 transition-colors flex items-center gap-1"
                    >
                      <PlusCircle className="w-3.5 h-3.5 text-blue-900" />
                      <span>+5 Mins</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRepinActiveSessionGps}
                      disabled={repinningActiveGps}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 text-blue-950 font-semibold text-xs rounded-lg border border-blue-200 transition-colors flex items-center gap-1"
                      title="Update this active session's geofence center to your device's current GPS coordinates"
                    >
                      <Compass className={`w-3.5 h-3.5 text-blue-800 ${repinningActiveGps ? 'animate-spin' : ''}`} />
                      <span>{repinningActiveGps ? 'Pinning GPS...' : 'Pin Classroom to My GPS'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverrideModalOpen(true)}
                      className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-xs rounded-lg border border-amber-300 transition-colors flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                      <span>Teacher Manual Check-in</span>
                    </button>
                  </div>

                  <button
                    onClick={() => setFinalizeModalOpen(true)}
                    className="px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-2"
                  >
                    <FileCheck className="w-4 h-4 text-amber-400" />
                    <span>Finalize & Save to Permanent Register</span>
                  </button>
                </div>

              </div>
            </div>

            {/* Live Verified Roster List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-900" />
                  <h4 className="font-serif text-sm font-bold text-slate-900">
                    Verified Attendees Stream ({activeSession.entries.length})
                  </h4>
                </div>
                <span className="text-[11px] text-slate-500 italic">
                  Live real-time feed updates as students verify inside classroom
                </span>
              </div>

              {activeSession.entries.length > 0 ? (
                <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-slate-50/50">
                  {activeSession.entries.map((entry, idx) => (
                    <div
                      key={entry.studentId || idx}
                      className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between gap-3 text-xs transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{entry.studentName}</span>
                            <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                              {entry.usn}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {entry.remarks}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 text-right">
                        {entry.distanceMeters !== undefined && (
                          <div className="hidden sm:block text-[11px] text-slate-600">
                            <span>Distance: </span>
                            <strong className="text-emerald-700">{entry.distanceMeters}m</strong>
                            {entry.locationAccuracyMeters && (
                              <span className="text-slate-400 text-[10px]"> (±{entry.locationAccuracyMeters}m)</span>
                            )}
                          </div>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>{entry.method === 'manual' ? 'Teacher Override' : 'GPS Verified'}</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-slate-300 p-6 space-y-2">
                  <Compass className="w-8 h-8 text-slate-300 mx-auto animate-spin" />
                  <p className="font-bold text-xs text-slate-700">Awaiting student submissions...</p>
                  <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                    Students can open <strong>/attendance</strong> on their phones or laptops, choose <strong>Join Live Attendance</strong>, enter code <strong>{activeSession.code}</strong>, and submit with GPS.
                  </p>
                </div>
              )}
            </div>

          </div>
        </div>
      ) : null}

      {/* ========================================================= */}
      {/* 2. SMART ATTENDANCE SESSION CREATOR (When no active session) */}
      {/* ========================================================= */}
      {(!activeSession || !activeSession.isActive) && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-6 space-y-5">
          {/* 1-Click Quick Repeat Last Class Strip */}
          {savedPrefs && availableSubjects.some((s) => s.id === subjectId) && classStudents.length > 0 && (
            <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Quick Start Remembered Class</span>
                </span>
                <p className="text-[11px] text-emerald-900">
                  {dept} Sem {semester} Sec {section} ·{' '}
                  <strong>{availableSubjects.find((s) => s.id === subjectId)?.code}</strong> ·{' '}
                  {selectedClassroom.name} ({durationMinutes}m, ±{radiusMeters}m)
                </p>
              </div>
              <button
                type="button"
                disabled={!isOnline}
                onClick={() => {
                  const sub = availableSubjects.find((s) => s.id === subjectId);
                  if (!sub) return;
                  void launchSessionWithConfig({
                    departmentCode: dept,
                    semester,
                    section,
                    subject: sub,
                    classroom: selectedClassroom,
                    durationMinutes,
                    radiusMeters,
                    eligibleCount: classStudents.length
                  });
                }}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-300 text-white font-bold rounded-lg whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Now (1 Tap)</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="space-y-0.5">
              <h3 className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
                <Play className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                <span>Configure & Start Automatic GPS Session</span>
              </h3>
              <p className="text-xs text-slate-500">
                Your last-used class, subject, and classroom are remembered automatically.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              Ready to Launch
            </span>
          </div>

          <form onSubmit={handleStartSession} className="space-y-5 text-xs">
            {/* Row 1: Dept, Semester, Section, Subject */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Department */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Department *
                </label>
                <select
                  value={dept}
                  onChange={(e) => setDept(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  <option value="CSE">CSE - Computer Science</option>
                  <option value="ECE">ECE - Electronics & Comm</option>
                  <option value="ME">ME - Mechanical Engineering</option>
                  <option value="CE">CE - Civil Engineering</option>
                  <option value="ASH">ASH - Allied Science</option>
                </select>
              </div>

              {/* Semester */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Semester *
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Section */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Section *
                </label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  <option value="A">Section A</option>
                  <option value="B">Section B</option>
                  <option value="C">Section C</option>
                </select>
              </div>

              {/* Subject */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Course Subject *
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                  required
                >
                  {availableSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} - {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Classroom Venue & GPS Geofence */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
              
              {/* Classroom Preset Picker */}
              <div className="lg:col-span-5 space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Classroom Venue &amp; GPS Anchor *
                </label>
                <select
                  value={selectedClassroom.id}
                  onChange={(e) => {
                    const found = KCT_CAMPUS_CLASSROOMS.find((c) => c.id === e.target.value);
                    if (found) {
                      setSelectedClassroom(found);
                      setRadiusMeters(found.defaultRadiusMeters);
                      setDetectedGpsInfo(null);
                    }
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  {selectedClassroom.id.startsWith('custom-venue-') && (
                    <option value={selectedClassroom.id}>
                      {selectedClassroom.name} (Calibrated Live GPS)
                    </option>
                  )}
                  {KCT_CAMPUS_CLASSROOMS.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name} ({room.building})
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                  <span>
                    {detectedGpsInfo ? (
                      <strong className="text-emerald-700">
                        Live GPS Pinned ({selectedClassroom.latitude.toFixed(5)}, {selectedClassroom.longitude.toFixed(5)})
                      </strong>
                    ) : (
                      <>
                        Preset: <strong>{selectedClassroom.latitude.toFixed(5)}, {selectedClassroom.longitude.toFixed(5)}</strong>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleDetectCurrentGps}
                    disabled={isDetectingGps}
                    className="px-2.5 py-1 rounded-lg bg-blue-950 hover:bg-blue-900 disabled:opacity-50 text-white font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Compass className={`w-3.5 h-3.5 text-amber-400 ${isDetectingGps ? 'animate-spin' : ''}`} />
                    <span>{isDetectingGps ? 'Detecting GPS...' : 'Pin to My Current GPS'}</span>
                  </button>
                </div>
              </div>

              {/* Permitted Geofence Radius */}
              <div className="lg:col-span-2 space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Radius: <strong className="text-blue-900">{radiusMeters}m</strong>
                </label>
                <select
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  <option value={50}>50m (Strict Room)</option>
                  <option value={100}>100m (Standard)</option>
                  <option value={150}>150m (Lab Wing)</option>
                  <option value={250}>250m (Dept Block)</option>
                  <option value={500}>500m (Campus Quad)</option>
                </select>
                <p className="text-[10px] text-slate-400">
                  Geofence boundary from anchor.
                </p>
              </div>

              {/* Indoor GPS Accuracy Tolerance */}
              <div className="lg:col-span-2 space-y-1.5">
                <label className="block font-bold text-slate-800">
                  GPS Accuracy Max
                </label>
                <select
                  value={maxAccuracyMeters}
                  onChange={(e) => setMaxAccuracyMeters(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  <option value={150}>±150m (Outdoor GPS)</option>
                  <option value={300}>±300m (Balanced)</option>
                  <option value={500}>±500m (Indoor Wi-Fi)</option>
                  <option value={1000}>±1000m (Low Signal)</option>
                </select>
                <p className="text-[10px] text-slate-400">
                  Indoor classrooms use Wi-Fi assist.
                </p>
              </div>

              {/* Code Duration */}
              <div className="lg:col-span-3 space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Code Expiry Duration *
                </label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  <option value={5}>5 Minutes (Quick Roll Call)</option>
                  <option value={10}>10 Minutes (Standard Class)</option>
                  <option value={15}>15 Minutes (Lab / Studio)</option>
                  <option value={30}>30 Minutes (Lecture Duration)</option>
                  <option value={45}>45 Minutes (Full Period)</option>
                  <option value={60}>60 Minutes (Workshop / Exam)</option>
                </select>
                <p className="text-[10px] text-slate-400">
                  Stops accepting codes after expiry.
                </p>
              </div>
            </div>

            {/* Launch Action Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Users className="w-4 h-4 text-blue-900" />
                <span>
                  Target Class Enrolled: <strong>{classStudents.length} Students</strong> in {dept} Sem {semester} Sec {section}
                </span>
              </div>

              <button
                type="submit"
                disabled={classStudents.length === 0 || !isOnline}
                className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{isOnline ? 'Start Smart GPS Session Now' : 'Internet Required for Live GPS Session'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. RECENT SMART SESSIONS ARCHIVE */}
      {/* ========================================================= */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-900" />
            <h3 className="font-serif text-sm sm:text-base font-bold text-slate-900">
              Recent Smart GPS Attendance Sessions ({smartHistory.length})
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Automated session history & verified turnout
          </span>
        </div>

        {smartHistory.length > 0 ? (
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {smartHistory.slice(0, 10).map((sess) => {
              const turnoutPct = sess.totalEligibleStudents > 0 
                ? Math.round((sess.presentCount / sess.totalEligibleStudents) * 100) 
                : 0;
              return (
                <div key={sess.id} className="py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{sess.subjectCode} - {sess.subjectName}</span>
                      <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                        Code: {sess.code}
                      </span>
                      {sess.isActive ? (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">LIVE</span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px]">Closed</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {sess.departmentCode} Sem {sess.semester} Sec {sess.section} · {sess.classroomName} · {new Date(sess.startTime).toLocaleDateString()} at {new Date(sess.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono font-bold text-slate-700">
                      {sess.presentCount} / {sess.totalEligibleStudents} ({turnoutPct}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 italic py-2">
            No smart attendance sessions recorded yet. Launch your first session above.
          </p>
        )}
      </div>

      {/* ========================================================= */}
      {/* FULLSCREEN PROJECTOR DISPLAY MODAL */}
      {/* ========================================================= */}
      {projectorMode && activeSession && (
        <div className="fixed inset-0 z-50 bg-[#0B192C] text-white flex flex-col justify-between p-6 sm:p-12">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider">
                KCT Engineering College
              </span>
              <span className="text-slate-400 text-sm">
                Smart Classroom Attendance System
              </span>
            </div>

            <button
              onClick={() => setProjectorMode(false)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-semibold"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Exit Projector Mode (Esc)</span>
            </button>
          </div>

          {/* Central Hero: Code & Classroom Info */}
          <div className="text-center space-y-6 my-auto max-w-4xl mx-auto">
            <div className="space-y-2">
              <span className="text-sm uppercase font-bold tracking-widest text-amber-300">
                {activeSession.departmentCode} · Semester {activeSession.semester} · Section {activeSession.section}
              </span>
              <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
                {activeSession.subjectCode} - {activeSession.subjectName}
              </h1>
              <p className="text-base text-slate-400">
                Venue: <strong>{activeSession.classroomName}</strong> · Permitted Radius: <strong>{activeSession.radiusMeters}m</strong>
              </p>
            </div>

            {/* Giant Code + Scannable QR Box */}
            <div className="p-6 sm:p-10 rounded-3xl bg-slate-900 border-2 border-amber-400/40 shadow-2xl max-w-4xl mx-auto">
              <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-12">
                <div className="space-y-3 text-center md:text-left">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">
                    Enter Attendance Code on Student Portal:
                  </span>
                  <span className="font-mono text-6xl sm:text-8xl font-black text-amber-400 tracking-widest block">
                    {activeSession.code}
                  </span>
                  <div className="text-sm text-slate-300 pt-1 flex flex-wrap items-center justify-center md:justify-start gap-2">
                    <span>Or scan the QR code to auto-fill:</span>
                    <span className="font-mono font-bold text-white bg-slate-800 px-3 py-1 rounded-lg text-xs">
                      /attendance/join
                    </span>
                  </div>
                </div>

                {activeJoinUrl && (
                  <div className="shrink-0 flex flex-col items-center gap-2">
                    <SessionQrCode value={activeJoinUrl} size={220} />
                    <span className="text-xs font-mono font-bold text-amber-300 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4" />
                      <span>Scan with Phone Camera</span>
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Timer & Turnout Bar */}
            <div className="flex flex-wrap items-center justify-center gap-8 text-center pt-2">
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold block">Time Remaining</span>
                <span className="font-mono text-3xl font-black text-amber-300">
                  {formatTimer(timeRemainingSeconds)}
                </span>
              </div>
              <div className="w-px h-10 bg-slate-800" />
              <div>
                <span className="text-xs text-slate-400 uppercase font-semibold block">Verified Present</span>
                <span className="font-mono text-3xl font-black text-emerald-400">
                  {activeSession.presentCount} / {activeSession.totalEligibleStudents}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Instruction */}
          <div className="border-t border-slate-800 pt-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400">
            <span>Automatic GPS Verification requires location permission on student devices.</span>
            <span>K.C.T. Engineering College, Kalaburagi</span>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TEACHER MANUAL OVERRIDE MODAL */}
      {/* ========================================================= */}
      {overrideModalOpen && activeSession && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                  <UserCheck className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-serif text-base font-bold text-slate-900">
                    Teacher Manual Attendance Override
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Mark present a student who experienced GPS error, weak signal, or dead battery.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOverrideModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Search Unmarked Student *
                </label>
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by student name or USN..."
                    value={overrideQuery}
                    onChange={(e) => setOverrideQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <select
                  value={overrideStudentId}
                  onChange={(e) => setOverrideStudentId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                  size={5}
                >
                  {absentStudentsForOverride.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.usn} - {st.name} ({st.departmentCode} Sem {st.semester})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Showing {absentStudentsForOverride.length} students yet to be verified for this session.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Reason for Manual Override *
                </label>
                <textarea
                  rows={2}
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g. Student physical presence verified; mobile GPS reported weak satellite lock"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOverrideModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-800 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleManualOverride}
                  disabled={!overrideStudentId}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-colors"
                >
                  Confirm Manual Check-in
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* FINALIZE & SAVE TO PERMANENT REGISTER MODAL */}
      {/* ========================================================= */}
      {finalizeModalOpen && activeSession && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-emerald-600" />
                <span>Save to Permanent Attendance Register</span>
              </h3>
              <button
                type="button"
                onClick={() => setFinalizeModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600 leading-relaxed">
                This will end the active smart session and compile the permanent lecture roll call:
              </p>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subject:</span>
                  <strong className="text-slate-900">{activeSession.subjectCode}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Verified Present:</span>
                  <strong className="text-emerald-700">{activeSession.presentCount} Students</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Marked Absent:</span>
                  <strong className="text-rose-700">{Math.max(0, activeSession.totalEligibleStudents - activeSession.presentCount)} Students</strong>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Class Timetable Slot *
                </label>
                <select
                  value={finalizeSlot}
                  onChange={(e) => setFinalizeSlot(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                >
                  {timeSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFinalizeModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-800 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleFinalizeToRegister}
                  className="px-5 py-2 bg-blue-950 hover:bg-blue-900 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-amber-400" />
                  <span>Save Register</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
