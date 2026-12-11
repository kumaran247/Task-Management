import { useState, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AuthBackground from '../components/AuthBackground';

const Login = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: true,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const { login, loginWithGoogle, sendPasswordResetByEmail, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/dashboard';

  const handleChange = (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFormData({
      ...formData,
      [e.target.name]: value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    clearAuthError();
    setLoading(true);

    const result = await login(formData.email, formData.password);
    setLoading(false);
    if (result.success) {
      navigate(redirectTarget, { replace: true });
    } else {
      setError(result.error || 'Failed to sign in. Please check your credentials.');
    }
  };

  const handleGoogleOAuthLogin = async () => {
    setError('');
    clearAuthError();
    setGoogleLoading(true);
    try {
      const result = await loginWithGoogle();
      if (result?.redirecting) {
        return;
      }
      if (result?.success) {
        navigate(redirectTarget, { replace: true });
      } else if (result?.cancelled) {
        setError(result.error || 'Google sign-in was cancelled.');
      } else {
        setError(result?.error || 'Google authentication failed.');
      }
    } catch (err) {
      setError(err?.message || 'Google authentication failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const displayError = error || authError;

  const dragStartRef = useRef(null);
  const [isDraggingPage, setIsDraggingPage] = useState(false);

  const handlePointerDown = (e) => {
    if (e.button && e.button !== 0) return;
    if (e.target.closest('input, textarea, select, button, a, label')) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerType: e.pointerType || 'mouse',
      triggered: false,
    };
  };

  const handlePointerMove = (e) => {
    const start = dragStartRef.current;
    if (!start || start.triggered) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (start.pointerType === 'mouse') {
      if (Math.hypot(dx, dy) > 8) {
        setIsDraggingPage(true);
      }
      if (Math.hypot(dx, dy) >= 75) {
        start.triggered = true;
        setIsDraggingPage(false);
        dragStartRef.current = null;
        navigate('/');
      }
    } else if (Math.abs(dx) >= 70 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      start.triggered = true;
      setIsDraggingPage(false);
      dragStartRef.current = null;
      navigate('/');
    }
  };

  const handlePointerEnd = () => {
    dragStartRef.current = null;
    setIsDraggingPage(false);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className={`relative min-h-screen flex flex-col justify-between items-center py-8 px-4 sm:px-6 lg:px-8 transition-colors duration-300 overflow-x-hidden touch-pan-y ${
        isDraggingPage ? 'select-none' : ''
      }`}
    >
      {/* 1. Modern Clean SaaS Background with Side Illustrations */}
      <AuthBackground />

      {/* 2. Centered Main Auth Card */}
      <div className="relative z-10 w-full max-w-[420px] my-auto">
        <div className="bg-white rounded-2xl border border-stone-200/90 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.08)] p-8 sm:p-9 transition-all duration-200">
          
          {/* Header Brand Logo */}
          <div className="flex flex-col items-center text-center space-y-2 mb-6">
            <Link to="/" className="group inline-flex items-center space-x-2.5 hover:opacity-95 transition">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#E44332] via-[#DC2626] to-[#C53123] flex items-center justify-center text-white font-extrabold text-lg shadow-md shadow-[#E44332]/30 group-hover:scale-105 transition-transform duration-200">
                T
              </div>
              <span className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-[#E44332] via-[#D33E31] to-[#991B1B] bg-clip-text text-transparent">
                TaskFlow
              </span>
            </Link>

            <h1 className="text-base font-bold text-slate-800 pt-2">
              Log in to continue
            </h1>
          </div>

          {/* Error Notice */}
          {displayError && (
            <div className="bg-rose-50 border border-rose-200 text-[#E44332] px-3.5 py-2.5 rounded-xl text-xs font-semibold mb-4 flex items-center space-x-2 animate-shake">
              <span>⚠️</span>
              <span className="flex-1">{displayError}</span>
            </div>
          )}
          {notice && !displayError && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold mb-4 flex items-center space-x-2">
              <span>✅</span>
              <span className="flex-1">{notice}</span>
            </div>
          )}

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Email <span className="text-[#E44332]">*</span>
              </label>
              <input
                id="email"
                type="email"
                name="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]/30 focus:border-[#E44332] transition"
                required
                autoComplete="email"
              />
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Password <span className="text-[#E44332]">*</span>
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-stone-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]/30 focus:border-[#E44332] transition"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  tabIndex={-1}
                >
                  {showPassword ? '👁️' : '🔒'}
                </button>
              </div>
            </div>

            {/* Remember Me Option */}
            <div className="flex items-center pt-0.5">
              <label className="inline-flex items-center cursor-pointer space-x-2">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleChange}
                  className="w-4 h-4 rounded text-[#E44332] focus:ring-[#E44332] border-stone-300"
                />
                <span className="text-xs text-slate-600 font-medium">
                  Remember me
                </span>
              </label>
            </div>

            {/* Primary Continue Button */}
            <div className="pt-1.5">
              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full py-2.5 px-4 bg-[#E44332] hover:bg-[#D33E31] active:bg-[#B91C1C] text-white text-sm font-bold rounded-lg shadow-sm hover:shadow-md shadow-[#E44332]/25 transition duration-150 flex items-center justify-center space-x-2 disabled:opacity-70"
              >
                <span>{loading ? 'Signing in...' : 'Continue'}</span>
                {loading && (
                  <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin ml-1" />
                )}
              </button>
            </div>
          </form>

          {/* Social Divider */}
          <div className="relative my-5 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-stone-200" />
            </div>
            <span className="relative bg-white px-3 text-xs text-slate-400 font-medium">
              Or continue with:
            </span>
          </div>

          {/* Real Google OAuth "Continue with Google" Button */}
          <div>
            <button
              type="button"
              onClick={handleGoogleOAuthLogin}
              disabled={loading || googleLoading}
              className="w-full py-2.5 px-4 bg-white hover:bg-stone-50 border border-stone-300 rounded-lg text-xs font-bold text-slate-700 shadow-xs transition flex items-center justify-center space-x-2.5 group active:scale-[0.99]"
            >
              {googleLoading ? (
                <span className="w-4 h-4 border-2 border-[#E44332]/40 border-t-[#E44332] rounded-full animate-spin" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.15C3.27 21.36 7.34 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.26C.46 8.17 0 9.99 0 12s.46 3.83 1.26 5.42l4.02-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.27 2.64 1.26 6.58l4.02 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
              )}
              <span>{googleLoading ? 'Connecting to Google OAuth...' : 'Continue with Google'}</span>
            </button>
          </div>

          {/* Bottom Card Navigation Links */}
          <div className="mt-6 pt-4 border-t border-stone-100 text-center text-xs text-slate-500 space-x-2">
            <button
              type="button"
              disabled={resetLoading || loading || googleLoading}
              onClick={async () => {
                setError('');
                setNotice('');
                clearAuthError();
                setResetLoading(true);
                try {
                  await sendPasswordResetByEmail(formData.email);
                  setNotice('If an account exists for that email in Firebase Auth, password reset instructions have been sent.');
                } catch (err) {
                  setError(err?.message || 'Unable to send password reset email.');
                } finally {
                  setResetLoading(false);
                }
              }}
              className="text-slate-500 hover:text-[#E44332] hover:underline disabled:opacity-60"
            >
              {resetLoading ? 'Sending reset...' : "Can't log in?"}
            </button>
            <span>•</span>
            <Link
              to="/register"
              className="font-bold text-[#E44332] hover:underline"
            >
              Create an account
            </Link>
          </div>
        </div>
      </div>

      {/* 4. Bottom Brand Footer */}
      <div className="relative z-10 text-center space-y-2 pt-6 pb-2 text-xs text-slate-400">
        <div className="flex items-center justify-center space-x-1.5 font-semibold text-slate-600">
          <span className="text-sm font-extrabold text-[#E44332]">▲</span>
          <span className="font-extrabold tracking-tight">TASKFLOW</span>
        </div>
        <p className="text-[11px]">
          One account for Projects, Kanban, Calendar, Analytics and more.
        </p>
        <div className="flex items-center justify-center space-x-3 text-[11px] text-slate-400">
          <a href="#privacy" onClick={(e) => e.preventDefault()} className="hover:underline">Privacy Policy ↗</a>
          <span>•</span>
          <a href="#terms" onClick={(e) => e.preventDefault()} className="hover:underline">User Notice ↗</a>
        </div>
      </div>
    </div>
  );
};

export default Login;
