import { useState, useEffect } from 'react';
import ProfileAvatar from './ProfileAvatar';
import { getDisplayName, getPhotoUrl } from './profileUtils';

const EditProfileModal = ({ isOpen, user, onClose, onSave }) => {
  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && user) {
      setDisplayName(getDisplayName(user));
      setPhotoURL(getPhotoUrl(user));
      setError('');
      setSaving(false);
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen || !user) return null;

  const isGoogle = user.provider === 'google';
  const previewUser = {
    ...user,
    displayName: displayName || getDisplayName(user),
    name: displayName || getDisplayName(user),
    photoURL: photoURL.trim(),
    avatar: photoURL.trim(),
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleanName = displayName.trim();
    const cleanPhoto = photoURL.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setError('Full name must be between 2 and 80 characters.');
      return;
    }
    if (cleanPhoto && !/^https?:\/\/.+/i.test(cleanPhoto)) {
      setError('Profile photo URL must start with http:// or https://.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave({ displayName: cleanName, photoURL: cleanPhoto });
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save profile changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17233D]/55 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-modal-title"
    >
      <div className="bg-white rounded-2xl border border-[#E7EAF1] shadow-2xl max-w-lg w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E7EAF1] flex items-center justify-between bg-[#F7F8FC]">
          <div>
            <h2 id="edit-profile-modal-title" className="text-lg font-bold text-[#17233D]">
              Edit Profile
            </h2>
            <p className="text-xs text-[#7D8AA3]">
              Update your supported TaskFlow profile details.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close Edit Profile modal"
            className="p-1.5 rounded-lg text-[#7D8AA3] hover:text-[#17233D] hover:bg-[#E7EAF1]/60 transition"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold"
            >
              {error}
            </div>
          )}

          {/* Avatar Live Preview */}
          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#F3F5F9] border border-[#E7EAF1]">
            <ProfileAvatar
              user={previewUser}
              sizeClass="w-14 h-14 text-lg"
              ringClass="ring-2 ring-white"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#17233D] truncate">
                {previewUser.displayName}
              </div>
              <div className="text-xs text-[#7D8AA3] truncate">{user.email}</div>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-display-name"
              className="block text-xs font-bold uppercase tracking-wider text-[#17233D] mb-1.5"
            >
              Full Name *
            </label>
            <input
              id="profile-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={80}
              required
              placeholder="Enter your display name"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] border border-[#E7EAF1] rounded-xl text-[#17233D] focus:outline-none focus:ring-2 focus:ring-[#E84535]/30 focus:border-[#E84535]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-photo-url"
              className="block text-xs font-bold uppercase tracking-wider text-[#17233D] mb-1.5"
            >
              Profile Photo URL (Optional)
            </label>
            <input
              id="profile-photo-url"
              type="url"
              value={photoURL}
              onChange={(e) => setPhotoURL(e.target.value)}
              placeholder="https://example.com/avatar.jpg"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FC] border border-[#E7EAF1] rounded-xl text-[#17233D] focus:outline-none focus:ring-2 focus:ring-[#E84535]/30 focus:border-[#E84535]"
            />
            <p className="text-[11px] text-[#7D8AA3] mt-1">
              Leave blank to use your generated initials avatar.
            </p>
          </div>

          {/* Read-only Email Explanation */}
          <div>
            <label
              htmlFor="profile-readonly-email"
              className="block text-xs font-bold uppercase tracking-wider text-[#7D8AA3] mb-1.5"
            >
              Registered Email (Verification Required to Change)
            </label>
            <input
              id="profile-readonly-email"
              type="email"
              value={user.email || ''}
              disabled
              readOnly
              className="w-full px-3.5 py-2.5 text-sm bg-[#F3F5F9] border border-[#E7EAF1] rounded-xl text-[#7D8AA3] cursor-not-allowed"
            />
            <p className="text-[11px] text-[#7D8AA3] mt-1">
              Email addresses require verified identity confirmation and cannot be overwritten directly.
            </p>
          </div>

          {isGoogle && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
              <strong>Google Account Note:</strong> Saving changes here updates your TaskFlow display profile only and does not alter your external Google Account settings.
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E7EAF1]">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#F3F5F9] hover:bg-[#E7EAF1] text-[#17233D] text-xs font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#E84535] hover:bg-[#D53829] disabled:opacity-60 text-white text-xs font-bold shadow-sm shadow-[#E84535]/20 transition inline-flex items-center gap-2"
            >
              {saving && (
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProfileModal;
