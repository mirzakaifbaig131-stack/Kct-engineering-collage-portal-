import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where
} from 'firebase/firestore';
import { auth, db, isFirebaseActive, OperationType, handleFirestoreError } from '../lib/firebase.ts';
import { getAdminApiToken } from '../lib/adminSessionToken.ts';
import type { VtuResultRecord } from '../types/index.ts';
import { calculateVtuSgpa, evaluateVtuSubject } from '../utils/vtu.ts';
import { formatUsn } from '../utils/attendance.ts';

const STORAGE_KEY = 'kct_vtu_result_records_v1';

function buildSeedRecord(params: {
  id: string;
  usn: string;
  studentName: string;
  departmentCode: string;
  semester: number;
  examSession: string;
  rawSubjects: {
    subjectCode: string;
    subjectName: string;
    internalMarks: number;
    externalMarks: number;
    credits: number;
  }[];
}): VtuResultRecord {
  const subjects = params.rawSubjects.map((s) => evaluateVtuSubject(s));
  const metrics = calculateVtuSgpa(subjects, '2022');
  const now = '2025-02-15T10:30:00.000Z';

  return {
    id: params.id,
    usn: formatUsn(params.usn),
    studentName: params.studentName,
    departmentCode: params.departmentCode,
    semester: params.semester,
    examSession: params.examSession,
    scheme: '2022',
    subjects,
    totalCredits: metrics.totalCredits,
    earnedCredits: metrics.earnedCredits,
    sgpa: metrics.sgpa,
    percentage: metrics.percentage,
    resultClass: metrics.resultClass,
    status: 'published',
    sourceNote: 'Sample College Examination Cell Record — Admins can replace with official VTU CSV exports in Admin Portal',
    publishedBy: 'K.C.T. Examination Cell',
    publishedAt: now,
    updatedAt: now
  };
}

export const INITIAL_VTU_RESULTS: VtuResultRecord[] = [
  buildSeedRecord({
    id: 'vtu-3kc22cs001-sem4-dec2024',
    usn: '3KC22CS001',
    studentName: 'Syed Mohammed Zaid',
    departmentCode: 'CSE',
    semester: 4,
    examSession: 'June / July 2024',
    rawSubjects: [
      { subjectCode: 'BCS401', subjectName: 'Analysis & Design of Algorithms', internalMarks: 45, externalMarks: 40, credits: 3 },
      { subjectCode: 'BCS402', subjectName: 'Microcontrollers', internalMarks: 43, externalMarks: 37, credits: 4 },
      { subjectCode: 'BCS403', subjectName: 'Database Management Systems', internalMarks: 47, externalMarks: 44, credits: 4 },
      { subjectCode: 'BCS405A', subjectName: 'Discrete Mathematical Structures', internalMarks: 41, externalMarks: 38, credits: 3 },
      { subjectCode: 'BCSL404', subjectName: 'Analysis & Design of Algorithms Lab', internalMarks: 48, externalMarks: 45, credits: 1 },
      { subjectCode: 'BBOC407', subjectName: 'Biology For Engineers', internalMarks: 44, externalMarks: 39, credits: 2 }
    ]
  }),
  buildSeedRecord({
    id: 'vtu-3kc22cs002-sem4-dec2024',
    usn: '3KC22CS002',
    studentName: 'Aishwarya Patil',
    departmentCode: 'CSE',
    semester: 4,
    examSession: 'June / July 2024',
    rawSubjects: [
      { subjectCode: 'BCS401', subjectName: 'Analysis & Design of Algorithms', internalMarks: 47, externalMarks: 45, credits: 3 },
      { subjectCode: 'BCS402', subjectName: 'Microcontrollers', internalMarks: 46, externalMarks: 42, credits: 4 },
      { subjectCode: 'BCS403', subjectName: 'Database Management Systems', internalMarks: 49, externalMarks: 44, credits: 4 },
      { subjectCode: 'BCS405A', subjectName: 'Discrete Mathematical Structures', internalMarks: 44, externalMarks: 41, credits: 3 },
      { subjectCode: 'BCSL404', subjectName: 'Analysis & Design of Algorithms Lab', internalMarks: 49, externalMarks: 46, credits: 1 },
      { subjectCode: 'BBOC407', subjectName: 'Biology For Engineers', internalMarks: 45, externalMarks: 43, credits: 2 }
    ]
  }),
  buildSeedRecord({
    id: 'vtu-3kc22ec001-sem4-dec2024',
    usn: '3KC22EC001',
    studentName: 'Rahul Biradar',
    departmentCode: 'ECE',
    semester: 4,
    examSession: 'June / July 2024',
    rawSubjects: [
      { subjectCode: 'BEC401', subjectName: 'Electromagnetics Theory', internalMarks: 40, externalMarks: 35, credits: 3 },
      { subjectCode: 'BEC402', subjectName: 'Principles of Communication Systems', internalMarks: 43, externalMarks: 39, credits: 4 },
      { subjectCode: 'BEC403', subjectName: 'Control Systems', internalMarks: 42, externalMarks: 36, credits: 4 },
      { subjectCode: 'BECL404', subjectName: 'Communication Lab', internalMarks: 47, externalMarks: 43, credits: 1 },
      { subjectCode: 'BEC405A', subjectName: 'Microcontrollers (8051)', internalMarks: 41, externalMarks: 37, credits: 3 }
    ]
  }),
  buildSeedRecord({
    id: 'vtu-3kc22me001-sem4-dec2024',
    usn: '3KC22ME001',
    studentName: 'Suresh Chavan',
    departmentCode: 'ME',
    semester: 4,
    examSession: 'June / July 2024',
    rawSubjects: [
      { subjectCode: 'BME401', subjectName: 'Applied Thermodynamics', internalMarks: 41, externalMarks: 36, credits: 3 },
      { subjectCode: 'BME402', subjectName: 'Machining Science and Metrology', internalMarks: 44, externalMarks: 38, credits: 4 },
      { subjectCode: 'BME403', subjectName: 'Fluid Mechanics', internalMarks: 42, externalMarks: 37, credits: 4 },
      { subjectCode: 'BMEL404', subjectName: 'Mechanical Measurements & Metrology Lab', internalMarks: 47, externalMarks: 44, credits: 1 }
    ]
  })
];

