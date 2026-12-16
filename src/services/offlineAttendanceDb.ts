import type {
  AttendanceSession,
  AttendanceSyncQueueItem,
  SmartAttendanceSession
} from '../types/index.ts';

const DB_NAME = 'kct_attendance_offline_db';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';

const KEYS = {
  ATTENDANCE_SESSIONS: 'attendance_sessions',
  SMART_SESSIONS: 'smart_sessions',
  SYNC_QUEUE: 'sync_queue'
} as const;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        console.warn('IndexedDB unavailable, falling back to localStorage:', request.error);
        resolve(null);
      };
    } catch (err) {
      console.warn('IndexedDB initialization error:', err);
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;

  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) return;

  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Durable IndexedDB mirror for attendance registers and sync queue.
 * Ensures offline attendance survives browser refresh, tab close, and full restart.
 */
export const OfflineAttendanceDb = {
  async getAttendanceSessions(): Promise<AttendanceSession[] | null> {
    return idbGet<AttendanceSession[]>(KEYS.ATTENDANCE_SESSIONS);
  },

  async saveAttendanceSessions(sessions: AttendanceSession[]): Promise<void> {
    await idbSet(KEYS.ATTENDANCE_SESSIONS, sessions);
  },

  async getSmartSessions(): Promise<SmartAttendanceSession[] | null> {
    return idbGet<SmartAttendanceSession[]>(KEYS.SMART_SESSIONS);
  },

  async saveSmartSessions(sessions: SmartAttendanceSession[]): Promise<void> {
    await idbSet(KEYS.SMART_SESSIONS, sessions);
  },

  async getSyncQueue(): Promise<AttendanceSyncQueueItem[] | null> {
    return idbGet<AttendanceSyncQueueItem[]>(KEYS.SYNC_QUEUE);
  },

  async saveSyncQueue(queue: AttendanceSyncQueueItem[]): Promise<void> {
    await idbSet(KEYS.SYNC_QUEUE, queue);
  }
};
