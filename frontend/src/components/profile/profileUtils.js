export const getDisplayName = (user) =>
  (user?.displayName || user?.name || (user?.email ? user.email.split('@')[0] : '') || 'User').trim();

export const getPhotoUrl = (user) => (user?.photoURL || user?.avatar || '').trim();

export const getUserInitials = (user) => {
  const name = getDisplayName(user);
  if (!name) return 'U';
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return name.charAt(0).toUpperCase();
};

export const getProviderMeta = (provider) => {
  if (provider === 'google') {
    return {
      key: 'google',
      label: 'Google Sign-In',
      badge: 'Google Account',
      summary: 'Managed externally via Google OAuth',
      supportsPasswordReset: false,
    };
  }
  if (provider === 'firebase-password') {
    return {
      key: 'firebase-password',
      label: 'Email & Password (Firebase)',
      badge: 'Verified Auth',
      summary: 'Protected by Firebase Authentication',
      supportsPasswordReset: true,
    };
  }
  return {
    key: 'local',
    label: 'Email & Password',
    badge: 'Standard Account',
    summary: 'Protected by TaskFlow session security',
    supportsPasswordReset: false,
  };
};

export const formatAccountTimestamp = (value) => {
  if (!value) return null;
  const parsed = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const computeProfileCompletion = (user) => {
  const fields = [
    { key: 'displayName', done: Boolean((user?.displayName || user?.name || '').trim()) },
    { key: 'email', done: Boolean((user?.email || '').trim()) },
    { key: 'photoURL', done: Boolean(getPhotoUrl(user)) },
    {
      key: 'verified',
      done: Boolean(user?.emailVerified || user?.provider === 'google'),
    },
  ];
  const completedCount = fields.filter((f) => f.done).length;
  const totalCount = fields.length;
  const percentage = Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percentage };
};
