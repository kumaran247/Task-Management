const mongoose = require('mongoose');
const Task = require('../models/Task');
const {
  findWorkspaceById,
  getWorkspaceData,
} = require('./workspaceStorage');

const loadBackendWorkspaceContext = async (workspaceId, user, includeTasks) => {
  try {
    const ws = await findWorkspaceById(workspaceId);
    if (!ws) return null;

    const uid = String(user.uid || user.userId || '').trim();
    const email = String(user.email || '').trim().toLowerCase();
    const members = Array.isArray(ws.members) ? ws.members : [];
    const memberRecord = members.find(
      (m) => (uid && m.uid === uid) || (email && (m.email || '').toLowerCase() === email)
    );
    const isOwner = ws.ownerId === uid;
    const isMember =
      ws.type === 'personal'
        ? isOwner
        : isOwner ||
          (Array.isArray(ws.memberIds) && ws.memberIds.includes(uid)) ||
          Boolean(memberRecord);

    if (!isMember || (memberRecord && memberRecord.status === 'deactivated')) {
      throw new WorkspaceAuthError(
        'WORKSPACE_FORBIDDEN',
        403,
        'You do not have permission to access this workspace.'
      );
    }

    const wsData = await getWorkspaceData(workspaceId);
    const rawTasks = includeTasks && Array.isArray(wsData.tasks) ? wsData.tasks : [];
    const safeTasks = rawTasks
      .filter((t) => t && t.deleted !== true && t.isDeleted !== true && t.archived !== true)
      .map(sanitizeTaskForAI);

    const rawProjects = Array.isArray(wsData.projects) ? wsData.projects : [];
    const defaultProjects = ['General', 'Website Redesign', 'Mobile App', 'API Platform'];
    const hidden = new Set(rawProjects.filter((p) => p.hidden).map((p) => p.name));
    const custom = rawProjects.filter((p) => !p.hidden && p.name).map((p) => p.name);

    return {
      workspace: {
        id: ws.id,
        name: ws.name || 'Shared Workspace',
        type: ws.type || 'shared',
        role: isOwner ? 'owner' : memberRecord?.role || 'member',
      },
      tasks: safeTasks,
      projectNames: Array.from(
        new Set([...defaultProjects.filter((n) => !hidden.has(n)), ...custom])
      ),
    };
  } catch (err) {
    if (err instanceof WorkspaceAuthError) throw err;
    return null;
  }
};

const FIRESTORE_BASE = 'https://firestore.googleapis.com/v1';

