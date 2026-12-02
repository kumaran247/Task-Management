import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authAPI } from '../services/api';
import { isFirebaseConfigured } from '../config/firebase';
import {
  resolveGoogleRedirectResult,
  signInWithGoogle,
  signOutFirebase,
  subscribeToFirebaseAuth,
} from '../services/firebaseAuthService';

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
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const signingOutRef = useRef(false);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  useEffect(() => {
    let isMounted = true;
    let unsubscribeFirebase = () => {};

    const initAuth = async () => {
      if (isFirebaseConfigured) {
        const redirectResult = await resolveGoogleRedirectResult();
        if (!isMounted) return;

        if (redirectResult.error) {
          setAuthError(redirectResult.error);
        }

        if (redirectResult.user) {
          persistSession(redirectResult.user, redirectResult.token, 'firebase');
          setUser(redirectResult.user);
          setLoading(false);
        }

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
      // Ensure any prior Firebase Google session cannot resurface on refresh
      await signOutFirebase().catch(() => {});

      const cleanEmail = (email || '').trim().toLowerCase();
      let response;
      try {
        response = await authAPI.login({ email: cleanEmail, password });
      } catch (apiErr) {
        if (apiErr.response) {
          return {
            success: false,
            error: apiErr.response.data?.message || 'Invalid email or password',
          };
        }
        // Offline / static hosting fallback for email+password demo mode
        const demoId = 'user-' + cleanEmail.replace(/[^a-z0-9]/g, '_');
        const demoUser = {
          id: demoId,
          uid: demoId,
          name: cleanEmail.split('@')[0] || 'User',
          email: cleanEmail,
          provider: 'local',
          role: 'user',
        };
        const demoToken = 'taskflow-demo-jwt-' + demoId;
        persistSession(demoUser, demoToken, 'local');
        setUser(demoUser);
        return { success: true };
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
      // Ensure any prior Firebase Google session cannot resurface on refresh
      await signOutFirebase().catch(() => {});

      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanName = (name || cleanEmail.split('@')[0]).trim();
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
        // Offline / static hosting fallback for account registration
        const demoId = 'user-' + cleanEmail.replace(/[^a-z0-9]/g, '_');
        const demoUser = {
          id: demoId,
          uid: demoId,
          name: cleanName,
          email: cleanEmail,
          provider: 'local',
          role: 'user',
        };
        const demoToken = 'taskflow-demo-jwt-' + demoId;
        persistSession(demoUser, demoToken, 'local');
        setUser(demoUser);
        return { success: true };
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

  const value = {
    user,
    login,
    register,
    loginWithGoogle,
    googleLogin: loginWithGoogle,
    logout,
    loading,
    authError,
    clearAuthError,
    isAuthenticated: Boolean(user),
    isFirebaseConfigured,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
