import { useState, useEffect } from 'react';
import { getDisplayName, getPhotoUrl, getUserInitials } from './profileUtils';

const ProfileAvatar = ({ user, sizeClass = 'w-20 h-20 text-2xl', ringClass = 'ring-4 ring-white' }) => {
  const photoUrl = getPhotoUrl(user);
  const displayName = getDisplayName(user);
  const initials = getUserInitials(user);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [photoUrl]);

  return (
    <div
      className={`${sizeClass} ${ringClass} rounded-2xl bg-gradient-to-br from-[#E84535] to-[#FF8A3D] flex items-center justify-center text-white font-extrabold shadow-md overflow-hidden shrink-0 select-none`}
    >
      {photoUrl && !hasError ? (
        <img
          src={photoUrl}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
};

export default ProfileAvatar;
