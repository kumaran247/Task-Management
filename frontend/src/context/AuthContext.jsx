import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authAPI } from '../services/api';
import { isFirebaseConfigured } from '../config/firebase';
import {
  registerWithEmailFirebase,
  resolveGoogleRedirectResult,
  sendFirebasePasswordReset,
  signInWithEmailFirebase,
  signInWithGoogle,
  signOutFirebase,
  subscribeToFirebaseAuth,
  updateFirebaseUserProfile,
} from '../services/firebaseAuthService';

const DEFAULT_PREFERENCES = {
  defaultWorkspaceId: '',
  dueAlertsEnabled: true,
  commentAlertsEnabled: true,
};

const getPrefsStorageKey = (uid) => (uid ? `taskflow_user_prefs_${uid}` : null);
const getDefaultWsStorageKey = (uid) => (uid ? `taskflow_default_workspace_${uid}` : null);

const readCachedPreferences = (uid) => {
  try {
    const key = getPrefsStorageKey(uid);
    if (!key) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      defaultWorkspaceId: typeof parsed.defaultWorkspaceId === 'string' ? parsed.defaultWorkspaceId : '',
      dueAlertsEnabled: parsed.dueAlertsEnabled !== false,
      commentAlertsEnabled: parsed.commentAlertsEnabled !== false,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
};

const writeCachedPreferences = (uid, prefs) => {
  try {
    const key = getPrefsStorageKey(uid);
    if (key) localStorage.setItem(key, JSON.stringify(prefs));
    const wsKey = getDefaultWsStorageKey(uid);
    if (wsKey) {
      if (prefs?.defaultWorkspaceId) localStorage.setItem(wsKey, prefs.defaultWorkspaceId);
      else localStorage.removeItem(wsKey);
    }
  } catch {}
};

const AuthContext = createContext();

const AUTH_PROVIDER_KEY = 'auth_provider';

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const isJwtExpired = (token) => {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3) {
    // Non-JWT offline fallback tokens do not carry an exp claim
    return false;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp === 'number') {
      return Date.now() >= payload.exp * 1000;
    }
    return false;
  } catch {
    return true;
  }
};

export const readStoredSession = () => {
  const token = localStorage.getItem('token');
  const rawUser = localStorage.getItem('user');
  const provider = localStorage.getItem(AUTH_PROVIDER_KEY);

  if (!token || !rawUser) {
    return { user: null, provider: null, expired: false };
  }

  if (isJwtExpired(token)) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem(AUTH_PROVIDER_KEY);
    return { user: null, provider: null, expired: true };
  }

  try {
    const parsedUser = JSON.parse(rawUser);
    if (!parsedUser || !(parsedUser.uid || parsedUser.id || parsedUser._id || parsedUser.email)) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem(AUTH_PROVIDER_KEY);
      return { user: null, provider: null, expired: false };
    }
    return { user: parsedUser, provider, expired: false };
  } catch {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem(AUTH_PROVIDER_KEY);
    return { user: null, provider: null, expired: false };
  }
};

export const persistSession = (userData, token, provider) => {
  if (token) {
    localStorage.setItem('token', token);
  }
  localStorage.setItem('user', JSON.stringify(userData));
  localStorage.setItem(AUTH_PROVIDER_KEY, provider);
};

