import { useState } from 'react';
import { formatAccountTimestamp, getProviderMeta } from './profileUtils';

const AccountSecurityCard = ({ user, onRequestPasswordReset, onRequestSignOut }) => {
  const providerMeta = getProviderMeta(user?.provider);
  const lastSignIn = formatAccountTimestamp(user?.lastSignInAt);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetFeedback, setResetFeedback] = useState({ type: '', text: '' });

  const handlePasswordReset = async () => {
    if (sendingReset) return;
    setResetFeedback({ type: '', text: '' });
    setSendingReset(true);
    try {
      await onRequestPasswordReset();
      setResetFeedback({
        type: 'success',
        text: `Password reset email sent to ${user?.email}. Check your inbox to complete the change.`,
      });
    } catch (err) {
      setResetFeedback({
        type: 'error',
        text: err?.message || 'Could not send password reset email.',
      });
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <section
      aria-label="Account and Security"
      className="bg-white rounded-2xl border border-[#E7EAF1] p-6 shadow-sm flex flex-col justify-between space-y-5"
    >
      <div>
        <h2 className="text-base font-bold text-[#17233D]">Account & Security</h2>
        <p className="text-xs text-[#7D8AA3] mt-0.5">
          Verified authentication details and active session status.
        </p>
      </div>

      <div className="space-y-3">
        <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D8AA3] block">
              Authentication Provider
            </span>
            <span className="text-sm font-bold text-[#17233D] block truncate mt-0.5">
              {providerMeta.label}
            </span>
            <span className="text-xs text-[#7D8AA3] block">{providerMeta.summary}</span>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
            Signed In
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D8AA3] block">
              Account Email
            </span>
            <span className="text-xs font-semibold text-[#17233D] block truncate mt-1">
              {user?.email || 'No email'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7D8AA3] block">
              Session Activity
            </span>
            <span className="text-xs font-semibold text-[#17233D] block mt-1">
              {lastSignIn ? `Last sign-in: ${lastSignIn}` : 'Active authenticated session'}
            </span>
          </div>
        </div>

        {providerMeta.supportsPasswordReset ? (
          <div className="p-4 rounded-xl border border-[#E7EAF1] space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-[#17233D] block">
                  Password Management
                </span>
                <span className="text-xs text-[#7D8AA3]">
                  Send a secure Firebase password reset link to your email.
                </span>
              </div>
              <button
                type="button"
                disabled={sendingReset}
                onClick={handlePasswordReset}
                className="px-3.5 py-2 rounded-xl bg-[#F3F5F9] hover:bg-[#E7EAF1] disabled:opacity-60 text-[#17233D] text-xs font-semibold transition shrink-0"
              >
                {sendingReset ? 'Sending...' : 'Send Reset Email'}
              </button>
            </div>
            {resetFeedback.text && (
              <p
                className={`text-xs font-medium ${
                  resetFeedback.type === 'error' ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {resetFeedback.text}
              </p>
            )}
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-[#F3F5F9]/70 border border-[#E7EAF1] text-xs text-[#7D8AA3]">
            {user?.provider === 'google'
              ? 'Password and two-factor security are managed directly by your Google Account.'
              : 'Your session is authenticated cleanly using signed token verification.'}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-[#E7EAF1] flex items-center justify-between gap-3">
        <span className="text-xs text-[#7D8AA3]">End session safely on this browser</span>
        <button
          type="button"
          onClick={onRequestSignOut}
          className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition"
        >
          Sign Out
        </button>
      </div>
    </section>
  );
};

export default AccountSecurityCard;
