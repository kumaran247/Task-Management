import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  firebaseInitError,
  googleProvider,
  isFirebaseConfigured,
  missingFirebaseConfigKeys,
} from '../config/firebase';

const SESSION_INVALID_CODES = new Set([
  'auth/user-token-expired',
  'auth/invalid-user-token',
  'auth/user-disabled',
  'auth/user-not-found',
]);

/**
 * Normalize a Firebase User into the TaskFlow application user profile shape.
 */
export const mapFirebaseUser = (firebaseUser) => {
  if (!firebaseUser) return null;

  const fallbackName = firebaseUser.email
    ? firebaseUser.email.split('@')[0]
    : 'User';

  const providerIds = Array.isArray(firebaseUser.providerData)
    ? firebaseUser.providerData.map((p) => p?.providerId).filter(Boolean)
    : [];

  const isPasswordOnly =
    providerIds.length > 0 &&
    !providerIds.includes('google.com') &&
    providerIds.includes('password');

  return {
    uid: firebaseUser.uid,
    id: firebaseUser.uid,
    name: firebaseUser.displayName || fallbackName,
    displayName: firebaseUser.displayName || fallbackName,
    email: (firebaseUser.email || '').toLowerCase(),
    photoURL: firebaseUser.photoURL || '',
    avatar: firebaseUser.photoURL || '',
    emailVerified: Boolean(firebaseUser.emailVerified),
    provider: isPasswordOnly ? 'firebase-password' : 'google',
    createdAt: firebaseUser.metadata?.creationTime || '',
    lastSignInAt: firebaseUser.metadata?.lastSignInTime || '',
    role: 'user',
  };
};

/**
 * Persist basic non-sensitive directory profile in /users/{uid} for member display.
 */
export const syncUserDirectoryProfile = async (user) => {
  if (!isFirebaseConfigured || !db || !auth?.currentUser || !user?.uid) {
    return;
  }
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        email: (user.email || '').toLowerCase(),
        displayName: user.displayName || user.name || 'User',
        photoURL: user.photoURL || '',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('User profile directory sync warning:', err);
  }
};

/**
 * Translate Firebase Auth error codes into actionable user-facing messages.
 */
export const getFirebaseAuthErrorDetails = (error) => {
  const code = error?.code || 'auth/unknown';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code,
        cancelled: true,
        message: 'Google sign-in was cancelled before completing.',
      };

    case 'auth/popup-blocked':
      return {
        code,
        cancelled: false,
        message: 'Sign-in popup was blocked by your browser. Please allow popups and try again.',
      };

    case 'auth/unauthorized-domain':
      return {
        code,
        cancelled: false,
        message:
          'This domain is not authorized in Firebase Authentication. Add this domain under Firebase Console -> Authentication -> Settings -> Authorized domains.',
      };

    case 'auth/operation-not-allowed':
      return {
        code,
        cancelled: false,
        message:
          'This sign-in method is not enabled in Firebase Authentication. Enable it in Firebase Console.',
      };

    case 'auth/invalid-api-key':
    case 'auth/configuration-not-found':
    case 'auth/app-deleted':
      return {
        code,
        cancelled: false,
        message:
          'Firebase configuration is invalid or incomplete. Verify your VITE_FIREBASE_* environment variables.',
      };

    case 'auth/network-request-failed':
      return {
        code,
        cancelled: false,
        message: 'Network error while connecting to Firebase Authentication. Check your internet connection and try again.',
      };

    case 'auth/account-exists-with-different-credential':
      return {
        code,
        cancelled: false,
        message: 'An account already exists with this email using a different sign-in method.',
      };

    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        cancelled: false,
        message: 'Invalid email or password.',
      };

    case 'auth/email-already-in-use':
      return {
        code,
        cancelled: false,
        message: 'An account with this email already exists.',
      };

    case 'auth/weak-password':
      return {
        code,
        cancelled: false,
        message: 'Password should be at least 6 characters.',
      };

    case 'auth/user-disabled':
      return {
        code,
        cancelled: false,
        message: 'This user account has been disabled. Please contact support.',
      };

    case 'auth/user-token-expired':
    case 'auth/invalid-user-token':
    case 'auth/requires-recent-login':
      return {
        code,
        cancelled: false,
        sessionExpired: true,
        message: 'Your authentication session has expired. Please sign in again.',
      };

    case 'auth/too-many-requests':
      return {
        code,
        cancelled: false,
        message: 'Too many sign-in attempts. Please wait a moment and try again.',
      };

    default:
      return {
        code,
        cancelled: false,
        message: error?.message || 'Authentication failed. Please try again.',
      };
  }
};

export const getFirebaseAvailability = () => {
  if (!isFirebaseConfigured) {
    return {
      ready: false,
      code: 'auth/not-configured',
      error: `Firebase Authentication is not configured yet. Missing: ${missingFirebaseConfigKeys.join(', ')}.`,
    };
  }
  if (firebaseInitError || !auth || !googleProvider) {
    return {
      ready: false,
      code: 'auth/init-failed',
      error: firebaseInitError?.message || 'Firebase Authentication failed to initialize.',
    };
  }
  return { ready: true };
};

/**
 * Sign in with Google using Firebase Authentication.
 * Uses popup flow by default and falls back to redirect flow if popups are blocked.
 */