export const clearStoredSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem(AUTH_PROVIDER_KEY);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [preferences, setPreferences] = useState({ ...DEFAULT_PREFERENCES });
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const signingOutRef = useRef(false);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  // Sync profile overrides & saved preferences when an authenticated user session loads
  useEffect(() => {
    const uid = user?.uid || user?.id;
    if (!uid) {
      setPreferences({ ...DEFAULT_PREFERENCES });
      return;
    }

    setPreferences(readCachedPreferences(uid));

    let cancelled = false;
    const syncProfileFromBackend = async () => {
      try {
        const res = await authAPI.getProfile();
        if (cancelled || !res?.data) return;
        const { profile, preferences: serverPrefs } = res.data;
        if (serverPrefs) {
          const normalizedPrefs = {
            defaultWorkspaceId: serverPrefs.defaultWorkspaceId || '',
            dueAlertsEnabled: serverPrefs.dueAlertsEnabled !== false,
            commentAlertsEnabled: serverPrefs.commentAlertsEnabled !== false,
          };
          setPreferences(normalizedPrefs);
          writeCachedPreferences(uid, normalizedPrefs);
        }
        if (profile && (profile.name || profile.photoURL || profile.createdAt)) {
          setUser((prev) => {
            if (!prev || (prev.uid || prev.id) !== uid) return prev;
            const merged = {
              ...prev,
              name: profile.name || prev.name,
              displayName: profile.displayName || profile.name || prev.displayName,
              photoURL: profile.photoURL !== undefined ? (profile.photoURL || prev.photoURL) : prev.photoURL,
              avatar: profile.photoURL !== undefined ? (profile.photoURL || prev.avatar) : prev.avatar,
              createdAt: prev.createdAt || profile.createdAt || '',
            };
            try {
              localStorage.setItem('user', JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
      } catch {
        // Offline / static hosting safely uses local cached preferences
      }
    };

    syncProfileFromBackend();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, user?.id]);

  useEffect(() => {
    let isMounted = true;
    let unsubscribeFirebase = () => {};

    const initAuth = () => {
      if (isFirebaseConfigured) {
        // Subscribe immediately so persisted IndexedDB auth resolves without waiting on network
        unsubscribeFirebase = subscribeToFirebaseAuth(
          (firebaseUser, firebaseToken) => {
            if (!isMounted || signingOutRef.current) return;

            if (firebaseUser) {
              persistSession(firebaseUser, firebaseToken, 'firebase');
              setUser(firebaseUser);
              setAuthError('');
              setLoading(false);
              return;
            }

            // Firebase reports no active Google session.
            // Preserve local email/password session only if that was the active provider.
            const storedProvider = localStorage.getItem(AUTH_PROVIDER_KEY);
            if (storedProvider === 'firebase') {
              clearStoredSession();
              setUser(null);
            } else {
              const restored = readStoredSession();
              if (restored.expired) {
                setAuthError('Your session has expired. Please sign in again.');
              }
              setUser(restored.user);
            }
            setLoading(false);
          },
          (sessionMessage) => {
            if (!isMounted) return;
            clearStoredSession();
            setUser(null);
            setAuthError(sessionMessage || 'Your session has expired. Please sign in again.');
            setLoading(false);
          }
        );

        // Resolve any redirect sign-in in parallel without blocking initial render
        resolveGoogleRedirectResult().then((redirectResult) => {
          if (!isMounted) return;
          if (redirectResult.error) {
            setAuthError(redirectResult.error);
          }
          if (redirectResult.user) {
            persistSession(redirectResult.user, redirectResult.token, 'firebase');
            setUser(redirectResult.user);
            setLoading(false);
          }
        });
      } else {
        const storedProvider = localStorage.getItem(AUTH_PROVIDER_KEY);
        if (storedProvider === 'firebase') {
          clearStoredSession();
          setUser(null);
        } else {
          const restored = readStoredSession();
          if (restored.expired) {
            setAuthError('Your session has expired. Please sign in again.');
          }
          setUser(restored.user);
        }
        setLoading(false);
      }
    };

    initAuth();

    // Sync logout / account switches across browser tabs immediately
    const handleStorageSync = (event) => {
      if (
        event.key === 'user' ||
        event.key === 'token' ||
        event.key === AUTH_PROVIDER_KEY ||
        event.key === null
      ) {
        const restored = readStoredSession();
        setUser(restored.user);
        if (!restored.user) {
          setAuthError('');
        }
      }
    };
    window.addEventListener('storage', handleStorageSync);

    return () => {
      isMounted = false;
      unsubscribeFirebase();
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  const login = async (email, password) => {
    setAuthError('');
    try {
      const cleanEmail = (email || '').trim().toLowerCase();

      let firebaseAttemptedRejection = false;

      // Try Firebase Email/Password authentication first when configured
      if (isFirebaseConfigured) {
        const fbResult = await signInWithEmailFirebase(cleanEmail, password);
        if (fbResult.success && fbResult.user) {
          persistSession(fbResult.user, fbResult.token, 'firebase');
          setUser(fbResult.user);
          return { success: true };
        }
        if (
          fbResult.code !== 'auth/not-configured' &&
          fbResult.code !== 'auth/operation-not-allowed' &&
          fbResult.code !== 'auth/user-not-found' &&
          fbResult.code !== 'auth/invalid-credential'
        ) {
          return { success: false, error: fbResult.error || 'Invalid email or password' };
        }
        if (
          fbResult.code === 'auth/user-not-found' ||
          fbResult.code === 'auth/invalid-credential'
        ) {
          firebaseAttemptedRejection = true;
        }
      }

      // Ensure any prior Firebase Google session cannot resurface on refresh
      await signOutFirebase().catch(() => {});

      let response;
      try {
        response = await authAPI.login({ email: cleanEmail, password });
      } catch (apiErr) {
        if (apiErr.response) {
          if (firebaseAttemptedRejection && apiErr.response.status >= 500) {
            return { success: false, error: 'Invalid email or password' };
          }
          return {
            success: false,
            error: apiErr.response.data?.message || 'Invalid email or password',
          };
        }
        if (firebaseAttemptedRejection) {
          return { success: false, error: 'Invalid email or password' };
        }
        return {
          success: false,
          error:
            'Unable to reach the authentication server. Please check your connection or try again in a few seconds.',
        };
      }

      if (response?.data?.token) {
        const apiUser = {
          ...response.data.user,
          uid: response.data.user?.id || response.data.user?._id,
          provider: 'local',
        };
        persistSession(apiUser, response.data.token, 'local');
        setUser(apiUser);
        return { success: true };
      }
      return { success: false, error: 'Invalid response from server' };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message || 'Login failed',
      };
    }
  };

  const register = async (name, email, password) => {
    setAuthError('');
    try {
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanName = (name || cleanEmail.split('@')[0]).trim();

      // Try Firebase Email/Password registration first when configured
      if (isFirebaseConfigured) {
        const fbResult = await registerWithEmailFirebase(cleanName, cleanEmail, password);
        if (fbResult.success && fbResult.user) {
          persistSession(fbResult.user, fbResult.token, 'firebase');
          setUser(fbResult.user);
          return { success: true };
        }
        if (
          fbResult.code !== 'auth/not-configured' &&
          fbResult.code !== 'auth/operation-not-allowed'
        ) {
          return { success: false, error: fbResult.error || 'Registration failed' };
        }
      }

      // Ensure any prior Firebase Google session cannot resurface on refresh
      await signOutFirebase().catch(() => {});

      let response;
      try {
        response = await authAPI.register({ name: cleanName, email: cleanEmail, password });
      } catch (apiErr) {
        if (apiErr.response) {
          return {
            success: false,
            error: apiErr.response.data?.message || 'Registration failed',
          };
        }
        return {
          success: false,
          error:
            'Unable to reach the registration server. Please wait a moment and try again.',
        };
      }

      if (response?.data?.token) {
        const apiUser = {
          ...response.data.user,
          uid: response.data.user?.id || response.data.user?._id,
          provider: 'local',
        };
        persistSession(apiUser, response.data.token, 'local');
        setUser(apiUser);
        return { success: true };
      }
      return { success: false, error: 'Registration failed' };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || error.message || 'Registration failed',
      };
    }
  };

  const loginWithGoogle = async () => {
    setAuthError('');
    // Clear any stale local session before initiating Google auth
    clearStoredSession();
    const result = await signInWithGoogle();

    if (result.redirecting) {
      return result;
    }

    if (result.success && result.user) {
      persistSession(result.user, result.token, 'firebase');
      setUser(result.user);
      return { success: true, user: result.user };
    }

    if (result.error && !result.cancelled) {
      setAuthError(result.error);
    }

    return result;
  };

  const logout = async () => {
    signingOutRef.current = true;
    // Clear local session and in-memory user immediately so UI unmounts protected state right away
    clearStoredSession();
    setUser(null);
    setAuthError('');
    try {
      await signOutFirebase();
    } catch (err) {
      console.warn('Firebase sign-out warning:', err);
    } finally {
      signingOutRef.current = false;
    }
  };

  const updateProfileDetails = async ({ displayName, photoURL = '' }) => {
    if (!user) {
      throw new Error('You must be signed in to update your profile.');
    }
    const cleanName = String(displayName || '').trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      throw new Error('Display name must be between 2 and 80 characters.');
    }
    const cleanPhoto = typeof photoURL === 'string' ? photoURL.trim() : '';
    if (cleanPhoto && !/^https?:\/\/.+/i.test(cleanPhoto)) {
      throw new Error('Profile photo URL must start with http:// or https://.');
    }

    let firebaseMapped = null;
    if (user.provider === 'google' || user.provider === 'firebase-password') {
      try {
        firebaseMapped = await updateFirebaseUserProfile({
          displayName: cleanName,
          photoURL: cleanPhoto,
        });
      } catch (fbErr) {
        throw new Error(fbErr?.message || 'Failed to update Firebase profile.');
      }
    }

    let backendProfile = null;
    try {
      const res = await authAPI.updateProfile({
        name: cleanName,
        displayName: cleanName,
        photoURL: cleanPhoto,
      });
      backendProfile = res?.data?.profile || null;
    } catch (apiErr) {
      if (apiErr?.response?.data?.message) {
        throw new Error(apiErr.response.data.message);
      }
      // If offline/static hosting without backend URL, Firebase / local session still persists cleanly
    }

    const updatedUser = {
      ...user,
      ...(firebaseMapped || {}),
      name: backendProfile?.name || cleanName,
      displayName: backendProfile?.displayName || cleanName,
      photoURL: cleanPhoto,
      avatar: cleanPhoto,
    };
    const token = localStorage.getItem('token');
    const provider = localStorage.getItem(AUTH_PROVIDER_KEY) || (user.provider === 'local' ? 'local' : 'firebase');
    persistSession(updatedUser, token, provider);
    setUser(updatedUser);
    return updatedUser;
  };

  const updatePreferences = async (partialPrefs) => {
    const uid = user?.uid || user?.id;
    if (!uid) throw new Error('You must be signed in to update preferences.');

    const nextPrefs = {
      defaultWorkspaceId:
        partialPrefs.defaultWorkspaceId !== undefined
          ? String(partialPrefs.defaultWorkspaceId || '').trim()
          : preferences.defaultWorkspaceId,
      dueAlertsEnabled:
        partialPrefs.dueAlertsEnabled !== undefined
          ? Boolean(partialPrefs.dueAlertsEnabled)
          : preferences.dueAlertsEnabled,
      commentAlertsEnabled:
        partialPrefs.commentAlertsEnabled !== undefined
          ? Boolean(partialPrefs.commentAlertsEnabled)
          : preferences.commentAlertsEnabled,
    };

    try {
      const res = await authAPI.updatePreferences(nextPrefs);
      if (res?.data?.preferences) {
        setPreferences(res.data.preferences);
        writeCachedPreferences(uid, res.data.preferences);
        return res.data.preferences;
      }
    } catch (apiErr) {
      if (apiErr?.response?.data?.message) {
        throw new Error(apiErr.response.data.message);
      }
    }

    setPreferences(nextPrefs);
    writeCachedPreferences(uid, nextPrefs);
    return nextPrefs;
  };

  const requestPasswordReset = async () => {
    if (!user?.email || user.provider !== 'firebase-password') {
      throw new Error('Password reset emails are only supported for Firebase email/password accounts.');
    }
    await sendFirebasePasswordReset(user.email);
  };

  const sendPasswordResetByEmail = async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Please enter your email address above first.');
    }
    if (!isFirebaseConfigured) {
      throw new Error('Password reset requires Firebase Authentication configuration.');
    }
    await sendFirebasePasswordReset(cleanEmail);
  };

  const value = {
    user,
    preferences,
    login,
    register,
    loginWithGoogle,
    googleLogin: loginWithGoogle,
    logout,
    updateProfileDetails,
    updatePreferences,
    requestPasswordReset,
    sendPasswordResetByEmail,
    loading,
    authError,
    clearAuthError,
    isAuthenticated: Boolean(user),
    isFirebaseConfigured,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
