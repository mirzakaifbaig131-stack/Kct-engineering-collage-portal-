/**
 * Temporary Local Storage Service for Development & Preview
 * Enables full website and admin functionality without requiring Firebase configuration.
 * Clearly labeled as temporary development storage.
 */

import {
  INITIAL_SITE_SETTINGS,
  INITIAL_DEPARTMENTS,
  INITIAL_NOTICES,
  INITIAL_NEWS,
  INITIAL_EVENTS,
  INITIAL_IMPORTANT_LINKS,
  INITIAL_GALLERY,
  INITIAL_STUDENTS,
  INITIAL_SUBJECTS,
  INITIAL_ATTENDANCE_SESSIONS,
  INITIAL_LIBRARY_BOOKS
} from './seedData.ts';
import type {
  Notice,
  NewsArticle,
  EventItem,
  DepartmentInfo,
  SiteSetting,
  ImportantLink,
  GalleryItem,
  ContactInquiry,
  Student,
  Subject,
  AttendanceSession,
  LibraryBook,
  SmartAttendanceSession,
  StudentAttendanceEntry,
  StudentSession
} from '../types/index.ts';

import { validateBackupPayload } from '../utils/attendance.ts';

const STORAGE_KEYS = {
  SITE_SETTINGS: 'kct_dev_siteSettings',
  DEPARTMENTS: 'kct_dev_departments',
  NOTICES: 'kct_dev_notices',
  NEWS: 'kct_dev_news',
  EVENTS: 'kct_dev_events',
  LINKS: 'kct_dev_importantLinks',
  GALLERY: 'kct_dev_gallery',
  DELETED_GALLERY_IDS: 'kct_dev_deleted_gallery_ids',
  INQUIRIES: 'kct_dev_inquiries',
  ADMIN_SESSION: 'kct_dev_admin_session',
  STUDENT_SESSION: 'kct_student_auth_session',
  DEVICE_ID: 'kct_device_identity_token',
  STUDENTS: 'kct_dev_students',
  SUBJECTS: 'kct_dev_subjects',
  ATTENDANCE_SESSIONS: 'kct_dev_attendance_sessions',
  SMART_ATTENDANCE_SESSIONS: 'kct_dev_smart_attendance_sessions',
  TIME_SLOTS: 'kct_dev_time_slots',
  PRE_RESTORE_BACKUP: 'kct_attendance_pre_operation_backup',
  LIBRARY_BOOKS: 'kct_dev_library_books'
};

export const DEFAULT_TIME_SLOTS: string[] = [
  'Hour 1 (09:00 - 10:00 AM)',
  'Hour 2 (10:00 - 11:00 AM)',
  'Hour 3 (11:15 - 12:15 PM)',
  'Hour 4 (12:15 - 01:15 PM)',
  'Hour 5 (02:00 - 03:00 PM)',
  'Hour 6 (03:00 - 04:00 PM)',
  'Hour 7 (04:00 - 05:00 PM)'
];

function safeGet<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const item = window.localStorage.getItem(key);
    if (!item) return defaultValue;
    return JSON.parse(item) as T;
  } catch (e) {
    console.warn(`Failed to read ${key} from localStorage:`, e);
    return defaultValue;
  }
}

function safeSet<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`Failed to write ${key} to localStorage:`, e);
  }
}

export const RETIRED_DEFAULT_GALLERY_IDS: string[] = [
  'gal-1797428201377-wjtm',
  'gal-1797429028560-ztwu',
  'gal-1797429024088-4dpg',
  'gal-1797429029299-l1o5',
  'gal-library',
  'gal-lab-cse',
  'gal-seminar-hall',
  'gal-lab-mech',
  'gal-sports-ground'
];