export const signInWithGoogle = async () => {
  const availability = getFirebaseAvailability();
  if (!availability.ready) {
    return {
      success: false,
      code: availability.code,
      error: availability.error,
    };
  }

  try {
    await setPersistence(auth, browserLocalPersistence);
    const credential = await signInWithPopup(auth, googleProvider);
    const token = await credential.user.getIdToken();
    const mapped = mapFirebaseUser(credential.user);
    syncUserDirectoryProfile(mapped);
    return {
      success: true,
      user: mapped,
      token,
    };
  } catch (error) {
    if (
      error?.code === 'auth/popup-blocked' ||
      error?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return {
          success: false,
          redirecting: true,
        };
      } catch (redirectErr) {
        const details = getFirebaseAuthErrorDetails(redirectErr);
        return {
          success: false,
          code: details.code,
          cancelled: details.cancelled,
          error: details.message,
        };
      }
    }

    const details = getFirebaseAuthErrorDetails(error);
    return {
      success: false,
      code: details.code,
      cancelled: details.cancelled,
      error: details.message,
    };
  }
};

/**
 * Sign in with email and password via Firebase Authentication.
 */
export const signInWithEmailFirebase = async (email, password) => {
  if (!isFirebaseConfigured || !auth) {
    return { success: false, code: 'auth/not-configured' };
  }
  try {
    await setPersistence(auth, browserLocalPersistence);
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const token = await credential.user.getIdToken();
    const mapped = mapFirebaseUser(credential.user);
    syncUserDirectoryProfile(mapped);
    return { success: true, user: mapped, token };
  } catch (error) {
    const details = getFirebaseAuthErrorDetails(error);
    return { success: false, code: details.code, error: details.message };
  }
};

/**
 * Register a new email and password account via Firebase Authentication.
 */
export const registerWithEmailFirebase = async (name, email, password) => {
  if (!isFirebaseConfigured || !auth) {
    return { success: false, code: 'auth/not-configured' };
  }
  try {
    await setPersistence(auth, browserLocalPersistence);
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    if (name) {
      await updateProfile(credential.user, { displayName: name });
    }
    const token = await credential.user.getIdToken();
    const mapped = mapFirebaseUser({
      ...credential.user,
      displayName: name || credential.user.displayName,
    });
    syncUserDirectoryProfile(mapped);
    return { success: true, user: mapped, token };
  } catch (error) {
    const details = getFirebaseAuthErrorDetails(error);
    return { success: false, code: details.code, error: details.message };
  }
};

/**
 * Complete any pending redirect-based Google sign-in on startup.
 */
export const resolveGoogleRedirectResult = async () => {
  if (!isFirebaseConfigured || !auth) {
    return { user: null, token: null, error: null };
  }

  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) {
      return { user: null, token: null, error: null };
    }
    const token = await result.user.getIdToken();
    const mapped = mapFirebaseUser(result.user);
    syncUserDirectoryProfile(mapped);
    return {
      user: mapped,
      token,
      error: null,
    };
  } catch (error) {
    const details = getFirebaseAuthErrorDetails(error);
    return {
      user: null,
      token: null,
      error: details.cancelled ? null : details.message,
    };
  }
};

/**
 * Monitor Firebase auth state changes and validate active sessions.
 */
export const subscribeToFirebaseAuth = (onAuthChange, onSessionInvalid) => {
  if (!isFirebaseConfigured || !auth) {
    return () => {};
  }

  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      onAuthChange(null, null);
      return;
    }

    try {
      const token = await firebaseUser.getIdToken();
      const mapped = mapFirebaseUser(firebaseUser);
      syncUserDirectoryProfile(mapped);
      onAuthChange(mapped, token);
    } catch (error) {
      const code = error?.code || '';
      if (SESSION_INVALID_CODES.has(code)) {
        try {
          await signOut(auth);
        } catch {
          // Ignore sign-out cleanup errors on already-invalid session
        }
        if (onSessionInvalid) {
          onSessionInvalid(getFirebaseAuthErrorDetails(error).message);
        }
        onAuthChange(null, null);
        return;
      }

      onAuthChange(mapFirebaseUser(firebaseUser), null);
    }
  });
};

/**
 * Retrieve a fresh Firebase ID token for the active user, or null if invalid/signed out.
 */
export const getActiveFirebaseToken = async (forceRefresh = false) => {
  if (!isFirebaseConfigured || !auth?.currentUser) {
    return null;
  }
  return auth.currentUser.getIdToken(forceRefresh);
};

/**
 * Update displayName and photoURL on the active Firebase Authentication user.
 */
export const updateFirebaseUserProfile = async ({ displayName, photoURL }) => {
  if (!isFirebaseConfigured || !auth?.currentUser) {
    return null;
  }
  await updateProfile(auth.currentUser, {
    displayName: displayName || auth.currentUser.displayName || '',
    photoURL: typeof photoURL === 'string' ? photoURL : auth.currentUser.photoURL || '',
  });
  await auth.currentUser.reload().catch(() => {});
  const mapped = mapFirebaseUser(auth.currentUser);
  await syncUserDirectoryProfile(mapped);
  return mapped;
};

/**
 * Send a Firebase password reset email for email/password accounts.
 */
export const sendFirebasePasswordReset = async (email) => {
  if (!isFirebaseConfigured || !auth || !email) {
    throw new Error('Password reset is unavailable for this session.');
  }
  await sendPasswordResetEmail(auth, email);
};

/**
 * Sign out from Firebase Authentication.
 */
export const signOutFirebase = async () => {
  if (!isFirebaseConfigured || !auth) {
    return;
  }
  await signOut(auth);
};
