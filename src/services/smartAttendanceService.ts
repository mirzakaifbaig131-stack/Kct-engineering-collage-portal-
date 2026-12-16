import {
  SmartAttendanceSession,
  StudentAttendanceEntry,
  Student,
  Subject,
  AttendanceSession,
  ClassroomLocation
} from '../types/index.ts';
import { LocalDataService } from './localStorageData.ts';
import { OfflineAttendanceDb } from './offlineAttendanceDb.ts';
import { AttendanceSyncService } from './attendanceSyncService.ts';
import {
  generateTemporaryAttendanceCode,
  verifyStudentAttendanceSubmission,
  AttendanceVerificationResult
} from '../utils/attendance.ts';
import {
  mergeSmartSessionEntries,
  sanitizeForFirestore
} from '../utils/attendanceSync.ts';
import {
  auth,
  db,
  isFirebaseActive,
  handleFirestoreError,
  OperationType
} from '../lib/firebase.ts';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  runTransaction,
  setDoc,
  updateDoc,
  getDocs,
  query,
  where,
  onSnapshot
} from 'firebase/firestore';

// Multi-tab / local event broadcast channel
const channel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('kct_smart_attendance_channel')
    : null;

const inTabListeners = new Set<() => void>();

function notifySmartSessionChange(payload?: Record<string, unknown>): void {
  if (payload) {
    channel?.postMessage(payload);
  }
  inTabListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore individual subscriber errors
    }
  });
}

let smartAutoSyncInitialized = false;

