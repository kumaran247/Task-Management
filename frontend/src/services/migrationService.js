import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../config/firebase';
import { getPersonalWorkspaceId } from './workspaceService';

const MIGRATION_MARKER_PREFIX = 'taskflow_personal_migrated_v1_';

export const getMigrationMarkerKey = (uid) =>
  uid ? `${MIGRATION_MARKER_PREFIX}${uid}` : null;

const sanitizeDocId = (rawId, index) => {
  const cleaned = String(rawId || `legacy-${index}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  return `migrated_${cleaned}`.slice(0, 120);
};

/**
 * Collect legacy localStorage keys belonging ONLY to this authenticated user.
 * Never reads another user's keys or shared keys.
 */
export const collectUserLegacyTasks = (user) => {
  if (!user?.uid) return { keys: [], tasks: [] };

  const candidateKeys = new Set([`taskflow_tasks_${user.uid}`]);
  if (user.email) {
    const cleanEmail = user.email.trim().toLowerCase();
    candidateKeys.add(`taskflow_tasks_${cleanEmail}`);
    candidateKeys.add(`taskflow_tasks_user-${cleanEmail.replace(/[^a-z0-9]/g, '_')}`);
  }

  const seenIds = new Set();
  const foundTasks = [];
  const nonEmptyKeys = [];

  for (const key of candidateKeys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) continue;

      nonEmptyKeys.push(key);
      for (const task of parsed) {
        if (!task || !task.title) continue;
        const dedupeId = String(task._id || `${task.title}:${task.createdAt || ''}`);
        if (seenIds.has(dedupeId)) continue;
        seenIds.add(dedupeId);
        foundTasks.push(task);
      }
    } catch {
      // Ignore malformed legacy entries safely
    }
  }

  return { keys: nonEmptyKeys, tasks: foundTasks };
};

/**
 * Safely and idempotently migrate a user's existing localStorage tasks into
 * their Firestore Personal Workspace (`personal_<uid>`).
 *
 * - Never migrates into shared workspaces.
 * - Uses deterministic document IDs (`migrated_<legacyId>`) so retries never duplicate tasks.
 * - Does not remove local keys until Firestore writes and read-back verification succeed.
 */
export const migrateLegacyTasksToPersonalWorkspace = async (user) => {
  if (!isFirebaseConfigured || !db || !auth?.currentUser || !user?.uid) {
    return { status: 'skipped', migratedCount: 0 };
  }

  const markerKey = getMigrationMarkerKey(user.uid);
  if (localStorage.getItem(markerKey) === 'completed') {
    return { status: 'already-completed', migratedCount: 0 };
  }

  const { keys, tasks } = collectUserLegacyTasks(user);
  if (tasks.length === 0) {
    localStorage.setItem(markerKey, 'completed');
    return { status: 'nothing-to-migrate', migratedCount: 0 };
  }

  const personalWorkspaceId = getPersonalWorkspaceId(user.uid);
  const tasksColRef = collection(db, 'workspaces', personalWorkspaceId, 'tasks');

  // Check already-existing Firestore tasks so we never overwrite newer edits or duplicate
  const existingSnap = await getDocs(tasksColRef);
  const existingIds = new Set(existingSnap.docs.map((d) => d.id));

  const targetDocs = [];
  tasks.forEach((legacyTask, index) => {
    const docId = sanitizeDocId(legacyTask._id, index);
    if (!existingIds.has(docId)) {
      targetDocs.push({ docId, legacyTask });
    }
  });

  if (targetDocs.length > 0) {
    for (let i = 0; i < targetDocs.length; i += 400) {
      const batch = writeBatch(db);
      targetDocs.slice(i, i + 400).forEach(({ docId, legacyTask }) => {
        const taskRef = doc(db, 'workspaces', personalWorkspaceId, 'tasks', docId);
        batch.set(taskRef, {
          title: String(legacyTask.title).trim(),
          description: legacyTask.description || '',
          priority: legacyTask.priority || 'Medium',
          status: legacyTask.status || 'Pending',
          dueDate: legacyTask.dueDate || '',
          project: legacyTask.project || 'General',
          tags: Array.isArray(legacyTask.tags) ? legacyTask.tags : [],
          estimatedTime: legacyTask.estimatedTime || '',
          comments: Array.isArray(legacyTask.comments) ? legacyTask.comments : [],
          activities: Array.isArray(legacyTask.activities) && legacyTask.activities.length > 0
            ? legacyTask.activities
            : [{ text: 'Migrated to Personal Workspace', createdAt: new Date().toISOString() }],
          workspaceId: personalWorkspaceId,
          createdBy: user.uid,
          createdByName: user.displayName || user.name || 'User',
          migratedFromLocal: true,
          createdAt: legacyTask.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  }

  // Verify all target doc IDs exist in Firestore before marking migration complete
  const verifySnap = await getDocs(tasksColRef);
  const verifiedIds = new Set(verifySnap.docs.map((d) => d.id));
  const allVerified = targetDocs.every(({ docId }) => verifiedIds.has(docId));

  if (!allVerified) {
    throw new Error('Personal task migration verification failed; local backup preserved.');
  }

  localStorage.setItem(markerKey, 'completed');
  // Keep a non-destructive backup marker and clear only the migrated active keys once verified
  keys.forEach((legacyKey) => {
    try {
      const raw = localStorage.getItem(legacyKey);
      if (raw) {
        localStorage.setItem(`${legacyKey}_migrated_backup`, raw);
        localStorage.removeItem(legacyKey);
      }
    } catch {
      // Ignore storage cleanup errors
    }
  });

  return { status: 'migrated', migratedCount: targetDocs.length };
};
