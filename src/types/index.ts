/**
 * Type definitions for K.C.T. Engineering College Portal
 */

export type ContentStatus = 'draft' | 'published';

export type NoticeCategory = 
  | 'Academic'
  | 'Examination'
  | 'Administrative'
  | 'Tender'
  | 'Student Welfare'
  | 'General';

export interface Notice {
  id: string;
  title: string;
  description: string;
  category: NoticeCategory;
  status: ContentStatus;
  publishDate: string; // ISO date or YYYY-MM-DD
  expiryDate?: string;
  documentUrl?: string;
  attachmentName?: string;
  isPinned?: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  category: string;
  status: ContentStatus;
  publishDate: string;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  eventDate: string; // YYYY-MM-DD
  venue: string;
  status: ContentStatus;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type DepartmentPersonCategory = 'Faculty' | 'Student Team' | 'Technical Staff' | 'Researcher';

export interface DepartmentPerson {
  id: string;
  name: string;
  role: string;
  category: DepartmentPersonCategory;
  badge?: string;
  specialization?: string;
  bio?: string;
  imageUrl: string;
  isLead?: boolean;
}

export interface DepartmentInfo {
  id: string;
  code: string; // e.g. CSE, ECE, ME, CE, ASH
  name: string;
  slug: string;
  shortDescription: string;
  overview: string;
  vision: string;
  mission: string;
  headOfDepartment: string;
  intakeStatus: string;
  laboratories: string[];
  vtuSyllabusUrl?: string;
  updatedAt: string;
  peopleCollageCover?: string;
  peopleCollage?: DepartmentPerson[];
}


export interface SiteSetting {
  id: string;
  collegeName: string;
  shortName: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  officeHours: string;
  principalName: string;
  principalMessage: string;
  tickerAnnouncement: string;
  affiliationNote: string;
  aicteApprovalNote: string;
  vtuAffiliationNote: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Campus' | 'Laboratories' | 'Events' | 'Library' | 'Sports';
  imageUrl: string;
  altText: string;
  status: ContentStatus;
  createdAt: string;
}

export interface ImportantLink {
  id: string;
  title: string;
  url: string;
  category: 'University' | 'Statutory' | 'Admissions' | 'Examination' | 'Resources';
  description?: string;
  order: number;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
  status: 'new' | 'read' | 'archived';
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName?: string;
  role: 'superadmin' | 'admin';
}

export interface DashboardMetrics {
  totalNotices: number;
  publishedNotices: number;
  draftNotices: number;
  totalNews: number;
  upcomingEvents: number;
  totalDepartments: number;
  inquiriesCount: number;
}

// Student Attendance Management Types
export type StudentStatus = 'active' | 'inactive' | 'transferred';

export interface Student {
  id: string;
  name: string;
  usn: string; // University Seat Number (e.g. 3KC21CS001)
  departmentCode: string; // e.g. CSE, ECE, ME, CE, ASH
  semester: number; // 1 - 8
  section: string; // A, B, C, etc.
  rollNumber?: string;
  dob?: string; // Date of Birth (YYYY-MM-DD) for confidential verification
  email?: string;
  phone?: string;
  passcode?: string; // Optional custom 4-digit student login PIN (defaults to last 4 digits of registered phone)
  isActive: boolean;
  status?: StudentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StudentSession {
  studentId: string;
  usn: string;
  name: string;
  departmentCode: string;
  semester: number;
  section: string;
  loginAt: string;
  deviceId: string;
}

export interface Subject {
  id: string;
  code: string; // e.g. 21CS51
  name: string; // e.g. Management & Entrepreneurship for IT Industry
  departmentCode: string;
  semester: number;
  type?: 'Theory' | 'Practical' | 'Elective';
  credits?: number;
  createdAt: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type AttendanceMethod = 'manual' | 'automatic_gps';
export type AttendanceSyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export interface AttendanceSyncQueueItem {
  id: string; // Matches sessionId or deterministic key
  entityType: 'attendanceSession' | 'smartSession';
  sessionId: string;
  dedupeKey: string;
  label: string;
  sublabel: string;
  method: 'manual' | 'automatic_gps' | 'hybrid';
  status: AttendanceSyncStatus;
  retryCount: number;
  lastError?: string;
  queuedAt: string;
  lastAttemptAt?: string;
  syncedAt?: string;
  payloadUpdatedAt: string;
}

export interface StudentAttendanceEntry {
  studentId: string;
  usn: string;
  studentName: string;
  status: AttendanceStatus;
  method?: AttendanceMethod;
  verifiedAt?: string;
  distanceMeters?: number;
  locationAccuracyMeters?: number;
  remarks?: string;
  authenticatedStudentId?: string;
  deviceId?: string;
  correctedBy?: string;
  correctionReason?: string;
  correctedAt?: string;
}

export interface ClassroomLocation {
  id: string;
  name: string;
  building: string;
  latitude: number;
  longitude: number;
  defaultRadiusMeters: number;
}

export interface SmartAttendanceSession {
  id: string;
  code: string; // 6-digit temporary attendance code e.g. "849201"
  departmentCode: string;
  semester: number;
  section: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  classroomName: string;
  centerLatitude: number;
  centerLongitude: number;
  radiusMeters: number;
  maxAccuracyMeters: number;
  durationMinutes: number;
  startTime: string; // ISO string
  expiresAt: string; // ISO string
  isActive: boolean;
  teacherEmail: string;
  teacherName?: string;
  totalEligibleStudents: number;
  presentCount: number;
  entries: StudentAttendanceEntry[];
  createdAt: string;
  updatedAt?: string;
  endedAt?: string;
  syncStatus?: AttendanceSyncStatus;
  lastSyncedAt?: string;
  syncError?: string;
}

export interface AttendanceSession {
  id: string;
  dedupeKey?: string; // Canonical normalized key: dept+sem+sec+subjectId+date+slot
  departmentCode: string;
  semester: number;
  section: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  date: string; // YYYY-MM-DD
  slotOrHour: string; // e.g. "Hour 1 (09:00 - 10:00)"
  entries: StudentAttendanceEntry[];
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount?: number;
  excusedCount?: number;
  recordedBy: string;
  lastModifiedBy?: string;
  lastModifiedAt?: string;
  correctionReason?: string;
  method?: 'manual' | 'automatic_gps' | 'hybrid';
  smartSessionId?: string;
  classroomName?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  syncStatus?: AttendanceSyncStatus;
  lastSyncedAt?: string;
  lastSyncAttemptAt?: string;
  syncError?: string;
  retryCount?: number;
  offlineSaved?: boolean;
}

export type AttendancePolicy = 'official_vtu' | 'condoned' | 'all_inclusive';

export interface AttendanceThresholdConfig {
  minimumEligiblePercentage: number; // Default 85% for normal eligibility
  minimumCondonationPercentage: number; // Default 75% for exam eligibility
  medicalCondonationFloor: number; // Default 65% for special medical cases
}

export interface StudentAttendanceSummary {
  student: Student;
  totalClasses: number;
  attendedClasses: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  percentage: number;
  isShortage: boolean; // true if < minimumCondonationPercentage
  eligibilityStatus: 'Eligible' | 'Condonation' | 'Shortage' | 'No Classes';
}

export type LibraryBookCategory = 
  | 'Textbook' 
  | 'Reference Book' 
  | 'Lecture Notes' 
  | 'Lab Manual' 
  | 'Question Bank' 
  | 'Syllabus Copy';

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  departmentCode: string; // 'CSE' | 'ECE' | 'ME' | 'CE' | 'ASH' | 'GEN'
  semester: number; // 0 for all semesters or 1-8
  subjectCode?: string; // e.g. '21CS51'
  subjectName?: string;
  category: LibraryBookCategory;
  description: string;
  pdfUrl: string; // URL or base64 data URL
  pdfFileName?: string;
  fileSizeBytes?: number;
  coverImageUrl?: string;
  publicationYear?: number;
  publisher?: string;
  edition?: string;
  downloadCount: number;
  uploadedBy?: string;
  isFeatured?: boolean;
  createdAt: string;
  updatedAt: string;
}

// VTU Results & Academic Portal Types
export type VtuScheme = '2022' | '2021' | '2018';

export interface VtuSubjectMark {
  subjectCode: string;
  subjectName: string;
  internalMarks: number; // CIE (0 - 50)
  externalMarks: number; // SEE (0 - 50 or 0 - 60)
  totalMarks: number; // 0 - 100
  credits: number; // 1 - 6
  grade: 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'P' | 'F';
  gradePoints: number; // 0 - 10
  result: 'P' | 'F' | 'A' | 'W' | 'X';
}

export interface VtuResultRecord {
  id: string;
  usn: string;
  studentName: string;
  departmentCode: string;
  semester: number;
  examSession: string; // e.g. "Dec 2024 / Jan 2025"
  scheme: VtuScheme;
  subjects: VtuSubjectMark[];
  totalCredits: number;
  earnedCredits: number;
  sgpa: number;
  percentage: number;
  resultClass: string;
  status: ContentStatus;
  sourceNote?: string;
  publishedBy: string;
  publishedAt: string;
  updatedAt: string;
}


