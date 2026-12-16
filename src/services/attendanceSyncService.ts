import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseActive,
  OperationType
} from '../lib/firebase.ts';
import type {
  AttendanceSession,
  AttendanceSyncQueueItem,
  AttendanceSyncStatus
} from '../types/index.ts';
import { LocalDataService } from './localStorageData.ts';
import { OfflineAttendanceDb } from './offlineAttendanceDb.ts';
import { getAdminApiToken } from '../lib/adminSessionToken.ts';
import {
  buildAttendanceDedupeKey,
  buildDeterministicSessionId,
  computeSyncSummary,
  enqueueOrCoalesceSyncItem,
  mergeRemoteWithLocalSessions,
  sanitizeForFirestore,
  upsertDeduplicatedSession
} from '../utils/attendanceSync.ts';

const SYNC_QUEUE_STORAGE_KEY = 'kct_attendance_sync_queue_v1';
const LAST_SYNC_STORAGE_KEY = 'kct_attendance_last_sync_v1';

export interface AttendanceSyncSnapshot {
  isOnline: boolean;
  isSyncing: boolean;
  queue: AttendanceSyncQueueItem[];
  sessions: AttendanceSession[];
  lastSyncCompletedAt: string | null;
  summary: {
    pendingCount: number;
    syncingCount: number;
    failedCount: number;
    syncedCount: number;
    totalQueueCount: number;
  };
}

type SyncListener = (snapshot: AttendanceSyncSnapshot) => void;

const syncChannel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel('kct_attendance_sync_channel')
    : null;

function readQueueFromLocalStorage(): AttendanceSyncQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttendanceSyncQueueItem[]) : [];
  } catch {
    return [];
  }
}

function writeQueueToLocalStorage(queue: AttendanceSyncQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch (err) {
    console.warn('Failed to persist sync queue to localStorage:', err);
  }
}

function readLastSyncTime(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_SYNC_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeLastSyncTime(iso: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_SYNC_STORAGE_KEY, iso);
  } catch {
    // Ignore storage quota errors
  }
}

function checkNavigatorOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

function formatSyncFailureReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied') || lower.includes('401')) {
    return 'Administrator sign-in required to sync attendance. Sign in via Admin Login and tap Retry.';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable') || lower.includes('timeout')) {
    return 'Network unavailable while syncing attendance. Will retry automatically when connection stabilizes.';
  }
  if (lower.includes('quota')) {
    return 'Cloud daily write quota reached. Your attendance remains safely stored locally.';
  }
  return raw.length > 180 ? `${raw.slice(0, 177)}...` : raw;
}

class AttendanceSyncEngine {
  private listeners = new Set<SyncListener>();
  private isOnlineState: boolean = checkNavigatorOnline();
  private isSyncingState = false;
  private autoSyncStarted = false;
  private syncInFlight: Promise<{ synced: number; failed: number }> | null = null;
  private cleanupFns: Array<() => void> = [];

  private getQueue(): AttendanceSyncQueueItem[] {
    return readQueueFromLocalStorage();
  }

  private persistQueue(queue: AttendanceSyncQueueItem[]): void {
    writeQueueToLocalStorage(queue);
    void OfflineAttendanceDb.saveSyncQueue(queue);
  }

  private persistSessions(sessions: AttendanceSession[]): void {
    LocalDataService.saveAttendanceSessions(sessions);
    void OfflineAttendanceDb.saveAttendanceSessions(sessions);
  }

  public getSnapshot(): AttendanceSyncSnapshot {
    const queue = this.getQueue();
    const sessions = LocalDataService.getAttendanceSessions();
    return {
      isOnline: this.isOnlineState,
      isSyncing: this.isSyncingState,
      queue,
      sessions,
      lastSyncCompletedAt: readLastSyncTime(),
      summary: computeSyncSummary(queue, sessions)
    };
  }