class WorkspaceAuthError extends Error {
  constructor(code, statusCode, message) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const getFirebaseProjectId = () =>
  (process.env.FIREBASE_PROJECT_ID || 'task-management-8455c').trim();

const isValidWorkspaceId = (id) =>
  typeof id === 'string' && /^[A-Za-z0-9_-]{3,128}$/.test(id.trim());

/**
 * Decode a Firestore REST API Value object into a plain JS value.
 */
const decodeFirestoreValue = (val) => {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    const values = val.arrayValue?.values;
    return Array.isArray(values) ? values.map(decodeFirestoreValue) : [];
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
};

const decodeFirestoreDoc = (doc) => {
  const fullName = doc?.name || '';
  const id = fullName.split('/').pop() || '';
  const fields = doc?.fields || {};
  const data = {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = decodeFirestoreValue(v);
  }
  return { id, ...data };
};

const firestoreFetch = async (path, firebaseIdToken) => {
  const projectId = getFirebaseProjectId();
  const url = `${FIRESTORE_BASE}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents${path}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
      Accept: 'application/json',
    },
  });

  if (response.status === 401) {
    throw new WorkspaceAuthError('UNAUTHENTICATED', 401, 'Firebase session expired or invalid.');
  }
  if (response.status === 403 || response.status === 404) {
    throw new WorkspaceAuthError(
      'WORKSPACE_FORBIDDEN',
      403,
      'You do not have permission to access this workspace.'
    );
  }
  if (!response.ok) {
    throw new WorkspaceAuthError(
      'WORKSPACE_FETCH_FAILED',
      502,
      `Failed to verify workspace access (${response.status}).`
    );
  }

  return response.json();
};

const sanitizeTaskForAI = (task) => ({
  _id: String(task._id || task.id || ''),
  title: String(task.title || '').trim(),
  description: String(task.description || '').trim().slice(0, 400),
  status: task.status || 'Pending',
  priority: task.priority || 'Medium',
  dueDate: task.dueDate ? String(task.dueDate).split('T')[0] : '',
  project: String(task.project || 'General'),
  tags: Array.isArray(task.tags) ? task.tags.slice(0, 8) : [],
  estimatedTime: String(task.estimatedTime || ''),
  createdAt: task.createdAt || null,
  updatedAt: task.updatedAt || null,
});

/**
 * Authorize the authenticated user against the requested workspace and load
 * ONLY the tasks/projects belonging to that user & workspace.
 */
const authorizeAndLoadWorkspaceContext = async (
  user,
  workspaceId,
  { includeTasks = true, fallbackTasks = null } = {}
) => {
  if (!user || !user.uid) {
    throw new WorkspaceAuthError('UNAUTHENTICATED', 401, 'Authentication required.');
  }

  const cleanWorkspaceId = typeof workspaceId === 'string' ? workspaceId.trim() : '';

  if (user.authType === 'firebase') {
    if (!isValidWorkspaceId(cleanWorkspaceId)) {
      throw new WorkspaceAuthError(
        'INVALID_WORKSPACE',
        400,
        'A valid workspaceId is required.'
      );
    }

    const expectedPersonalId = `personal_${user.uid}`;
    const isOwnPersonal =
      cleanWorkspaceId === expectedPersonalId ||
      cleanWorkspaceId.startsWith(`${expectedPersonalId}_`);
    if (cleanWorkspaceId.startsWith('personal_') && !isOwnPersonal) {
      throw new WorkspaceAuthError(
        'WORKSPACE_FORBIDDEN',
        403,
        'Personal workspaces are strictly private to their owner.'
      );
    }

    const backendSharedCtx = !isOwnPersonal
      ? await loadBackendWorkspaceContext(cleanWorkspaceId, user, includeTasks)
      : null;
    if (backendSharedCtx) {
      return backendSharedCtx;
    }

    let wsDoc = null;
    try {
      // Firestore Rules enforce membership on every read using the user's Bearer token
      wsDoc = decodeFirestoreDoc(
        await firestoreFetch(`/workspaces/${encodeURIComponent(cleanWorkspaceId)}`, user.firebaseIdToken)
      );
    } catch (err) {
      // If Firestore is unavailable/disabled for this personal workspace, check backend personal workspace/MongoDB Task collection first
      if (isOwnPersonal && err instanceof WorkspaceAuthError && err.code === 'WORKSPACE_FORBIDDEN') {
        const backendPersonalCtx = await loadBackendWorkspaceContext(cleanWorkspaceId, user, includeTasks);
        if (backendPersonalCtx) {
          return backendPersonalCtx;
        }

        let tasks = [];
        if (includeTasks) {
          if (mongoose.connection.readyState === 1) {
            const wsQuery = cleanWorkspaceId === expectedPersonalId
              ? {
                  userId: user.uid,
                  $or: [{ workspaceId: '' }, { workspaceId: { $exists: false } }, { workspaceId: expectedPersonalId }],
                }
              : { userId: user.uid, workspaceId: cleanWorkspaceId };
            const dbTasks = await Task.find(wsQuery).sort({ createdAt: -1 }).limit(300).lean();
            tasks = dbTasks.map(sanitizeTaskForAI);
          }
          if (tasks.length === 0 && Array.isArray(fallbackTasks)) {
            tasks = fallbackTasks
              .slice(0, 150)
              .filter((t) => t && t.deleted !== true && t.isDeleted !== true && t.archived !== true)
              .map(sanitizeTaskForAI);
          }
        }

        return {
          workspace: {
            id: cleanWorkspaceId,
            name: 'Personal Workspace',
            type: 'personal',
            role: 'owner',
          },
          tasks,
          projectNames: ['General', 'Website Redesign', 'Mobile App', 'API Platform'],
        };
      }
      throw err;
    }

    if (wsDoc.type === 'personal' && wsDoc.ownerId !== user.uid) {
      throw new WorkspaceAuthError(
        'WORKSPACE_FORBIDDEN',
        403,
        'Personal workspaces are strictly private to their owner.'
      );
    }

    let role = 'owner';
    if (!isOwnPersonal || wsDoc.type === 'shared') {
      const memberDoc = decodeFirestoreDoc(
        await firestoreFetch(
          `/workspaces/${encodeURIComponent(cleanWorkspaceId)}/members/${encodeURIComponent(user.uid)}`,
          user.firebaseIdToken
        )
      );
      const memberIds = Array.isArray(wsDoc.memberIds) ? wsDoc.memberIds : [];
      if (!memberIds.includes(user.uid) || !memberDoc.role) {
        throw new WorkspaceAuthError(
          'WORKSPACE_FORBIDDEN',
          403,
          'You are not an authorized member of this workspace.'
        );
      }
      role = memberDoc.role;
    }

    let tasks = [];
    let projectNames = ['General', 'Website Redesign', 'Mobile App', 'API Platform'];

    if (includeTasks) {
      let pageToken = '';
      const rawTasks = [];
      for (let page = 0; page < 3; page += 1) {
        const query = pageToken
          ? `?pageSize=150&pageToken=${encodeURIComponent(pageToken)}`
          : '?pageSize=150';
        const taskListResp = await firestoreFetch(
          `/workspaces/${encodeURIComponent(cleanWorkspaceId)}/tasks${query}`,
          user.firebaseIdToken
        );
        const docs = Array.isArray(taskListResp.documents) ? taskListResp.documents : [];
        docs.forEach((d) => rawTasks.push(decodeFirestoreDoc(d)));
        if (!taskListResp.nextPageToken) break;
        pageToken = taskListResp.nextPageToken;
      }

      tasks = rawTasks
        .filter((t) => t.deleted !== true && t.isDeleted !== true && t.archived !== true)
        .map((t) => sanitizeTaskForAI({ ...t, _id: t.id }));

      if (tasks.length === 0 && isOwnPersonal && Array.isArray(fallbackTasks) && fallbackTasks.length > 0) {
        tasks = fallbackTasks
          .slice(0, 150)
          .filter((t) => t && t.deleted !== true && t.isDeleted !== true && t.archived !== true)
          .map(sanitizeTaskForAI);
      }

      try {
        const projResp = await firestoreFetch(
          `/workspaces/${encodeURIComponent(cleanWorkspaceId)}/projects?pageSize=100`,
          user.firebaseIdToken
        );
        const projDocs = (Array.isArray(projResp.documents) ? projResp.documents : []).map(
          decodeFirestoreDoc
        );
        const hidden = new Set(projDocs.filter((p) => p.hidden).map((p) => p.name));
        const custom = projDocs.filter((p) => !p.hidden && p.name).map((p) => p.name);
        projectNames = Array.from(
          new Set([
            ...projectNames.filter((n) => !hidden.has(n)),
            ...custom,
          ])
        );
      } catch {
        // Non-fatal: fallback to default project list
      }
    }

    return {
      workspace: {
        id: cleanWorkspaceId,
        name: wsDoc.name || 'Workspace',
        type: wsDoc.type || 'personal',
        role,
      },
      tasks,
      projectNames,
    };
  }

  // Local / Express MongoDB user: check backend shared store first, then personal workspace
  const expectedPersonalId = `personal_${user.userId}`;
  const isOwnPersonal =
    !cleanWorkspaceId ||
    cleanWorkspaceId === expectedPersonalId ||
    cleanWorkspaceId.startsWith(`${expectedPersonalId}_`);

  if (!isOwnPersonal) {
    const backendSharedCtx = await loadBackendWorkspaceContext(cleanWorkspaceId, user, includeTasks);
    if (backendSharedCtx) {
      return backendSharedCtx;
    }
    throw new WorkspaceAuthError(
      'WORKSPACE_FORBIDDEN',
      403,
      'You do not have permission to access this workspace.'
    );
  }

  let tasks = [];
  if (includeTasks) {
    if (
      mongoose.connection.readyState === 1 &&
      (!cleanWorkspaceId || cleanWorkspaceId === expectedPersonalId)
    ) {
      const uidStr = String(user.userId);
      const userIdMatch = mongoose.Types.ObjectId.isValid(uidStr)
        ? { $in: [uidStr, new mongoose.Types.ObjectId(uidStr)] }
        : uidStr;
      const dbTasks = await Task.find({ userId: userIdMatch }).sort({ createdAt: -1 }).limit(300).lean();
      tasks = dbTasks.map(sanitizeTaskForAI);
    }
    if (tasks.length === 0 && Array.isArray(fallbackTasks)) {
      tasks = fallbackTasks
        .slice(0, 150)
        .filter((t) => t && t.deleted !== true && t.isDeleted !== true && t.archived !== true)
        .map(sanitizeTaskForAI);
    }
  }

  return {
    workspace: {
      id: expectedPersonalId,
      name: 'Personal Workspace',
      type: 'personal',
      role: 'owner',
    },
    tasks,
    projectNames: ['General', 'Website Redesign', 'Mobile App', 'API Platform'],
  };
};

module.exports = {
  WorkspaceAuthError,
  authorizeAndLoadWorkspaceContext,
  isValidWorkspaceId,
};
