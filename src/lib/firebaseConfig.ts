/**
 * Safe Firebase Configuration Loader
 * Supports environment variables, local applet config, and graceful fallback for development.
 */

export interface FirebaseAppConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

import appletConfig from '../../firebase-applet-config.json';

// Configuration from env or local applet configuration
const CONFIG: FirebaseAppConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletConfig.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletConfig.appId || '',
  firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)'
};

// Check if valid Firebase credentials are provided
export const isFirebaseConfigured = (): boolean => {
  const key = CONFIG.apiKey;
  const project = CONFIG.projectId;
  if (key && project && key !== 'YOUR_FIREBASE_API_KEY' && project !== 'your-project-id') {
    return true;
  }
  return false;
};

export const getFirebaseConfig = (): FirebaseAppConfig => {
  return CONFIG;
};