  private emit(broadcast = true): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((listener) => {
      try {
        listener(snap);
      } catch (err) {
        console.warn('AttendanceSync listener error:', err);
      }
    });
    if (broadcast) {
      syncChannel?.postMessage({ type: 'SYNC_STATE_UPDATED', ts: Date.now() });
    }
  }

  public subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Starts global online/offline listeners, IndexedDB recovery, auth-ready auto-sync,
   * and Firestore hydration. Safe to call multiple times (idempotent).
   */
  public startAutoSync(): void {
    if (this.autoSyncStarted || typeof window === 'undefined') return;
    this.autoSyncStarted = true;
    this.isOnlineState = checkNavigatorOnline();

    // Recover any interrupted 'syncing' items from a previous abrupt refresh/crash
    this.recoverInterruptedSyncItems();

    // Restore from IndexedDB if localStorage was cleared or missing items
    void this.reconcileWithIndexedDb().then(() => {
      if (this.isOnlineState) {
        void this.hydrateFromFirestore().then(() => {
          void this.syncAllPending({ includeFailed: true });
        });
      }
    });

    const handleOnline = () => {
      this.isOnlineState = true;
      this.emit(false);
      void this.syncAllPending({ includeFailed: true }).then(() => {
        void this.hydrateFromFirestore();
      });
    };

    const handleOffline = () => {
      this.isOnlineState = false;
      this.emit(false);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        this.isOnlineState = checkNavigatorOnline();
        if (this.isOnlineState) {
          void this.syncAllPending({ includeFailed: false });
        } else {
          this.emit(false);
        }
      }
    };

    const handleBroadcast = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_STATE_UPDATED') {
        this.emit(false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    syncChannel?.addEventListener('message', handleBroadcast);

    this.cleanupFns.push(() => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      syncChannel?.removeEventListener('message', handleBroadcast);
    });

    // When Firebase Admin auth completes, automatically retry any pending/failed sync items
    if (isFirebaseActive && auth) {
      const unsubAuth = onAuthStateChanged(auth, (user) => {
        if (user && checkNavigatorOnline()) {
          void this.syncAllPending({ includeFailed: true });
        }
      });
      this.cleanupFns.push(unsubAuth);
    }

    // Stream live attendance updates via server SSE so Admin saves appear immediately on the public board
    if (typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource('/api/cms/events');
        es.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as { resource?: string };
            if (payload.resource === 'attendance') {
              void this.hydrateFromFirestore();
            }
          } catch {
            // Ignore malformed keepalive frames
          }
        };
        this.cleanupFns.push(() => es.close());
      } catch {
        // Ignore SSE fallback
      }
    }

    // Stream live attendance sessions from Firestore when active
    if (isFirebaseActive && db) {
      const liveQuery = query(collection(db, 'attendanceSessions'), limit(200));
      const unsubLive = onSnapshot(
        liveQuery,
        (snap) => {
          const remoteSessions = snap.docs.map((d) => ({
            ...(d.data() as AttendanceSession),
            id: d.id
          }));
          const merged = mergeRemoteWithLocalSessions(
            LocalDataService.getAttendanceSessions(),
            remoteSessions,
            this.getQueue()
          );
          this.persistSessions(merged);
          this.emit(false);
        },
        (err) => {
          console.warn('Live attendanceSessions listener fallback to local store:', err);
        }
      );
      this.cleanupFns.push(unsubLive);
    }
  }

  private recoverInterruptedSyncItems(): void {
    const queue = this.getQueue();
    let changed = false;
    const recoveredQueue = queue.map((item) => {
      if (item.status === 'syncing') {
        changed = true;
        return { ...item, status: 'pending' as AttendanceSyncStatus };
      }
      return item;
    });

    const sessions = LocalDataService.getAttendanceSessions();
    let sessionsChanged = false;
    const recoveredSessions = sessions.map((s) => {
      if (s.syncStatus === 'syncing') {
        sessionsChanged = true;
        return { ...s, syncStatus: 'pending' as AttendanceSyncStatus };
      }
      return s;
    });

    if (changed) {
      this.persistQueue(recoveredQueue);
    }
    if (sessionsChanged) {
      this.persistSessions(recoveredSessions);
    }
    if (changed || sessionsChanged) {
      this.emit(false);
    }
  }

  private async reconcileWithIndexedDb(): Promise<void> {
    try {
      const [idbSessions, idbQueue] = await Promise.all([
        OfflineAttendanceDb.getAttendanceSessions(),
        OfflineAttendanceDb.getSyncQueue()
      ]);

      const localQueue = this.getQueue();
      if (idbQueue && idbQueue.length > 0 && localQueue.length === 0) {
        writeQueueToLocalStorage(idbQueue);
      } else if (localQueue.length > 0) {
        await OfflineAttendanceDb.saveSyncQueue(localQueue);
      }

      const localSessions = LocalDataService.getAttendanceSessions();
      if (idbSessions && idbSessions.length > 0) {
        let merged = [...localSessions];
        let modified = false;
        idbSessions.forEach((sess) => {
          const exists = merged.some(
            (l) =>
              l.id === sess.id ||
              (l.dedupeKey || buildAttendanceDedupeKey(l)) ===
                (sess.dedupeKey || buildAttendanceDedupeKey(sess))
          );
          if (!exists) {
            const res = upsertDeduplicatedSession(merged, sess);
            merged = res.sessions;
            modified = true;
          }
        });
        if (modified) {
          LocalDataService.saveAttendanceSessions(merged);
        }
      }
      await OfflineAttendanceDb.saveAttendanceSessions(LocalDataService.getAttendanceSessions());
      this.emit(false);
    } catch (err) {
      console.warn('IndexedDB reconciliation skipped:', err);
    }
  }

  /**
   * Saves an official attendance session (Manual Offline or Finalized Online GPS) locally first
   * (localStorage + IndexedDB), prevents duplicates via canonical dedupeKey, enqueues for Firebase sync,
   * and automatically syncs immediately if online.
   */
  public async saveSessionOfflineFirst(
    sessionInput: Omit<AttendanceSession, 'id' | 'dedupeKey'> & { id?: string; dedupeKey?: string }
  ): Promise<{
    savedSession: AttendanceSession;
    sessions: AttendanceSession[];
    queueItem: AttendanceSyncQueueItem;
    syncOutcome: AttendanceSyncStatus;
    errorMessage?: string;
  }> {
    const dedupeKey = sessionInput.dedupeKey || buildAttendanceDedupeKey(sessionInput);
    const onlineNow = checkNavigatorOnline();
    this.isOnlineState = onlineNow;

    const existingSessions = LocalDataService.getAttendanceSessions();
    const existingMatch = existingSessions.find(
      (s) =>
        (sessionInput.id && s.id === sessionInput.id) ||
        (s.dedupeKey || buildAttendanceDedupeKey(s)) === dedupeKey
    );

    const deterministicId =
      existingMatch?.id || sessionInput.id || buildDeterministicSessionId(sessionInput);

    const preparedSession: AttendanceSession = {
      ...sessionInput,
      id: deterministicId,
      dedupeKey,
      syncStatus: 'pending',
      offlineSaved: !onlineNow,
      syncError: undefined,
      retryCount: existingMatch?.retryCount || 0
    };

    const { sessions: updatedSessions, savedSession } = upsertDeduplicatedSession(
      existingSessions,
      preparedSession
    );
    this.persistSessions(updatedSessions);

    const { queue: updatedQueue, item: queueItem } = enqueueOrCoalesceSyncItem(
      this.getQueue(),
      savedSession,
      'pending'
    );
    this.persistQueue(updatedQueue);
    this.emit(true);

    const adminToken = getAdminApiToken();
    const canSyncServer = Boolean(adminToken);
    const canSyncFirebase = Boolean(isFirebaseActive && db && auth?.currentUser);

    // If offline or neither server Admin token nor Firebase Auth is active, stay safely queued as 'pending'
    if (!onlineNow || (!canSyncServer && !canSyncFirebase)) {
      return {
        savedSession,
        sessions: updatedSessions,
        queueItem,
        syncOutcome: 'pending'
      };
    }

    // Online: immediately attempt real server + cloud sync
    const result = await this.syncSingleItem(queueItem.id);
    const refreshedSessions = LocalDataService.getAttendanceSessions();
    const refreshedSession =
      refreshedSessions.find((s) => s.id === savedSession.id) || savedSession;
    const refreshedQueueItem =
      this.getQueue().find((q) => q.id === queueItem.id) || {
        ...queueItem,
        status: result.status,
        lastError: result.error
      };

    return {
      savedSession: refreshedSession,
      sessions: refreshedSessions,
      queueItem: refreshedQueueItem,
      syncOutcome: result.status,
      errorMessage: result.error
    };
  }

  /**
   * Deletes an attendance session locally and on the server when authenticated.
   */
  public async deleteSession(sessionId: string): Promise<AttendanceSession[]> {
    const remaining = LocalDataService.getAttendanceSessions().filter((s) => s.id !== sessionId);
    this.persistSessions(remaining);
    const remainingQueue = this.getQueue().filter((q) => q.sessionId !== sessionId && q.id !== sessionId);
    this.persistQueue(remainingQueue);
    this.emit(true);

    const adminToken = getAdminApiToken();
    if (checkNavigatorOnline() && adminToken) {
      try {
        await fetch(`/api/admin/attendance/${encodeURIComponent(sessionId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` }
        });
      } catch (err) {
        console.warn('Server attendance deletion skipped:', err);
      }
    }
    return remaining;
  }

  /**
   * Syncs a single queued attendance session to the server API (and Firestore when signed in).
   */
  public async syncSingleItem(
    queueId: string
  ): Promise<{ status: AttendanceSyncStatus; error?: string }> {
    const onlineNow = checkNavigatorOnline();
    this.isOnlineState = onlineNow;

    if (!onlineNow) {
      this.emit(false);
      return { status: 'pending', error: 'Device is offline. Will auto-sync when internet returns.' };
    }

    const adminToken = getAdminApiToken();
    const canSyncServer = Boolean(adminToken);
    const canSyncFirebase = Boolean(isFirebaseActive && db && auth?.currentUser);

    if (!canSyncServer && !canSyncFirebase) {
      this.emit(false);
      return {
        status: 'pending',
        error: 'Sign in via Admin Login to sync pending attendance registers to the server.'
      };
    }

    const queue = this.getQueue();
    const item = queue.find((q) => q.id === queueId || q.sessionId === queueId);
    if (!item) {
      return { status: 'synced' };
    }

    const sessions = LocalDataService.getAttendanceSessions();
    const session = sessions.find(
      (s) =>
        s.id === item.sessionId ||
        (s.dedupeKey || buildAttendanceDedupeKey(s)) === item.dedupeKey
    );

    if (!session) {
      // Orphan queue item whose local session was deleted: clean up
      this.persistQueue(queue.filter((q) => q.id !== item.id));
      this.emit(true);
      return { status: 'synced' };
    }

    const attemptTime = new Date().toISOString();

    // 1. Transition to 'syncing'
    this.updateSessionAndQueueStatus(session.id, item.id, {
      status: 'syncing',
      lastAttemptAt: attemptTime
    });

    try {
      const dedupeKey = session.dedupeKey || buildAttendanceDedupeKey(session);
      let targetDocId = session.id;

      // 2. If Firebase Auth session is active, check duplicate doc ID in Firestore
      if (canSyncFirebase && db) {
        try {
          const dupQuery = query(
            collection(db, 'attendanceSessions'),
            where('dedupeKey', '==', dedupeKey),
            limit(1)
          );
          const dupSnap = await Promise.race([
            getDocs(dupQuery),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Firestore duplicate-check timeout')), 6000)
            )
          ]);
          if (!dupSnap.empty) {
            targetDocId = dupSnap.docs[0].id;
          }
        } catch {
          // Proceed with deterministic session.id
        }
      }

      const syncedAt = new Date().toISOString();
      const payloadToWrite: AttendanceSession = sanitizeForFirestore({
        ...session,
        id: targetDocId,
        dedupeKey,
        syncStatus: 'synced',
        lastSyncedAt: syncedAt,
        lastSyncAttemptAt: attemptTime,
        updatedAt: session.updatedAt || syncedAt
      });
      delete payloadToWrite.syncError;

      // 3A. Primary server API sync (using verified Admin Bearer token)
      if (canSyncServer && adminToken) {
        const res = await fetch('/api/admin/attendance', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`
          },
          body: JSON.stringify({ session: payloadToWrite })
        });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody?.error || `Server sync returned HTTP ${res.status}`);
        }
      }

      // 3B. Optional Firestore sync when Firebase Auth session is present
      if (canSyncFirebase && db) {
        await Promise.race([
          setDoc(doc(db, 'attendanceSessions', targetDocId), payloadToWrite),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Firestore write timeout (network slow)')), 10000)
          )
        ]);
      }

      // 4. Mark synced locally and remove from active queue
      const latestSessions = LocalDataService.getAttendanceSessions();
      const reconciledSessions = latestSessions.map((s) => {
        if (s.id === session.id || (s.dedupeKey || buildAttendanceDedupeKey(s)) === dedupeKey) {
          return {
            ...s,
            id: targetDocId,
            dedupeKey,
            syncStatus: 'synced' as AttendanceSyncStatus,
            lastSyncedAt: syncedAt,
            lastSyncAttemptAt: attemptTime,
            syncError: undefined
          };
        }
        return s;
      });
      this.persistSessions(reconciledSessions);

      const remainingQueue = this.getQueue().filter(
        (q) => q.id !== item.id && q.dedupeKey !== dedupeKey
      );
      this.persistQueue(remainingQueue);
      writeLastSyncTime(syncedAt);
      this.emit(true);

      return { status: 'synced' };
    } catch (err) {
      // Log structured error info per Firebase skill guidelines without crashing UI
      try {
        handleFirestoreError(err, OperationType.WRITE, `attendanceSessions/${session.id}`);
      } catch {
        // Captured and handled below in sync status state
      }

      const friendlyError = formatSyncFailureReason(err);
      const nextRetryCount = (item.retryCount || 0) + 1;

      this.updateSessionAndQueueStatus(session.id, item.id, {
        status: 'failed',
        lastAttemptAt: attemptTime,
        lastError: friendlyError,
        retryCount: nextRetryCount
      });

      return { status: 'failed', error: friendlyError };
    }
  }

  private updateSessionAndQueueStatus(
    sessionId: string,
    queueId: string,
    patch: {
      status: AttendanceSyncStatus;
      lastAttemptAt?: string;
      lastError?: string;
      retryCount?: number;
    }
  ): void {
    const sessions = LocalDataService.getAttendanceSessions().map((s) => {
      if (s.id !== sessionId) return s;
      return {
        ...s,
        syncStatus: patch.status,
        lastSyncAttemptAt: patch.lastAttemptAt ?? s.lastSyncAttemptAt,
        syncError: patch.status === 'failed' ? patch.lastError : undefined,
        retryCount: patch.retryCount ?? s.retryCount
      };
    });
    this.persistSessions(sessions);

    const queue = this.getQueue().map((q) => {
      if (q.id !== queueId && q.sessionId !== sessionId) return q;
      return {
        ...q,
        status: patch.status,
        lastAttemptAt: patch.lastAttemptAt ?? q.lastAttemptAt,
        lastError: patch.status === 'failed' ? patch.lastError : undefined,
        retryCount: patch.retryCount ?? q.retryCount
      };
    });
    this.persistQueue(queue);
    this.emit(true);
  }

  /**
   * Automatically syncs all pending (and optionally failed) attendance items to Firebase.
   */
  public async syncAllPending(options?: {
    includeFailed?: boolean;
  }): Promise<{ synced: number; failed: number }> {
    const includeFailed = options?.includeFailed ?? true;
    this.isOnlineState = checkNavigatorOnline();

    const canSyncServer = Boolean(getAdminApiToken());
    const canSyncFirebase = Boolean(isFirebaseActive && db && auth?.currentUser);

    if (!this.isOnlineState || (!canSyncServer && !canSyncFirebase)) {
      this.emit(false);
      return { synced: 0, failed: 0 };
    }

    if (this.syncInFlight) {
      return this.syncInFlight;
    }

    const itemsToSync = this.getQueue().filter(
      (q) => q.status === 'pending' || (includeFailed && q.status === 'failed')
    );

    if (itemsToSync.length === 0) {
      this.emit(false);
      return { synced: 0, failed: 0 };
    }

    this.isSyncingState = true;
    this.emit(false);

    this.syncInFlight = (async () => {
      let synced = 0;
      let failed = 0;

      for (const item of itemsToSync) {
        if (!checkNavigatorOnline()) {
          this.isOnlineState = false;
          break;
        }
        const res = await this.syncSingleItem(item.id);
        if (res.status === 'synced') synced += 1;
        else if (res.status === 'failed') failed += 1;
      }

      this.isSyncingState = false;
      this.syncInFlight = null;
      this.emit(true);
      return { synced, failed };
    })();

    return this.syncInFlight;
  }

  /**
   * Retries a single failed or pending queue item immediately.
   */
  public async retryItem(queueId: string): Promise<{ status: AttendanceSyncStatus; error?: string }> {
    return this.syncSingleItem(queueId);
  }

  /**
   * Retries all failed attendance sync items immediately.
   */
  public async retryAllFailed(): Promise<{ synced: number; failed: number }> {
    return this.syncAllPending({ includeFailed: true });
  }

  /**
   * Hydrates synced attendance sessions from the server API and Firebase Firestore,
   * merging safely without overwriting pending/failed offline sessions.
   */
  public async hydrateFromFirestore(): Promise<AttendanceSession[]> {
    const localSessions = LocalDataService.getAttendanceSessions();
    if (!checkNavigatorOnline()) {
      return localSessions;
    }

    let remoteSessions: AttendanceSession[] = [];
    let deletedIds: string[] = [];

    try {
      const res = await fetch('/api/attendance', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = (await res.json()) as { items?: AttendanceSession[]; deletedIds?: string[] };
        if (Array.isArray(data.items)) {
          remoteSessions = data.items;
        }
        if (Array.isArray(data.deletedIds)) {
          deletedIds = data.deletedIds;
        }
      }
    } catch {
      // Offline / API fallback
    }

    if (isFirebaseActive && db) {
      try {
        const snap = await Promise.race([
          getDocs(query(collection(db, 'attendanceSessions'), limit(200))),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Firestore hydration timeout')), 7000)
          )
        ]);

        const fbSessions = snap.docs.map((d) => ({
          ...(d.data() as AttendanceSession),
          id: d.id
        }));
        const remoteMap = new Map<string, AttendanceSession>();
        fbSessions.forEach((s) => remoteMap.set(s.id, s));
        remoteSessions.forEach((s) => remoteMap.set(s.id, s));
        remoteSessions = Array.from(remoteMap.values());
      } catch (err) {
        console.warn('Firestore attendance hydration fallback to server/local store:', err);
      }
    }

    const queue = this.getQueue();
    const deletedSet = new Set(deletedIds);
    const pendingIds = new Set(queue.map((q) => q.sessionId));

    const merged = mergeRemoteWithLocalSessions(
      localSessions,
      remoteSessions,
      queue
    ).filter((s) => !deletedSet.has(s.id) || pendingIds.has(s.id));

    this.persistSessions(merged);
    this.emit(false);
    return merged;
  }
}

export const AttendanceSyncService = new AttendanceSyncEngine();
