import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { signOut as fbSignOut } from 'firebase/auth';
import { collection, getDocs, query, where } from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseActive
} from '../lib/firebase.ts';
import { LocalDataService } from '../services/localStorageData.ts';
import { setAdminApiToken } from '../lib/adminSessionToken.ts';
import { formatUsn, verifyStudentUsnCredentials } from '../utils/attendance.ts';
import type { AdminUser, Student, StudentSession } from '../types/index.ts';

interface StudentLoginResult {
  success: boolean;
  student?: Student;
  error?: string;
}

interface AdminLoginResult {
  success: boolean;
  error?: string;
}

interface AuthContextType {
  currentUser: { uid: string; email: string | null; displayName: string | null } | null;
  adminProfile: AdminUser | null;
  adminToken: string | null;
  isAdmin: boolean;
  needsAdminSetup: boolean;
  adminApiUnavailable: boolean;
  studentUser: Student | null;
  studentSession: StudentSession | null;
  isStudent: boolean;
  deviceId: string;
  isLoading: boolean;
  authError: string | null;
  isDevAuth: boolean;
  signInAdminWithPassword: (password: string) => Promise<AdminLoginResult>;
  setupAdminPassword: (password: string) => Promise<AdminLoginResult>;
  refreshAdminAuthStatus: () => Promise<void>;
  signInStudentByUsn: (usn: string, verificationPin: string) => Promise<StudentLoginResult>;
  signOutStudent: () => void;
  refreshStudentProfile: () => void;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<{ uid: string; email: string | null; displayName: string | null } | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUser | null>(null);
  // Admin Bearer token is strictly kept in React memory (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [needsAdminSetup, setNeedsAdminSetup] = useState<boolean>(false);
  const [adminApiUnavailable, setAdminApiUnavailable] = useState<boolean>(false);
  const [studentSession, setStudentSession] = useState<StudentSession | null>(null);
  const [studentUser, setStudentUser] = useState<Student | null>(null);
  const [deviceId] = useState<string>(() => LocalDataService.getOrCreateDeviceId());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshAdminAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status', {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { configured?: boolean; needsSetup?: boolean };
        setNeedsAdminSetup(Boolean(data.needsSetup));
        setAdminApiUnavailable(false);
      } else {
        setAdminApiUnavailable(true);
      }
    } catch {
      // Offline or unreachable server
      setAdminApiUnavailable(true);
    }
  }, []);

  // Restore and validate persisted Student USN session against the active roster
  const restoreStudentSession = useCallback(() => {
    const saved = LocalDataService.getStudentSession();
    if (!saved) {
      setStudentSession(null);
      setStudentUser(null);
      return;
    }

    const students = LocalDataService.getStudents();
    const matched = students.find(
      (s) =>
        (s.id === saved.studentId || formatUsn(s.usn) === formatUsn(saved.usn)) &&
        s.isActive !== false &&
        s.status !== 'inactive'
    );

    if (!matched) {
      LocalDataService.setStudentSession(null);
      setStudentSession(null);
      setStudentUser(null);
      return;
    }

    const nextSession: StudentSession = {
      ...saved,
      studentId: matched.id,
      usn: matched.usn,
      name: matched.name,
      departmentCode: matched.departmentCode,
      semester: matched.semester,
      section: matched.section,
      deviceId
    };

    setStudentSession((prev) => {
      if (
        prev &&
        prev.studentId === nextSession.studentId &&
        prev.usn === nextSession.usn &&
        prev.name === nextSession.name &&
        prev.departmentCode === nextSession.departmentCode &&
        prev.semester === nextSession.semester &&
        prev.section === nextSession.section &&
        prev.deviceId === nextSession.deviceId &&
        prev.loginAt === nextSession.loginAt
      ) {
        return prev;
      }
      return nextSession;
    });

    setStudentUser((prev) => {
      if (
        prev &&
        prev.id === matched.id &&
        prev.usn === matched.usn &&
        prev.name === matched.name &&
        prev.departmentCode === matched.departmentCode &&
        prev.semester === matched.semester &&
        prev.section === matched.section &&
        prev.updatedAt === matched.updatedAt
      ) {
        return prev;
      }
      return matched;
    });
  }, [deviceId]);

  useEffect(() => {
    // Clear any legacy passwordless dev-admin localStorage session
    LocalDataService.setDevAdminSession(null);
    setAdminApiToken(null);

    // Hydrate any verified student session
    restoreStudentSession();

    // Check server admin password configuration status
    void refreshAdminAuthStatus().finally(() => {
      setIsLoading(false);
    });
  }, [restoreStudentSession, refreshAdminAuthStatus]);

  const applyVerifiedAdminSession = (
    token: string,
    admin: { uid: string; email: string; displayName: string; role: 'superadmin' | 'admin' }
  ) => {
    // Separate roles: signing in as Admin clears Student session
    LocalDataService.setStudentSession(null);
    LocalDataService.setDevAdminSession(null);
    setStudentSession(null);
    setStudentUser(null);

    setAdminApiToken(token);
    setAdminToken(token);
    setCurrentUser({
      uid: admin.uid,
      email: admin.email,
      displayName: admin.displayName
    });
    setAdminProfile({
      uid: admin.uid,
      email: admin.email,
      displayName: admin.displayName,
      role: admin.role
    });
    setIsAdmin(true);
    setNeedsAdminSetup(false);
    setAuthError(null);
  };

  // First-run Admin Password Setup (one-time claim when ADMIN_PASSWORD env var is not yet set)
  const setupAdminPassword = async (password: string): Promise<AdminLoginResult> => {
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ password })
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const msg =
          'Admin authentication service (/api/admin/setup) is unavailable on this host. Deploy the /api backend and set ADMIN_PASSWORD in your hosting environment variables.';
        setAdminApiUnavailable(true);
        setAuthError(msg);
        return { success: false, error: msg };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token || !data?.admin) {
        const msg =
          data?.error ||
          (res.status >= 500
            ? 'Server error while configuring administrator password. Please try again.'
            : 'Unable to set administrator password.');
        setAuthError(msg);
        await refreshAdminAuthStatus();
        return { success: false, error: msg };
      }
      setAdminApiUnavailable(false);
      applyVerifiedAdminSession(data.token, data.admin);
      return { success: true };
    } catch {
      const msg = 'Unable to reach the authentication server. Please try again.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // Server-verified Admin Password Sign-In
  const signInAdminWithPassword = async (password: string): Promise<AdminLoginResult> => {
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ password })
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const msg =
          'Admin authentication service (/api/admin/login) is unavailable on this host. Ensure the /api backend routes are deployed and ADMIN_PASSWORD is set in your hosting environment variables.';
        setAdminApiUnavailable(true);
        setAuthError(msg);
        return { success: false, error: msg };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token || !data?.admin) {
        const msg =
          data?.error ||
          (res.status >= 500
            ? 'Server error while verifying administrator password. Please check server configuration.'
            : 'Incorrect administrator password.');
        setAuthError(msg);
        if (res.status === 409) {
          await refreshAdminAuthStatus();
        }
        return { success: false, error: msg };
      }
      setAdminApiUnavailable(false);
      applyVerifiedAdminSession(data.token, data.admin);
      return { success: true };
    } catch {
      const msg = 'Unable to reach the authentication server. Please check your connection.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // Student Sign In by University Seat Number (USN) + Verification PIN (Unchanged)
  const signInStudentByUsn = async (
    usn: string,
    verificationPin: string
  ): Promise<StudentLoginResult> => {
    setAuthError(null);
    const formattedUsn = formatUsn(usn);
    let roster = LocalDataService.getStudents();

    const existsLocally = roster.some((s) => formatUsn(s.usn) === formattedUsn);
    if (!existsLocally) {
      try {
        const verifyRes = await fetch('/api/student/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ usn: formattedUsn, pin: verificationPin })
        });
        if (verifyRes.ok) {
          const data = (await verifyRes.json()) as { student?: Student };
          if (data?.student) {
            roster = [data.student, ...roster.filter((s) => s.id !== data.student!.id)];
            LocalDataService.saveStudents(roster);
          }
        }
      } catch {
        // Fallback to Firestore/local roster below
      }
    }

    if (!roster.some((s) => formatUsn(s.usn) === formattedUsn) && isFirebaseActive && db && auth?.currentUser) {
      try {
        const snap = await Promise.race([
          getDocs(query(collection(db, 'students'), where('usn', '==', formattedUsn))),
          new Promise<any>((_, reject) => setTimeout(() => reject(new Error('Student lookup timeout')), 3000))
        ]);
        if (snap && !snap.empty) {
          const remoteStudent = snap.docs[0].data() as Student;
          roster = [remoteStudent, ...roster];
          LocalDataService.saveStudents(roster);
        }
      } catch (err) {
        console.warn('Firestore student lookup fallback to local roster:', err);
      }
    }

    const verification = verifyStudentUsnCredentials(roster, formattedUsn, verificationPin);
    if (!verification.isValid || !verification.student) {
      const msg = verification.error || 'Unable to verify student credentials.';
      setAuthError(msg);
      return { success: false, error: msg };
    }

    const verifiedStudent = verification.student;

    // Clear any active admin session so roles remain strictly separated
    if (adminToken) {
      void fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      }).catch(() => {});
    }
    setAdminApiToken(null);
    setAdminToken(null);
    setCurrentUser(null);
    setAdminProfile(null);
    setIsAdmin(false);

    const newSession: StudentSession = {
      studentId: verifiedStudent.id,
      usn: verifiedStudent.usn,
      name: verifiedStudent.name,
      departmentCode: verifiedStudent.departmentCode,
      semester: verifiedStudent.semester,
      section: verifiedStudent.section,
      loginAt: new Date().toISOString(),
      deviceId
    };

    LocalDataService.setStudentSession(newSession);
    setStudentSession(newSession);
    setStudentUser(verifiedStudent);
    setAuthError(null);

    return {
      success: true,
      student: verifiedStudent
    };
  };

  const signOutStudent = () => {
    LocalDataService.setStudentSession(null);
    setStudentSession(null);
    setStudentUser(null);
  };

  const refreshStudentProfile = useCallback(() => {
    restoreStudentSession();
  }, [restoreStudentSession]);

  const signOut = async () => {
    setIsLoading(true);
    try {
      if (adminToken) {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` }
        }).catch(() => {});
      }
      LocalDataService.setDevAdminSession(null);
      LocalDataService.setStudentSession(null);
      if (auth && isFirebaseActive && auth.currentUser) {
        await fbSignOut(auth).catch(() => {});
      }
      setAdminApiToken(null);
      setAdminToken(null);
      setCurrentUser(null);
      setAdminProfile(null);
      setIsAdmin(false);
      setStudentSession(null);
      setStudentUser(null);
    } catch (err: any) {
      console.error('Sign out error:', err);
      setAuthError(err.message || 'Failed to sign out.');
    } finally {
      setIsLoading(false);
    }
  };

  const clearError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        adminProfile,
        adminToken,
        isAdmin,
        needsAdminSetup,
        adminApiUnavailable,
        studentUser,
        studentSession,
        isStudent: Boolean(studentUser && studentSession),
        deviceId,
        isLoading,
        authError,
        isDevAuth: false,
        signInAdminWithPassword,
        setupAdminPassword,
        refreshAdminAuthStatus,
        signInStudentByUsn,
        signOutStudent,
        refreshStudentProfile,
        signOut,
        clearError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
