/**
 * User-isolated localStorage task persistence helpers.
 * Tasks are strictly keyed by the authenticated user's unique identifier
 * (Firebase UID first, then backend/local user ID). Never falls back to a shared key.
 */

export const getUserIdentityKey = (user) => {
  if (!user || typeof user !== 'object') return null;
  const raw = user.uid || user.id || user._id || (user.email ? user.email.trim().toLowerCase() : null);
  return raw ? String(raw) : null;
};

export const getTasksStorageKey = (user) => {
  const userId = getUserIdentityKey(user);
  return userId ? `taskflow_tasks_${userId}` : null;
};

export const readUserTasks = (user) => {
  const key = getTasksStorageKey(user);
  if (!key) return [];
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const writeUserTasks = (user, tasks) => {
  const key = getTasksStorageKey(user);
  if (!key || !Array.isArray(tasks)) return false;
  try {
    localStorage.setItem(key, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
};
