import { useState, useEffect } from 'react';

const AccountActionsCard = ({ onSignOut, showConfirmModal, setShowConfirmModal }) => {
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!showConfirmModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !signingOut) {
        setShowConfirmModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showConfirmModal, signingOut, setShowConfirmModal]);

  const handleConfirmLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
      setShowConfirmModal(false);
    }
  };

  return (
    <>
      <section
        aria-label="Account Actions"
        className="bg-white rounded-2xl border border-[#E7EAF1] p-6 shadow-sm space-y-4"
      >
        <div>
          <h2 className="text-base font-bold text-[#17233D]">Account Actions</h2>
          <p className="text-xs text-[#7D8AA3] mt-0.5">
            Session lifecycle controls for this device.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-sm font-bold text-[#17233D] block">
              Sign Out of TaskFlow
            </span>
            <span className="text-xs text-[#7D8AA3]">
              Terminates your active session and returns to the sign-in screen.
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowConfirmModal(true)}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition shrink-0 self-start sm:self-center"
          >
            Sign Out
          </button>
        </div>
      </section>

      {showConfirmModal && (
        <div
          className="fixed inset-0 z-50 bg-[#17233D]/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="signout-dialog-title"
        >
          <div className="bg-white rounded-2xl border border-[#E7EAF1] shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 id="signout-dialog-title" className="text-lg font-bold text-[#17233D]">
              Sign out of your account?
            </h3>
            <p className="text-xs text-[#7D8AA3] leading-relaxed">
              You will be signed out of TaskFlow on this browser and will need to sign in again to access your workspaces.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-xl bg-[#F3F5F9] hover:bg-[#E7EAF1] text-[#17233D] text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={handleConfirmLogout}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold transition"
              >
                {signingOut ? 'Signing Out...' : 'Confirm Sign Out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AccountActionsCard;