export const LocalDataService = {
  getSiteSettings(): SiteSetting {
    return safeGet<SiteSetting>(STORAGE_KEYS.SITE_SETTINGS, INITIAL_SITE_SETTINGS);
  },
  saveSiteSettings(settings: SiteSetting): void {
    safeSet(STORAGE_KEYS.SITE_SETTINGS, settings);
  },

  getDepartments(): DepartmentInfo[] {
    return safeGet<DepartmentInfo[]>(STORAGE_KEYS.DEPARTMENTS, INITIAL_DEPARTMENTS);
  },
  saveDepartments(departments: DepartmentInfo[]): void {
    safeSet(STORAGE_KEYS.DEPARTMENTS, departments);
  },

  getNotices(): Notice[] {
    return safeGet<Notice[]>(STORAGE_KEYS.NOTICES, INITIAL_NOTICES);
  },
  saveNotices(notices: Notice[]): void {
    safeSet(STORAGE_KEYS.NOTICES, notices);
  },

  getNews(): NewsArticle[] {
    return safeGet<NewsArticle[]>(STORAGE_KEYS.NEWS, INITIAL_NEWS);
  },
  saveNews(news: NewsArticle[]): void {
    safeSet(STORAGE_KEYS.NEWS, news);
  },

  getEvents(): EventItem[] {
    return safeGet<EventItem[]>(STORAGE_KEYS.EVENTS, INITIAL_EVENTS);
  },
  saveEvents(events: EventItem[]): void {
    safeSet(STORAGE_KEYS.EVENTS, events);
  },

  getImportantLinks(): ImportantLink[] {
    return safeGet<ImportantLink[]>(STORAGE_KEYS.LINKS, INITIAL_IMPORTANT_LINKS);
  },
  saveImportantLinks(links: ImportantLink[]): void {
    safeSet(STORAGE_KEYS.LINKS, links);
  },

  getDeletedGalleryIds(): string[] {
    const ids = safeGet<string[]>(STORAGE_KEYS.DELETED_GALLERY_IDS, []);
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  },
  saveDeletedGalleryIds(ids: string[]): void {
    safeSet(STORAGE_KEYS.DELETED_GALLERY_IDS, Array.from(new Set(ids)));
  },
  addDeletedGalleryId(id: string): void {
    const current = this.getDeletedGalleryIds();
    if (!current.includes(id)) {
      this.saveDeletedGalleryIds([...current, id]);
    }
  },
  removeDeletedGalleryId(id: string): void {
    const current = this.getDeletedGalleryIds();
    if (current.includes(id)) {
      this.saveDeletedGalleryIds(current.filter((item) => item !== id));
    }
  },

  getGallery(): GalleryItem[] {
    const deletedSet = new Set([...RETIRED_DEFAULT_GALLERY_IDS, ...this.getDeletedGalleryIds()]);
    const stored = safeGet<GalleryItem[]>(STORAGE_KEYS.GALLERY, INITIAL_GALLERY);
    const filtered = stored.filter((item) => !deletedSet.has(item.id));
    // Populate missing imageUrls or upgrade legacy inline base64 seeds with permanent static asset paths
    const hydrated = filtered.map((item) => {
      const seed = INITIAL_GALLERY.find((s) => s.id === item.id);
      if (seed && (!item.imageUrl || item.imageUrl.trim() === '' || item.imageUrl.startsWith('data:image'))) {
        return { ...item, imageUrl: seed.imageUrl };
      }
      return item;
    });
    return hydrated;
  },
  saveGallery(gallery: GalleryItem[]): void {
    safeSet(STORAGE_KEYS.GALLERY, gallery);
  },

  getInquiries(): ContactInquiry[] {
    return safeGet<ContactInquiry[]>(STORAGE_KEYS.INQUIRIES, []);
  },
  saveInquiries(inquiries: ContactInquiry[]): void {
    safeSet(STORAGE_KEYS.INQUIRIES, inquiries);
  },

  // Student Attendance Management
  getStudents(): Student[] {
    const loaded = safeGet<Student[]>(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    // Ensure any new seed students from other semesters (e.g. Semester 3) are merged if missing
    const existingIds = new Set(loaded.map((s) => s.id));
    const missingSeeds = INITIAL_STUDENTS.filter((s) => !existingIds.has(s.id));
    if (missingSeeds.length > 0) {
      const merged = [...loaded, ...missingSeeds];
      this.saveStudents(merged);
      return merged;
    }
    return loaded;
  },
  saveStudents(students: Student[]): void {
    safeSet(STORAGE_KEYS.STUDENTS, students);
  },

  getSubjects(): Subject[] {
    const loaded = safeGet<Subject[]>(STORAGE_KEYS.SUBJECTS, INITIAL_SUBJECTS);
    const existingIds = new Set(loaded.map((s) => s.id));
    const missingSeeds = INITIAL_SUBJECTS.filter((s) => !existingIds.has(s.id));
    if (missingSeeds.length > 0) {
      const merged = [...loaded, ...missingSeeds];
      this.saveSubjects(merged);
      return merged;
    }
    return loaded;
  },
  saveSubjects(subjects: Subject[]): void {
    safeSet(STORAGE_KEYS.SUBJECTS, subjects);
  },

  getAttendanceSessions(): AttendanceSession[] {
    const loaded = safeGet<AttendanceSession[]>(STORAGE_KEYS.ATTENDANCE_SESSIONS, INITIAL_ATTENDANCE_SESSIONS);
    const existingIds = new Set(loaded.map((s) => s.id));
    const missingSeeds = INITIAL_ATTENDANCE_SESSIONS.filter((s) => !existingIds.has(s.id));
    if (missingSeeds.length > 0) {
      const merged = [...loaded, ...missingSeeds];
      this.saveAttendanceSessions(merged);
      return merged;
    }
    return loaded;
  },
  saveAttendanceSessions(sessions: AttendanceSession[]): void {
    safeSet(STORAGE_KEYS.ATTENDANCE_SESSIONS, sessions);
  },

  // ---------------------------------------------------------------------------
  // SMART GPS ATTENDANCE SESSIONS
  // ---------------------------------------------------------------------------
  getSmartAttendanceSessions(): SmartAttendanceSession[] {
    const sessions = safeGet<SmartAttendanceSession[]>(STORAGE_KEYS.SMART_ATTENDANCE_SESSIONS, []);
    return sessions;
  },

  saveSmartAttendanceSessions(sessions: SmartAttendanceSession[]): void {
    safeSet(STORAGE_KEYS.SMART_ATTENDANCE_SESSIONS, sessions);
  },

  getActiveSmartSession(filters?: {
    departmentCode?: string;
    semester?: number;
    section?: string;
  }): SmartAttendanceSession | null {
    const sessions = this.getSmartAttendanceSessions();
    const now = new Date();

    // Find active non-expired session
    const active = sessions.find((sess) => {
      if (!sess.isActive) return false;
      const expiry = new Date(sess.expiresAt);
      if (now > expiry) return false;

      if (filters?.departmentCode && sess.departmentCode !== filters.departmentCode) {
        return false;
      }
      if (filters?.semester && sess.semester !== filters.semester) {
        return false;
      }
      if (filters?.section && sess.section.toUpperCase() !== filters.section.toUpperCase()) {
        return false;
      }

      return true;
    });

    return active || null;
  },

  saveSmartSession(session: SmartAttendanceSession): void {
    const sessions = this.getSmartAttendanceSessions();
    const index = sessions.findIndex((s) => s.id === session.id);
    let updated: SmartAttendanceSession[];
    if (index >= 0) {
      updated = [...sessions];
      updated[index] = session;
    } else {
      updated = [session, ...sessions];
    }
    this.saveSmartAttendanceSessions(updated);
  },

  endSmartSession(sessionId: string): SmartAttendanceSession | null {
    const sessions = this.getSmartAttendanceSessions();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return null;

    const ended: SmartAttendanceSession = {
      ...session,
      isActive: false,
      endedAt: new Date().toISOString()
    };

    const updated = sessions.map((s) => (s.id === sessionId ? ended : s));
    this.saveSmartAttendanceSessions(updated);
    return ended;
  },

  recordStudentAttendanceToSmartSession(
    sessionId: string,
    entry: StudentAttendanceEntry
  ): { success: boolean; session?: SmartAttendanceSession; message: string } {
    const sessions = this.getSmartAttendanceSessions();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) {
      return { success: false, message: 'Active session not found.' };
    }

    if (!session.isActive) {
      return { success: false, message: 'This attendance session has ended.' };
    }

    if (new Date() > new Date(session.expiresAt)) {
      return { success: false, message: 'Attendance temporary code has expired.' };
    }

    // Check duplicate student entry
    const normalizedUsn = entry.usn.trim().toUpperCase();
    if (session.entries.some((e) => e.studentId === entry.studentId || e.usn.trim().toUpperCase() === normalizedUsn)) {
      return { success: false, message: 'Student is already marked present for this session.' };
    }

    // Anti-proxy check: block same device from marking attendance for a different student in the same session
    if (entry.method === 'automatic_gps' && entry.deviceId) {
      const sameDeviceOtherStudent = session.entries.find(
        (e) => e.deviceId && e.deviceId === entry.deviceId && e.studentId !== entry.studentId
      );
      if (sameDeviceOtherStudent) {
        return {
          success: false,
          message: 'Anti-proxy protection: This device has already submitted attendance for another student in this lecture session.'
        };
      }
    }

    const updatedEntries = [...session.entries, entry];
    const updatedSession: SmartAttendanceSession = {
      ...session,
      entries: updatedEntries,
      presentCount: updatedEntries.length
    };

    this.saveSmartSession(updatedSession);
    return {
      success: true,
      session: updatedSession,
      message: 'Attendance verified and recorded successfully.'
    };
  },

  getTimeSlots(): string[] {
    const slots = safeGet<string[]>(STORAGE_KEYS.TIME_SLOTS, DEFAULT_TIME_SLOTS);
    if (!Array.isArray(slots) || slots.length === 0) {
      return DEFAULT_TIME_SLOTS;
    }
    return slots;
  },
  saveTimeSlots(slots: string[]): void {
    safeSet(STORAGE_KEYS.TIME_SLOTS, slots);
  },

  // Online Digital Library & PDF Repository
  getLibraryBooks(): LibraryBook[] {
    const loaded = safeGet<LibraryBook[]>(STORAGE_KEYS.LIBRARY_BOOKS, INITIAL_LIBRARY_BOOKS);
    const existingIds = new Set(loaded.map((b) => b.id));
    const missingSeeds = INITIAL_LIBRARY_BOOKS.filter((b) => !existingIds.has(b.id));
    if (missingSeeds.length > 0) {
      const merged = [...loaded, ...missingSeeds];
      this.saveLibraryBooks(merged);
      return merged;
    }
    return loaded;
  },
  saveLibraryBooks(books: LibraryBook[]): void {
    safeSet(STORAGE_KEYS.LIBRARY_BOOKS, books);
  },

  // Export all attendance data as a JSON string
  exportAttendanceBackupJson(): string {
    const backupData = {
      version: '1.0',
      collegeName: 'K.C.T. Engineering College, Kalaburagi',
      exportTimestamp: new Date().toISOString(),
      students: this.getStudents(),
      subjects: this.getSubjects(),
      sessions: this.getAttendanceSessions(),
    };
    return JSON.stringify(backupData, null, 2);
  },

  // Check if a pre-operation recovery snapshot exists
  hasPreRestoreBackup(): boolean {
    return safeGet<string | null>(STORAGE_KEYS.PRE_RESTORE_BACKUP, null) !== null;
  },

  // Restore from pre-operation recovery snapshot
  restoreFromPreOperationBackup(): { success: boolean; message: string } {
    const rawSnapshot = safeGet<string | null>(STORAGE_KEYS.PRE_RESTORE_BACKUP, null);
    if (!rawSnapshot) {
      return { success: false, message: 'No pre-operation recovery backup found.' };
    }
    return this.importAttendanceBackupJson(rawSnapshot, false);
  },

  // Import and restore attendance data from JSON with strict validation and safe backup
  importAttendanceBackupJson(jsonString: string, createSnapshot = true): {
    success: boolean;
    message: string;
    counts?: { students: number; subjects: number; sessions: number };
  } {
    try {
      const data = JSON.parse(jsonString);
      const validation = validateBackupPayload(data);

      if (!validation.isValid || !validation.sanitized) {
        return {
          success: false,
          message: `Backup validation failed: ${validation.errors.slice(0, 3).join('; ')}${validation.errors.length > 3 ? ` (+${validation.errors.length - 3} more)` : ''}`
        };
      }

      // Create pre-restore safety snapshot before modifying records
      if (createSnapshot) {
        try {
          const currentBackup = this.exportAttendanceBackupJson();
          safeSet(STORAGE_KEYS.PRE_RESTORE_BACKUP, currentBackup);
        } catch (e) {
          console.warn('Failed to take pre-restore safety snapshot:', e);
        }
      }

      const { students, subjects, sessions } = validation.sanitized;
      let studentCount = 0;
      let subjectCount = 0;
      let sessionCount = 0;

      if (students.length > 0) {
        this.saveStudents(students);
        studentCount = students.length;
      }
      if (subjects.length > 0) {
        this.saveSubjects(subjects);
        subjectCount = subjects.length;
      }
      if (sessions.length > 0) {
        this.saveAttendanceSessions(sessions);
        sessionCount = sessions.length;
      }

      return {
        success: true,
        message: `Successfully validated and restored ${studentCount} students, ${subjectCount} subjects, and ${sessionCount} attendance sessions. (Pre-operation backup preserved)`,
        counts: { students: studentCount, subjects: subjectCount, sessions: sessionCount }
      };
    } catch (e: any) {
      return { success: false, message: `Failed to parse JSON backup: ${e.message || 'Syntax error'}` };
    }
  },

  resetAttendanceToDefaults(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(STORAGE_KEYS.STUDENTS);
      window.localStorage.removeItem(STORAGE_KEYS.SUBJECTS);
      window.localStorage.removeItem(STORAGE_KEYS.ATTENDANCE_SESSIONS);
    } catch (e) {
      console.warn('Failed to reset attendance in localStorage:', e);
    }
  },

  resetToDefaults(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(STORAGE_KEYS.SITE_SETTINGS);
      window.localStorage.removeItem(STORAGE_KEYS.DEPARTMENTS);
      window.localStorage.removeItem(STORAGE_KEYS.NOTICES);
      window.localStorage.removeItem(STORAGE_KEYS.NEWS);
      window.localStorage.removeItem(STORAGE_KEYS.EVENTS);
      window.localStorage.removeItem(STORAGE_KEYS.LINKS);
      window.localStorage.removeItem(STORAGE_KEYS.GALLERY);
      window.localStorage.removeItem(STORAGE_KEYS.DELETED_GALLERY_IDS);
      window.localStorage.removeItem(STORAGE_KEYS.INQUIRIES);
      window.localStorage.removeItem(STORAGE_KEYS.STUDENTS);
      window.localStorage.removeItem(STORAGE_KEYS.SUBJECTS);
      window.localStorage.removeItem(STORAGE_KEYS.ATTENDANCE_SESSIONS);
    } catch (e) {
      console.warn('Failed to reset localStorage:', e);
    }
  },

  getDevAdminSession(): { email: string; displayName: string } | null {
    return safeGet<{ email: string; displayName: string } | null>(STORAGE_KEYS.ADMIN_SESSION, null);
  },
  setDevAdminSession(session: { email: string; displayName: string } | null): void {
    if (session) {
      safeSet(STORAGE_KEYS.ADMIN_SESSION, session);
    } else {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
      }
    }
  },

  getStudentSession(): StudentSession | null {
    return safeGet<StudentSession | null>(STORAGE_KEYS.STUDENT_SESSION, null);
  },
  setStudentSession(session: StudentSession | null): void {
    if (session) {
      safeSet(STORAGE_KEYS.STUDENT_SESSION, session);
    } else {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(STORAGE_KEYS.STUDENT_SESSION);
      }
    }
  },

  getOrCreateDeviceId(): string {
    if (typeof window === 'undefined') return 'server-device';
    try {
      const existing = window.localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
      if (existing && existing.length >= 12) {
        return existing;
      }
      const randomPart =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      const deviceId = `kct-dev-${randomPart}`;
      window.localStorage.setItem(STORAGE_KEYS.DEVICE_ID, deviceId);
      return deviceId;
    } catch {
      return `kct-dev-fallback-${Date.now().toString(36)}`;
    }
  }
};