function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function hasFirebaseAuthSession(): boolean {
  return Boolean(isFirebaseActive && db && auth?.currentUser);
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function mirrorSmartSessionsToIndexedDb(): void {
  const all = LocalDataService.getSmartAttendanceSessions();
  void OfflineAttendanceDb.saveSmartSessions(all);
}

export const SmartAttendanceService = {
  /**
   * Starts automatic background publishing for pending/failed Smart GPS sessions
   * whenever Google Faculty Admin authentication completes or internet returns.
   */
  startAutoSync(): void {
    if (smartAutoSyncInitialized || typeof window === 'undefined') return;
    smartAutoSyncInitialized = true;

    const triggerSync = () => {
      if (isBrowserOnline() && hasFirebaseAuthSession()) {
        void this.syncPendingSmartSessions();
      }
    };

    window.addEventListener('online', triggerSync);

    if (isFirebaseActive && auth) {
      onAuthStateChanged(auth, (user) => {
        if (user && isBrowserOnline()) {
          void this.syncPendingSmartSessions();
        }
      });
    }
  },

  /**
   * Publishes any locally pending/failed active Smart GPS sessions to Firestore
   * once authenticated with Google Faculty Admin.
   */
  async syncPendingSmartSessions(): Promise<number> {
    if (!isBrowserOnline() || !hasFirebaseAuthSession() || !db) return 0;

    const now = new Date();
    const candidates = LocalDataService.getSmartAttendanceSessions().filter(
      (s) =>
        (s.syncStatus === 'pending' || s.syncStatus === 'failed') &&
        s.isActive &&
        now <= new Date(s.expiresAt)
    );

    let syncedCount = 0;
    for (const sess of candidates) {
      const updated = await this.retrySyncSmartSession(sess.id);
      if (updated?.syncStatus === 'synced') {
        syncedCount += 1;
      }
    }
    return syncedCount;
  },

  /**
   * Creates a new Online GPS Attendance Session and publishes it to Firebase Firestore.
   * Requires active internet connectivity so students on separate devices can join and verify via GPS.
   */
  async createSession(params: {
    departmentCode: string;
    semester: number;
    section: string;
    subject: Subject;
    classroom: ClassroomLocation;
    durationMinutes: number;
    radiusMeters: number;
    maxAccuracyMeters: number;
    teacherEmail: string;
    teacherName?: string;
    totalEligibleStudents: number;
  }): Promise<SmartAttendanceSession> {
    if (!isBrowserOnline()) {
      throw new Error(
        'Online GPS Attendance requires an active internet connection so students can join with the temporary code. Switch to Offline Manual Attendance to record attendance without internet.'
      );
    }

    const id = `smart-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const code = generateTemporaryAttendanceCode();
    const now = new Date();
    const nowIso = now.toISOString();
    const safeDuration = clampNumber(params.durationMinutes, 1, 240, 15);
    const safeRadius = clampNumber(params.radiusMeters, 25, 5000, 100);
    const safeMaxAccuracy = clampNumber(params.maxAccuracyMeters, 50, 1000, 500);
    const expiresAt = new Date(now.getTime() + safeDuration * 60 * 1000).toISOString();

    let session: SmartAttendanceSession = {
      id,
      code,
      departmentCode: params.departmentCode,
      semester: params.semester,
      section: params.section,
      subjectId: params.subject.id,
      subjectCode: params.subject.code,
      subjectName: params.subject.name,
      classroomName: params.classroom.name,
      centerLatitude: params.classroom.latitude,
      centerLongitude: params.classroom.longitude,
      radiusMeters: safeRadius,
      maxAccuracyMeters: safeMaxAccuracy,
      durationMinutes: safeDuration,
      startTime: nowIso,
      expiresAt,
      isActive: true,
      teacherEmail: params.teacherEmail,
      teacherName: params.teacherName || params.teacherEmail,
      totalEligibleStudents: clampNumber(params.totalEligibleStudents, 0, 300, 0),
      presentCount: 0,
      entries: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'syncing'
    };

    // Persist locally immediately so refresh/restart never drops the active session
    LocalDataService.saveSmartSession(session);
    mirrorSmartSessionsToIndexedDb();

    // Publish to Firestore only when authenticated with a real Firebase Faculty/Admin session
    if (hasFirebaseAuthSession() && db) {
      try {
        const cleanPayload = sanitizeForFirestore({
          ...session,
          syncStatus: 'synced',
          lastSyncedAt: nowIso
        });
        await Promise.race([
          setDoc(doc(db, 'smartAttendanceSessions', id), cleanPayload),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Firestore publish timeout')), 8000)
          )
        ]);
        session = {
          ...session,
          syncStatus: 'synced',
          lastSyncedAt: new Date().toISOString(),
          syncError: undefined
        };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `smartAttendanceSessions/${id}`);
        } catch {
          // Recorded on session syncError below
        }
        const message = err instanceof Error ? err.message : 'Firebase sync failed';
        session = {
          ...session,
          syncStatus: 'failed',
          syncError: message.toLowerCase().includes('permission')
            ? 'Faculty Google Admin login required to publish live GPS session to Firebase.'
            : 'Saved on this device; Firebase cloud publish failed. Tap Retry Sync.'
        };
      }
      LocalDataService.saveSmartSession(session);
      mirrorSmartSessionsToIndexedDb();
    } else {
      // Local Development Admin mode (no Firebase Auth token): keep cleanly saved locally as 'pending'
      session = {
        ...session,
        syncStatus: 'pending',
        syncError: undefined
      };
      LocalDataService.saveSmartSession(session);
      mirrorSmartSessionsToIndexedDb();
    }

    notifySmartSessionChange({ type: 'SESSION_CREATED', session });
    return session;
  },

  /**
   * Retries publishing a pending or failed Smart GPS session to Firebase Firestore.
   */
  async retrySyncSmartSession(sessionId: string): Promise<SmartAttendanceSession | null> {
    const sessions = LocalDataService.getSmartAttendanceSessions();
    const existing = sessions.find((s) => s.id === sessionId);
    if (!existing || !isBrowserOnline() || !isFirebaseActive || !db) {
      return existing || null;
    }

    if (!auth?.currentUser) {
      const pendingLocal: SmartAttendanceSession = {
        ...existing,
        syncStatus: 'pending',
        syncError: 'Connect your Google Faculty Admin account to publish this live session to Firebase.'
      };
      LocalDataService.saveSmartSession(pendingLocal);
      mirrorSmartSessionsToIndexedDb();
      return pendingLocal;
    }

    const syncingSession: SmartAttendanceSession = {
      ...existing,
      syncStatus: 'syncing',
      syncError: undefined
    };
    LocalDataService.saveSmartSession(syncingSession);
    mirrorSmartSessionsToIndexedDb();

    try {
      const syncedAt = new Date().toISOString();
      const payload = sanitizeForFirestore({
        ...existing,
        radiusMeters: clampNumber(existing.radiusMeters, 25, 5000, 100),
        maxAccuracyMeters: clampNumber(existing.maxAccuracyMeters, 50, 1000, 500),
        durationMinutes: clampNumber(existing.durationMinutes, 1, 240, 15),
        updatedAt: syncedAt,
        syncStatus: 'synced',
        lastSyncedAt: syncedAt
      });
      delete payload.syncError;

      await setDoc(doc(db, 'smartAttendanceSessions', existing.id), payload);
      const synced: SmartAttendanceSession = {
        ...existing,
        updatedAt: syncedAt,
        syncStatus: 'synced',
        lastSyncedAt: syncedAt,
        syncError: undefined
      };
      LocalDataService.saveSmartSession(synced);
      mirrorSmartSessionsToIndexedDb();
      notifySmartSessionChange({ type: 'SESSION_SYNCED', session: synced });
      return synced;
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `smartAttendanceSessions/${existing.id}`);
      } catch {
        // Captured below
      }
      const failed: SmartAttendanceSession = {
        ...existing,
        syncStatus: 'failed',
        syncError:
          err instanceof Error && err.message.toLowerCase().includes('permission')
            ? 'Sign in with your Google Faculty Admin account to publish to Firebase.'
            : 'Unable to reach Firebase. Retry when connection stabilizes.'
      };
      LocalDataService.saveSmartSession(failed);
      mirrorSmartSessionsToIndexedDb();
      return failed;
    }
  },

  /**
   * Finds an active live session directly by its 6-digit temporary code (Firestore + local cache).
   * Allows students to join immediately by code even before real-time radar hydration completes.
   */
  async findActiveSessionByCode(codeInput: string): Promise<SmartAttendanceSession | null> {
    const cleanCode = (codeInput || '').trim().toUpperCase();
    if (cleanCode.length < 4) return null;

    const now = new Date();
    const localMatch = LocalDataService.getSmartAttendanceSessions().find(
      (s) =>
        s.isActive &&
        (s.code || '').trim().toUpperCase() === cleanCode &&
        now <= new Date(s.expiresAt)
    );

    if (isFirebaseActive && db && isBrowserOnline()) {
      try {
        const q = query(
          collection(db, 'smartAttendanceSessions'),
          where('code', '==', cleanCode),
          where('isActive', '==', true),
          limit(5)
        );
        const snap = await Promise.race([
          getDocs(q),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Code lookup timeout')), 5000))
        ]);
        if (!snap.empty) {
          const validDoc = snap.docs
            .map((d) => ({
              ...(d.data() as SmartAttendanceSession),
              id: d.id,
              syncStatus: 'synced' as const
            }))
            .find((s) => s.isActive && now <= new Date(s.expiresAt));
          if (validDoc) {
            LocalDataService.saveSmartSession(validDoc);
            mirrorSmartSessionsToIndexedDb();
            return validDoc;
          }
        }
      } catch (err) {
        console.warn('Firestore direct code lookup fallback to local cache:', err);
      }
    }

    return localMatch || null;
  },

  /**
   * Retrieves active sessions matching class criteria
   */
  getActiveSessions(filters?: {
    departmentCode?: string;
    semester?: number;
    section?: string;
  }): SmartAttendanceSession[] {
    const sessions = LocalDataService.getSmartAttendanceSessions();
    const now = new Date();

    return sessions.filter((s) => {
      if (!s.isActive) return false;
      if (now > new Date(s.expiresAt)) return false;

      if (filters?.departmentCode && s.departmentCode !== filters.departmentCode) {
        return false;
      }
      if (filters?.semester && s.semester !== filters.semester) {
        return false;
      }
      if (filters?.section && s.section.toUpperCase() !== filters.section.toUpperCase()) {
        return false;
      }

      return true;
    });
  },

  /**
   * Listens to active smart sessions with real-time updates via Firestore, IndexedDB recovery, and BroadcastChannel
   */
  subscribeToActiveSessions(
    callback: (sessions: SmartAttendanceSession[]) => void,
    filters?: { departmentCode?: string; semester?: number; section?: string }
  ): () => void {
    this.startAutoSync();

    // Immediate local emission
    callback(this.getActiveSessions(filters));

    // Hydrate from IndexedDB if localStorage was cleared after restart
    void OfflineAttendanceDb.getSmartSessions().then((idbSessions) => {
      if (!idbSessions || idbSessions.length === 0) return;
      const local = LocalDataService.getSmartAttendanceSessions();
      if (local.length === 0) {
        LocalDataService.saveSmartAttendanceSessions(idbSessions);
        callback(this.getActiveSessions(filters));
      }
    });

    // Listen to same-tab updates & cross-tab BroadcastChannel
    const emitLocal = () => {
      callback(this.getActiveSessions(filters));
    };
    inTabListeners.add(emitLocal);

    const handleBroadcast = (event: MessageEvent) => {
      if (event.data?.type) {
        emitLocal();
      }
    };
    channel?.addEventListener('message', handleBroadcast);

    // Listen to Firestore real-time active sessions when online
    let unsubscribeFirestore = () => {};
    if (isFirebaseActive && db) {
      try {
        const q = query(
          collection(db, 'smartAttendanceSessions'),
          where('isActive', '==', true),
          limit(50)
        );

        unsubscribeFirestore = onSnapshot(
          q,
          (snapshot) => {
            const remote = snapshot.docs.map((d) => ({
              ...(d.data() as SmartAttendanceSession),
              id: d.id,
              syncStatus: 'synced' as const
            }));
            const remoteIds = new Set(remote.map((r) => r.id));
            const local = LocalDataService.getSmartAttendanceSessions();
            const map = new Map<string, SmartAttendanceSession>();

            // Reconcile local cache: any previously synced session that is no longer active in Firestore
            // was ended/finalized by the teacher on another device — close it locally immediately.
            local.forEach((s) => {
              if (s.isActive && s.syncStatus === 'synced' && !remoteIds.has(s.id)) {
                map.set(s.id, {
                  ...s,
                  isActive: false,
                  endedAt: s.endedAt || new Date().toISOString()
                });
              } else {
                map.set(s.id, s);
              }
            });

            remote.forEach((remoteSess) => {
              const prev = map.get(remoteSess.id);
              if (prev) {
                // Union entries so neither local nor remote verified check-ins are lost
                let mergedEntries = [...(remoteSess.entries || [])];
                (prev.entries || []).forEach((entry) => {
                  const merged = mergeSmartSessionEntries(mergedEntries, entry);
                  mergedEntries = merged.entries;
                });
                map.set(remoteSess.id, {
                  ...remoteSess,
                  entries: mergedEntries,
                  presentCount: mergedEntries.length,
                  syncStatus: 'synced'
                });
              } else {
                map.set(remoteSess.id, remoteSess);
              }
            });

            const merged = Array.from(map.values()).sort((a, b) =>
              (b.startTime || '').localeCompare(a.startTime || '')
            );
            LocalDataService.saveSmartAttendanceSessions(merged);
            mirrorSmartSessionsToIndexedDb();
            callback(this.getActiveSessions(filters));
          },
          (err) => {
            console.info('Smart GPS listener paused (offline or unavailable):', err.message);
          }
        );
      } catch (e) {
        console.warn('Firestore smart session subscription unavailable:', e);
      }
    }

    return () => {
      inTabListeners.delete(emitLocal);
      channel?.removeEventListener('message', handleBroadcast);
      unsubscribeFirestore();
    };
  },

  /**
   * Submits student attendance with strict own-ID lock, duplicate prevention,
   * atomic Firestore transaction (concurrent-safe across dozens of students), and GPS verification.
   */
  async submitAttendance(params: {
    sessionId?: string;
    student: Student;
    authenticatedStudentId: string;
    deviceId?: string;
    submittedCode: string;
    location: {
      latitude: number;
      longitude: number;
      accuracy: number;
    };
  }): Promise<AttendanceVerificationResult> {
    const { student, authenticatedStudentId, deviceId, submittedCode, location } = params;

    if (!isBrowserOnline()) {
      return {
        isSuccess: false,
        errorCode: 'SESSION_INACTIVE',
        errorReason:
          'Internet connection is required for Online GPS Attendance check-in. Please reconnect or ask your faculty to mark you via Offline Manual Attendance.'
      };
    }

    // Strict own-ID check before querying or writing
    if (!authenticatedStudentId || !student || student.id !== authenticatedStudentId) {
      return {
        isSuccess: false,
        errorCode: 'ID_MISMATCH',
        errorReason:
          'Security Violation: Attendance can only be submitted for your own logged-in Student ID.'
      };
    }

    // Resolve target session by explicit sessionId or directly by the 6-digit temporary code
    let resolvedSessionId = params.sessionId;
    let session = resolvedSessionId
      ? LocalDataService.getSmartAttendanceSessions().find((s) => s.id === resolvedSessionId)
      : undefined;

    if (!resolvedSessionId) {
      const matchedByCode = await this.findActiveSessionByCode(submittedCode);
      if (matchedByCode) {
        session = matchedByCode;
        resolvedSessionId = matchedByCode.id;
      }
    }

    // Check authoritative Firestore document when online
    let existsInFirestore = false;
    if (resolvedSessionId && isFirebaseActive && db) {
      try {
        const snap = await Promise.race([
          getDoc(doc(db, 'smartAttendanceSessions', resolvedSessionId)),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Fetch timeout')), 6000))
        ]);
        if (snap.exists()) {
          existsInFirestore = true;
          const remote: SmartAttendanceSession = {
            ...(snap.data() as SmartAttendanceSession),
            id: snap.id,
            syncStatus: 'synced'
          };
          session = remote;
          LocalDataService.saveSmartSession(remote);
        }
      } catch {
        // Fallback to local session if direct fetch timed out
      }
    }

    if (!session || !resolvedSessionId) {
      return {
        isSuccess: false,
        errorCode: 'SESSION_INACTIVE',
        errorReason:
          'No active live attendance session was found for this code. Confirm the 6-digit code with your faculty and make sure the session is still open.'
      };
    }

    // Pre-verify locally before running transaction (gives instant, exact feedback for GPS/code/class mismatches)
    const preCheck = verifyStudentAttendanceSubmission({
      student,
      authenticatedStudentId,
      deviceId,
      session,
      submittedCode,
      location
    });

    if (!preCheck.isSuccess || !preCheck.entry) {
      return preCheck;
    }

    // Atomic Firestore transaction so concurrent students never overwrite each other
    if (isFirebaseActive && db && (existsInFirestore || session.syncStatus === 'synced')) {
      const firestoreDb = db;
      const sessionRef = doc(firestoreDb, 'smartAttendanceSessions', resolvedSessionId);

      try {
        type TxOutcome = {
          result: AttendanceVerificationResult;
          committedSession: SmartAttendanceSession | null;
        };

        const outcome = await Promise.race([
          runTransaction<TxOutcome>(firestoreDb, async (transaction) => {
            const liveSnap = await transaction.get(sessionRef);
            if (!liveSnap.exists()) {
              return {
                result: {
                  isSuccess: false,
                  errorCode: 'SESSION_INACTIVE',
                  errorReason: 'This attendance session was closed or removed by the instructor.'
                },
                committedSession: null
              };
            }

            const liveSession: SmartAttendanceSession = {
              ...(liveSnap.data() as SmartAttendanceSession),
              id: liveSnap.id,
              syncStatus: 'synced'
            };

            // Authoritative re-verification against live server entries
            const liveVerify = verifyStudentAttendanceSubmission({
              student,
              authenticatedStudentId,
              deviceId,
              session: liveSession,
              submittedCode,
              location
            });

            if (!liveVerify.isSuccess || !liveVerify.entry) {
              return { result: liveVerify, committedSession: null };
            }

            const mergedCheck = mergeSmartSessionEntries(liveSession.entries || [], liveVerify.entry);
            if (!mergedCheck.added) {
              return {
                result: {
                  isSuccess: false,
                  errorCode:
                    mergedCheck.reason === 'DEVICE_ALREADY_USED'
                      ? 'DEVICE_ALREADY_USED'
                      : 'ALREADY_RECORDED',
                  errorReason:
                    mergedCheck.reason === 'DEVICE_ALREADY_USED'
                      ? 'Anti-proxy protection: This device has already submitted attendance for another student in this lecture session.'
                      : 'Your attendance has already been recorded for this lecture session.'
                },
                committedSession: null
              };
            }

            const nowIso = new Date().toISOString();
            const cleanEntries = sanitizeForFirestore(mergedCheck.entries);

            transaction.update(sessionRef, {
              entries: cleanEntries,
              presentCount: cleanEntries.length,
              updatedAt: nowIso
            });

            return {
              result: liveVerify,
              committedSession: {
                ...liveSession,
                entries: mergedCheck.entries,
                presentCount: mergedCheck.entries.length,
                updatedAt: nowIso,
                syncStatus: 'synced',
                lastSyncedAt: nowIso
              }
            };
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Firestore transaction timeout')), 10000)
          )
        ]);

        if (outcome.result.isSuccess && outcome.committedSession && outcome.result.entry) {
          LocalDataService.saveSmartSession(outcome.committedSession);
          mirrorSmartSessionsToIndexedDb();
          notifySmartSessionChange({
            type: 'STUDENT_JOINED',
            sessionId: resolvedSessionId,
            entry: outcome.result.entry
          });
        }
        return outcome.result;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `smartAttendanceSessions/${resolvedSessionId}`);
        } catch {
          // Return clear error to student if cloud commit failed
        }
        return {
          isSuccess: false,
          errorCode: 'SESSION_INACTIVE',
          errorReason:
            'Could not save your GPS check-in to Firebase. Please check your internet connection and tap Retry.'
        };
      }
    }

    // Local-only fallback (when teacher is testing in Local Development Admin mode without Firebase publish)
    const mergedCheck = mergeSmartSessionEntries(session.entries, preCheck.entry);
    if (!mergedCheck.added) {
      return {
        isSuccess: false,
        errorCode:
          mergedCheck.reason === 'DEVICE_ALREADY_USED'
            ? 'DEVICE_ALREADY_USED'
            : 'ALREADY_RECORDED',
        errorReason:
          mergedCheck.reason === 'DEVICE_ALREADY_USED'
            ? 'Anti-proxy protection: This device has already submitted attendance for another student in this lecture session.'
            : 'Your attendance has already been recorded for this lecture session.'
      };
    }

    const updatedLocalSession: SmartAttendanceSession = {
      ...session,
      entries: mergedCheck.entries,
      presentCount: mergedCheck.entries.length,
      updatedAt: new Date().toISOString()
    };

    LocalDataService.saveSmartSession(updatedLocalSession);
    mirrorSmartSessionsToIndexedDb();

    notifySmartSessionChange({
      type: 'STUDENT_JOINED',
      sessionId: session.id,
      entry: preCheck.entry
    });

    return preCheck;
  },

  /**
   * Re-pins an active session's GPS coordinates (e.g. if teacher calibrated live GPS after launch).
   */
  async updateSessionLocation(params: {
    sessionId: string;
    latitude: number;
    longitude: number;
    classroomName?: string;
    radiusMeters?: number;
  }): Promise<SmartAttendanceSession | null> {
    const sessions = LocalDataService.getSmartAttendanceSessions();
    const session = sessions.find((s) => s.id === params.sessionId);
    if (!session) return null;

    const nowIso = new Date().toISOString();
    const nextRadius =
      params.radiusMeters !== undefined
        ? clampNumber(params.radiusMeters, 25, 5000, session.radiusMeters)
        : session.radiusMeters;
    const nextName = params.classroomName || session.classroomName;

    const updatedSession: SmartAttendanceSession = {
      ...session,
      centerLatitude: params.latitude,
      centerLongitude: params.longitude,
      classroomName: nextName,
      radiusMeters: nextRadius,
      updatedAt: nowIso
    };

    LocalDataService.saveSmartSession(updatedSession);
    mirrorSmartSessionsToIndexedDb();

    if (hasFirebaseAuthSession() && db && session.syncStatus === 'synced' && isBrowserOnline()) {
      try {
        await updateDoc(doc(db, 'smartAttendanceSessions', session.id), {
          centerLatitude: params.latitude,
          centerLongitude: params.longitude,
          classroomName: nextName,
          radiusMeters: nextRadius,
          updatedAt: nowIso
        });
      } catch (err) {
        console.warn('Classroom GPS re-pin saved locally:', err);
      }
    }

    notifySmartSessionChange({ type: 'SESSION_UPDATED', session: updatedSession });
    return updatedSession;
  },

  /**
   * Teacher manual check-in override for a student (e.g. GPS error or device issue)
   */
  async recordTeacherManualOverride(params: {
    sessionId: string;
    student: Student;
    teacherEmail: string;
    reason: string;
  }): Promise<{ success: boolean; message: string; entry?: StudentAttendanceEntry }> {
    const { sessionId, student, teacherEmail, reason } = params;
    const session = LocalDataService.getSmartAttendanceSessions().find((s) => s.id === sessionId);

    if (!session) {
      return { success: false, message: 'Session not found.' };
    }

    const entry: StudentAttendanceEntry = {
      studentId: student.id,
      usn: student.usn,
      studentName: student.name,
      status: 'present',
      method: 'manual',
      verifiedAt: new Date().toISOString(),
      remarks: `Teacher Manual Override: ${reason || 'Physical attendance confirmed in classroom'}`,
      correctedBy: teacherEmail,
      correctionReason: reason || 'Teacher verified presence manually',
      correctedAt: new Date().toISOString()
    };

    if (hasFirebaseAuthSession() && db && session.syncStatus === 'synced' && isBrowserOnline()) {
      const firestoreDb = db;
      const sessionRef = doc(firestoreDb, 'smartAttendanceSessions', sessionId);
      try {
        let alreadyExists = false;
        let syncedUpdated: SmartAttendanceSession | null = null;

        await runTransaction(firestoreDb, async (transaction) => {
          const liveSnap = await transaction.get(sessionRef);
          const baseSession = liveSnap.exists()
            ? ({ ...(liveSnap.data() as SmartAttendanceSession), id: liveSnap.id } as SmartAttendanceSession)
            : session;

          const mergedCheck = mergeSmartSessionEntries(baseSession.entries || [], entry);
          if (!mergedCheck.added) {
            alreadyExists = true;
            return;
          }

          const nowIso = new Date().toISOString();
          const cleanEntries = sanitizeForFirestore(mergedCheck.entries);
          if (liveSnap.exists()) {
            transaction.update(sessionRef, {
              entries: cleanEntries,
              presentCount: cleanEntries.length,
              updatedAt: nowIso
            });
          }

          syncedUpdated = {
            ...baseSession,
            entries: mergedCheck.entries,
            presentCount: mergedCheck.entries.length,
            updatedAt: nowIso,
            syncStatus: 'synced'
          };
        });

        if (alreadyExists) {
          return { success: false, message: 'Student is already recorded present.' };
        }
        if (syncedUpdated) {
          LocalDataService.saveSmartSession(syncedUpdated);
          mirrorSmartSessionsToIndexedDb();
          notifySmartSessionChange({ type: 'STUDENT_OVERRIDE', sessionId, entry });
          return {
            success: true,
            message: `Marked ${student.name} present with teacher verification.`,
            entry
          };
        }
      } catch (e) {
        console.warn('Override falling back to local save:', e);
      }
    }

    const mergedCheck = mergeSmartSessionEntries(session.entries, entry);
    if (!mergedCheck.added) {
      return { success: false, message: 'Student is already recorded present.' };
    }

    const updatedSession: SmartAttendanceSession = {
      ...session,
      entries: mergedCheck.entries,
      presentCount: mergedCheck.entries.length,
      updatedAt: new Date().toISOString()
    };

    LocalDataService.saveSmartSession(updatedSession);
    mirrorSmartSessionsToIndexedDb();

    notifySmartSessionChange({
      type: 'STUDENT_OVERRIDE',
      sessionId,
      entry
    });

    return {
      success: true,
      message: `Marked ${student.name} present with teacher verification.`,
      entry
    };
  },

  /**
   * Ends an active smart attendance session
   */
  async endSession(sessionId: string): Promise<SmartAttendanceSession | null> {
    const ended = LocalDataService.endSmartSession(sessionId);
    mirrorSmartSessionsToIndexedDb();

    if (hasFirebaseAuthSession() && db && ended && ended.syncStatus === 'synced' && isBrowserOnline()) {
      try {
        await updateDoc(doc(db, 'smartAttendanceSessions', sessionId), {
          isActive: false,
          endedAt: ended.endedAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Session ended locally:', err);
      }
    }

    notifySmartSessionChange({ type: 'SESSION_ENDED', sessionId });
    return ended;
  },

  /**
   * Extends active session duration by additional minutes (capped at 240 mins per Firestore schema)
   */
  async extendSession(
    sessionId: string,
    additionalMinutes = 5
  ): Promise<SmartAttendanceSession | null> {
    const sessions = LocalDataService.getSmartAttendanceSessions();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session || !session.isActive) return null;

    const currentExpiry = new Date(session.expiresAt).getTime();
    const now = Date.now();
    const baseTime = currentExpiry > now ? currentExpiry : now;
    const newExpiry = new Date(baseTime + additionalMinutes * 60 * 1000).toISOString();
    const nextDuration = clampNumber(session.durationMinutes + additionalMinutes, 1, 240, 60);

    const updatedSession: SmartAttendanceSession = {
      ...session,
      expiresAt: newExpiry,
      durationMinutes: nextDuration,
      updatedAt: new Date().toISOString()
    };

    LocalDataService.saveSmartSession(updatedSession);
    mirrorSmartSessionsToIndexedDb();

    if (hasFirebaseAuthSession() && db && session.syncStatus === 'synced' && isBrowserOnline()) {
      try {
        await updateDoc(doc(db, 'smartAttendanceSessions', sessionId), {
          expiresAt: newExpiry,
          durationMinutes: nextDuration,
          updatedAt: updatedSession.updatedAt
        });
      } catch (e) {
        console.warn('Session extension saved locally:', e);
      }
    }

    notifySmartSessionChange({ type: 'SESSION_EXTENDED', session: updatedSession });
    return updatedSession;
  },

  /**
   * Converts a Smart GPS Session into a permanent official AttendanceSession record (Register)
   * using AttendanceSyncService for deterministic duplicate prevention, durable offline persistence,
   * and automatic Firebase sync with retry support.
   */
  async finalizeSmartSessionToRegister(params: {
    smartSession: SmartAttendanceSession;
    allClassStudents: Student[];
    slotOrHour: string;
    teacherEmail: string;
  }): Promise<AttendanceSession> {
    const { allClassStudents, slotOrHour, teacherEmail } = params;
    let smartSession = params.smartSession;

    // Pull freshest live Firestore check-ins before finalizing so last-second student verifications are included
    if (isFirebaseActive && db && isBrowserOnline() && smartSession.syncStatus === 'synced') {
      try {
        const snap = await Promise.race([
          getDoc(doc(db, 'smartAttendanceSessions', smartSession.id)),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Finalize fetch timeout')), 4000))
        ]);
        if (snap.exists()) {
          const remote = snap.data() as SmartAttendanceSession;
          let mergedEntries = [...(remote.entries || [])];
          (smartSession.entries || []).forEach((entry) => {
            mergedEntries = mergeSmartSessionEntries(mergedEntries, entry).entries;
          });
          smartSession = {
            ...smartSession,
            entries: mergedEntries,
            presentCount: mergedEntries.length
          };
        }
      } catch {
        // Proceed with local entries if Firestore fetch timed out
      }
    }

    const classRoster = allClassStudents.filter(
      (s) =>
        s.departmentCode === smartSession.departmentCode &&
        s.semester === smartSession.semester &&
        s.section.toUpperCase() === smartSession.section.toUpperCase() &&
        s.isActive !== false
    );

    const verifiedEntriesMap = new Map<string, StudentAttendanceEntry>();
    smartSession.entries.forEach((e) => {
      verifiedEntriesMap.set(e.usn.trim().toUpperCase(), e);
    });

    const fullEntries: StudentAttendanceEntry[] = classRoster.map((student) => {
      const verified = verifiedEntriesMap.get(student.usn.trim().toUpperCase());
      if (verified) {
        return verified;
      }
      return {
        studentId: student.id,
        usn: student.usn,
        studentName: student.name,
        status: 'absent',
        method: 'automatic_gps',
        remarks: 'Not verified during GPS session'
      };
    });

    const presentCount = fullEntries.filter((e) => e.status === 'present').length;
    const absentCount = fullEntries.filter((e) => e.status === 'absent').length;
    const todayDate =
      smartSession.startTime.split('T')[0] || new Date().toISOString().split('T')[0];
    const nowIso = new Date().toISOString();

    const saveResult = await AttendanceSyncService.saveSessionOfflineFirst({
      departmentCode: smartSession.departmentCode,
      semester: smartSession.semester,
      section: smartSession.section,
      subjectId: smartSession.subjectId,
      subjectCode: smartSession.subjectCode,
      subjectName: smartSession.subjectName,
      date: todayDate,
      slotOrHour: slotOrHour || 'Hour 1 (09:00 - 10:00 AM)',
      entries: fullEntries,
      totalStudents: fullEntries.length,
      presentCount,
      absentCount,
      lateCount: 0,
      excusedCount: 0,
      recordedBy: teacherEmail,
      method: 'automatic_gps',
      smartSessionId: smartSession.id,
      classroomName: smartSession.classroomName,
      notes: `Smart GPS Attendance session conducted at ${smartSession.classroomName} (Code: ${smartSession.code}). Verified ${presentCount} students present.`,
      createdAt: nowIso,
      updatedAt: nowIso
    });

    // Close smart session
    await this.endSession(smartSession.id);

    return saveResult.savedSession;
  }
};
