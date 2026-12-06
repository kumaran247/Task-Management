import ProfileAvatar from './ProfileAvatar';
import {
  formatAccountTimestamp,
  getDisplayName,
  getPhotoUrl,
  getProviderMeta,
} from './profileUtils';

const InfoRow = ({ label, value, subValue = null }) => (
  <div className="py-3.5 border-b border-[#E7EAF1] last:border-b-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
    <span className="text-xs font-semibold uppercase tracking-wider text-[#7D8AA3] shrink-0">
      {label}
    </span>
    <div className="sm:text-right min-w-0">
      <div className="text-sm font-semibold text-[#17233D] break-words">{value}</div>
      {subValue && <div className="text-xs text-[#7D8AA3] mt-0.5">{subValue}</div>}
    </div>
  </div>
);

const PersonalInformationCard = ({ user, onEditProfile }) => {
  const displayName = getDisplayName(user);
  const email = user?.email || 'Not provided';
  const photoUrl = getPhotoUrl(user);
  const providerMeta = getProviderMeta(user?.provider);
  const createdDate = formatAccountTimestamp(user?.createdAt);

  return (
    <section
      aria-label="Personal Information"
      className="bg-white rounded-2xl border border-[#E7EAF1] p-6 shadow-sm flex flex-col justify-between space-y-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17233D]">Personal Information</h2>
          <p className="text-xs text-[#7D8AA3] mt-0.5">
            Identity fields synced from your authenticated TaskFlow profile.
          </p>
        </div>

        <button
          type="button"
          onClick={onEditProfile}
          className="px-3 py-1.5 rounded-xl bg-[#F3F5F9] hover:bg-[#E7EAF1] text-[#17233D] text-xs font-semibold transition shrink-0"
        >
          Edit
        </button>
      </div>

      <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#F7F8FC] border border-[#E7EAF1]">
        <ProfileAvatar user={user} sizeClass="w-12 h-12 text-base" ringClass="ring-2 ring-white" />
        <div className="min-w-0">
          <span className="text-xs font-bold text-[#17233D] block truncate">
            Profile Photo
          </span>
          <span className="text-xs text-[#7D8AA3] block truncate">
            {photoUrl ? 'Custom / Provider avatar image active' : 'Using generated initials fallback'}
          </span>
        </div>
      </div>

      <div>
        <InfoRow label="Full Name" value={displayName} />
        <InfoRow
          label="Email Address"
          value={email}
          subValue={user?.emailVerified ? 'Verified email' : null}
        />
        <InfoRow label="Authentication Provider" value={providerMeta.label} />
        <InfoRow
          label="Account Created"
          value={createdDate || 'Unavailable for this session'}
        />
      </div>
    </section>
  );
};

export default PersonalInformationCard;
