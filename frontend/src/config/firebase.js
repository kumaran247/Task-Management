import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

const REQUIRED_ENV_MAP = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  appId: 'VITE_FIREBASE_APP_ID',
};

const isPlaceholderValue = (val) => {
  if (!val) return true;
  const lower = val.toLowerCase();
  return (
    lower.includes('your_') ||
    lower.includes('placeholder') ||
    lower === 'undefined' ||
    lower === 'null'
  );
};

export const missingFirebaseConfigKeys = Object.entries(REQUIRED_ENV_MAP)
  .filter(([configKey]) => isPlaceholderValue(firebaseConfig[configKey]))
  .map(([, envName]) => envName);

export const isFirebaseConfigured = missingFirebaseConfigKeys.length === 0;

let app = null;
let auth = null;
let db = null;
let googleProvider = null;
let firebaseInitError = null;

if (isFirebaseConfigured) {
  try {
    // Initialize Firebase only once across HMR / module reloads
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);

    // Enable persistent authentication sessions across browser refreshes
    setPersistence(auth, browserLocalPersistence).catch((err) => {
      console.warn('Firebase persistence setup warning:', err);
    });

    googleProvider = new GoogleAuthProvider();
    googleProvider.addScope('profile');
    googleProvider.addScope('email');
    googleProvider.setCustomParameters({
      prompt: 'select_account',
    });
  } catch (err) {
    firebaseInitError = err;
    console.error('Firebase initialization failed:', err);
  }
}

export {
  app,
  auth,
  db,
  googleProvider,
  firebaseInitError,
};
