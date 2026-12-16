import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { initializeFirestore, getFirestore, Firestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getFirebaseConfig, isFirebaseConfigured } from './firebaseConfig.ts';

// Check if Firebase is configured via valid environment variables or credentials
export const isFirebaseActive = isFirebaseConfigured();

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;

if (isFirebaseActive) {
  try {
    const config = getFirebaseConfig();
    const databaseId = config.firestoreDatabaseId || '(default)';
    appInstance = getApps().length > 0 ? getApp() : initializeApp(config);
    authInstance = getAuth(appInstance);
    
    // In browser preview environments & sandboxed iframes, WebSockets often fail or get blocked.
    // Initializing with experimentalForceLongPolling guarantees immediate, reliable HTTP connection
    // and eliminates "Could not reach Cloud Firestore backend. Connection failed" warnings.
    try {
      dbInstance = initializeFirestore(
        appInstance,
        {
          experimentalForceLongPolling: true,
        },
        databaseId
      );
    } catch {
      dbInstance = getFirestore(appInstance, databaseId);
    }

    storageInstance = getStorage(appInstance);
  } catch (err) {
    console.warn('Firebase initialization skipped or failed:', err);
    appInstance = null;
    authInstance = null;
    dbInstance = null;
    storageInstance = null;
  }
}

export const app = appInstance;
export const auth = authInstance;
export const db = dbInstance;
export const storage = storageInstance;

async function testConnection() {
  if (!dbInstance) return;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined' && dbInstance) {
  void testConnection();
}

// Primary admin email identifier
export const BOOTSTRAPPED_ADMIN_EMAIL = 'mirzasaifbaig131@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo: currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