function readLocal(): VtuResultRecord[] {
  if (typeof window === 'undefined') return INITIAL_VTU_RESULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_VTU_RESULTS));
      return INITIAL_VTU_RESULTS;
    }
    const parsed = JSON.parse(raw) as VtuResultRecord[];
    return Array.isArray(parsed) ? parsed : INITIAL_VTU_RESULTS;
  } catch {
    return INITIAL_VTU_RESULTS;
  }
}

function writeLocal(records: VtuResultRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('Unable to cache VTU results locally:', err);
  }
}

async function fetchServerVtuOverlay(): Promise<{ items: VtuResultRecord[]; deletedIds: string[] } | null> {
  if (typeof window === 'undefined') return null;
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = getAdminApiToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch('/api/vtu-results', { method: 'GET', headers });
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: VtuResultRecord[]; deletedIds?: string[] };
    return {
      items: Array.isArray(data.items) ? data.items : [],
      deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds : []
    };
  } catch {
    return null;
  }
}

export const VtuResultsService = {
  getLocalResults(): VtuResultRecord[] {
    return readLocal();
  },

  async fetchAllResults(): Promise<VtuResultRecord[]> {
    const local = readLocal();
    const serverOverlay = await fetchServerVtuOverlay();
    let remoteFirestore: VtuResultRecord[] = [];

    if (isFirebaseActive && db) {
      try {
        const snap = await Promise.race([
          getDocs(collection(db, 'vtuResults')),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firestore fetch timeout')), 3500))
        ]);
        remoteFirestore = snap.docs.map((d) => ({ ...(d.data() as VtuResultRecord), id: d.id }));
      } catch (err) {
        console.warn('VTU results fetched from local/server cache:', err);
      }
    }

    const deletedSet = new Set(serverOverlay?.deletedIds || []);
    const mergedMap = new Map<string, VtuResultRecord>();
    local.forEach((r) => {
      if (!deletedSet.has(r.id)) mergedMap.set(r.id, r);
    });
    remoteFirestore.forEach((r) => {
      if (!deletedSet.has(r.id)) mergedMap.set(r.id, r);
    });
    (serverOverlay?.items || []).forEach((r) => {
      if (!deletedSet.has(r.id)) mergedMap.set(r.id, r);
    });

    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => b.semester - a.semester || (b.updatedAt || '').localeCompare(a.updatedAt || '')
    );
    writeLocal(merged);
    return merged;
  },

  async fetchResultsByUsn(usn: string): Promise<VtuResultRecord[]> {
    const cleanUsn = formatUsn(usn);
    const serverOverlay = await fetchServerVtuOverlay();
    const deletedSet = new Set(serverOverlay?.deletedIds || []);
    const localMatches = readLocal().filter(
      (r) => !deletedSet.has(r.id) && formatUsn(r.usn) === cleanUsn && r.status === 'published'
    );

    const map = new Map<string, VtuResultRecord>();
    localMatches.forEach((r) => map.set(r.id, r));
    (serverOverlay?.items || []).forEach((r) => {
      if (!deletedSet.has(r.id) && formatUsn(r.usn) === cleanUsn && r.status === 'published') {
        map.set(r.id, r);
      }
    });

    if (isFirebaseActive && db) {
      try {
        const q = query(
          collection(db, 'vtuResults'),
          where('usn', '==', cleanUsn),
          where('status', '==', 'published')
        );
        const snap = await Promise.race([
          getDocs(q),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firestore query timeout')), 3500))
        ]);
        snap.docs.forEach((d) => {
          const rec = { ...(d.data() as VtuResultRecord), id: d.id };
          if (!deletedSet.has(rec.id)) {
            map.set(rec.id, rec);
          }
        });
      } catch (err) {
        console.warn('Falling back to cached/server VTU results for USN:', err);
      }
    }

    return Array.from(map.values()).sort((a, b) => b.semester - a.semester);
  },

  async saveResult(record: VtuResultRecord): Promise<VtuResultRecord> {
    const existing = readLocal();
    const idx = existing.findIndex((r) => r.id === record.id);
    const updated =
      idx >= 0 ? existing.map((r) => (r.id === record.id ? record : r)) : [record, ...existing];
    writeLocal(updated);

    const token = getAdminApiToken();
    if (token) {
      const res = await fetch('/api/admin/vtu-results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ record })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Failed to save VTU result to server.');
      }
    }

    if (isFirebaseActive && db && auth?.currentUser) {
      try {
        await Promise.race([
          setDoc(doc(db, 'vtuResults', record.id), record),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firestore write timeout')), 3500))
        ]);
      } catch (err) {
        console.warn('Saved VTU result (Firestore sync skipped):', err);
      }
    }

    return record;
  },

  async saveBulkResults(records: VtuResultRecord[]): Promise<number> {
    const existing = readLocal();
    const map = new Map<string, VtuResultRecord>();
    existing.forEach((r) => map.set(r.id, r));
    records.forEach((r) => map.set(r.id, r));
    writeLocal(Array.from(map.values()));

    const token = getAdminApiToken();
    if (token) {
      const res = await fetch('/api/admin/vtu-results/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ records })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Failed to publish bulk VTU results to server.');
      }
    }

    if (isFirebaseActive && db && auth?.currentUser) {
      for (const rec of records) {
        try {
          await setDoc(doc(db, 'vtuResults', rec.id), rec);
        } catch (err) {
          console.warn(`Firestore sync skipped for ${rec.id}:`, err);
        }
      }
    }

    return records.length;
  },

  async deleteResult(id: string): Promise<void> {
    const existing = readLocal().filter((r) => r.id !== id);
    writeLocal(existing);

    const token = getAdminApiToken();
    if (token) {
      const res = await fetch(`/api/admin/vtu-results/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Failed to remove VTU result on server.');
      }
    }

    if (isFirebaseActive && db && auth?.currentUser) {
      try {
        await deleteDoc(doc(db, 'vtuResults', id));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `vtuResults/${id}`);
        } catch {
          // Non-blocking fallback
        }
      }
    }
  }
};
