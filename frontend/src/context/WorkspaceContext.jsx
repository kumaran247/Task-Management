import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { auth, isFirebaseConfigured } from '../config/firebase';
import { isApiConfigured, taskAPI, workspaceAPI } from '../services/api';
import { getUserIdentityKey, readUserTasks, writeUserTasks } from '../utils/taskStorage';
import {
  acceptInvitation,
  buildLocalPersonalWorkspace,
  cancelInvitation,
  clearPersonalWorkspaceContents,
  createPersonalWorkspace,
  createSharedWorkspace,
  createWorkspaceProject,
  createWorkspaceTask,
  declineInvitation,
  deleteSharedWorkspace,
  deleteWorkspaceProject,
  deleteWorkspaceTask,
  ensurePersonalWorkspace,
  getHiddenProjectDocId,
  getPersonalMetaStorageKey,
  getPersonalWorkspaceId,
  inviteMemberByEmail,
  leaveSharedWorkspace,
  MAX_SHARED_ADMINS,
  MAX_SHARED_MEMBERS,
  removeMember,
  setMemberActiveStatus,
  subscribeToUserInvitations,
  subscribeToUserWorkspaces,
  subscribeToWorkspaceInvitations,
  subscribeToWorkspaceMembers,
  subscribeToWorkspaceProjects,
  subscribeToWorkspaceTasks,
  transferWorkspaceOwnership,
  updateMemberRole,
  updateWorkspaceDetails,
  updateWorkspaceTask,
  addWorkspaceTaskComment,
} from '../services/workspaceService';
import { migrateLegacyTasksToPersonalWorkspace } from '../services/migrationService';

const WorkspaceContext = createContext();

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};

const getActiveWorkspaceStorageKey = (userKey) =>
  userKey ? `taskflow_active_workspace_${userKey}` : null;

const getDeactivatedWorkspacesStorageKey = (userKey) =>
  userKey ? `taskflow_deactivated_workspaces_${userKey}` : null;

const getDeletedPersonalStorageKey = (userKey) =>
  userKey ? `taskflow_deleted_personal_${userKey}` : null;

const getLocalWorkspacesStorageKey = (userKey) =>
  userKey ? `taskflow_local_workspaces_${userKey}` : null;

const getWorkspaceTasksStorageKey = (userKey, workspaceId) =>
  userKey && workspaceId ? `taskflow_tasks_${userKey}_${workspaceId}` : null;

const SHARED_WORKSPACES_REGISTRY_KEY = 'taskflow_shared_workspaces_registry';
const SHARED_INVITATIONS_REGISTRY_KEY = 'taskflow_shared_invitations_registry';

const getSharedWorkspaceTasksStorageKey = (workspaceId) =>
  workspaceId ? `taskflow_shared_tasks_${workspaceId}` : null;

const getSharedWorkspaceProjectsStorageKey = (workspaceId) =>
  workspaceId ? `taskflow_shared_projects_${workspaceId}` : null;

const readSharedWorkspacesRegistry = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHARED_WORKSPACES_REGISTRY_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeSharedWorkspacesRegistry = (list) => {
  try {
    localStorage.setItem(
      SHARED_WORKSPACES_REGISTRY_KEY,
      JSON.stringify(Array.isArray(list) ? list : [])
    );
  } catch {}
};

const readSharedInvitationsRegistry = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHARED_INVITATIONS_REGISTRY_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeSharedInvitationsRegistry = (list) => {
  try {
    localStorage.setItem(
      SHARED_INVITATIONS_REGISTRY_KEY,
      JSON.stringify(Array.isArray(list) ? list : [])
    );
  } catch {}
};

const isUserMemberOfSharedWorkspace = (ws, userKey, userEmail) => {
  if (!ws || ws.type !== 'shared') return false;
  if (userKey && ws.ownerId === userKey) return true;
  if (userKey && Array.isArray(ws.memberIds) && ws.memberIds.includes(userKey)) return true;
  const membersList = Array.isArray(ws.members)
    ? ws.members
    : Array.isArray(ws.localMembers)
      ? ws.localMembers
      : [];
  return membersList.some(
    (m) =>
      (userKey && m.uid === userKey) ||
      (userEmail && (m.email || '').toLowerCase() === userEmail.toLowerCase())
  );
};

const readLocalWorkspaces = (userKey) => {
  try {
    const key = getLocalWorkspacesStorageKey(userKey);
    if (!key) return [];
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLocalWorkspaces = (userKey, list) => {
  try {
    const key = getLocalWorkspacesStorageKey(userKey);
    if (!key) return;
    localStorage.setItem(key, JSON.stringify(Array.isArray(list) ? list : []));
  } catch {}
};

const readLocalWorkspaceTasks = (user, userKey, workspaceId, workspaceObj = null) => {
  if (!workspaceId) return [];
  if (workspaceObj?.type === 'shared') {
    try {
      const sharedKey = getSharedWorkspaceTasksStorageKey(workspaceId);
      if (sharedKey) {
        const parsed = JSON.parse(localStorage.getItem(sharedKey) || '[]');
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  }
  if (workspaceId === getPersonalWorkspaceId(userKey)) {
    return readUserTasks(user);
  }
  try {
    const key = getWorkspaceTasksStorageKey(userKey, workspaceId);
    if (!key) return [];
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeLocalWorkspaceTasks = (user, userKey, workspaceId, tasks, workspaceObj = null) => {
  if (!workspaceId) return;
  if (workspaceObj?.type === 'shared') {
    try {
      const sharedKey = getSharedWorkspaceTasksStorageKey(workspaceId);
      if (sharedKey) {
        localStorage.setItem(sharedKey, JSON.stringify(Array.isArray(tasks) ? tasks : []));
      }
    } catch {}
    return;
  }
  if (workspaceId === getPersonalWorkspaceId(userKey)) {
    writeUserTasks(user, tasks);
    return;
  }
  try {
    const key = getWorkspaceTasksStorageKey(userKey, workspaceId);
    if (!key) return;
    localStorage.setItem(key, JSON.stringify(Array.isArray(tasks) ? tasks : []));
  } catch {}
};

const mergeInvitationsList = (primaryList, secondaryList) => {
  const byId = new Map();
  for (const inv of [...(primaryList || []), ...(secondaryList || [])]) {
    if (inv?.id && !byId.has(inv.id)) {
      byId.set(inv.id, inv);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
};

const mergeWorkspacesList = (primaryList, localList, defaultPersonalId) => {
  const byId = new Map();
  for (const ws of primaryList || []) {
    if (ws?.id) byId.set(ws.id, ws);
  }
  for (const ws of localList || []) {
    if (ws?.id && !byId.has(ws.id)) {
      byId.set(ws.id, ws);
    }
  }
  const merged = Array.from(byId.values());
  merged.sort((a, b) => {
    if (a.type === 'personal' && b.type !== 'personal') return -1;
    if (a.type !== 'personal' && b.type === 'personal') return 1;
    if (a.id === defaultPersonalId && b.id !== defaultPersonalId) return -1;
    if (b.id === defaultPersonalId && a.id !== defaultPersonalId) return 1;
    return (a.name || '').localeCompare(b.name || '');
  });
  return merged;
};

const isFirestoreUnavailableError = (err) => {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    code.includes('unavailable') ||
    code.includes('failed-precondition') ||
    msg.includes('cloud firestore') ||
    msg.includes('timed out') ||
    msg.includes('offline') ||
    msg.includes('firebase')
  );
};

const readDeactivatedIds = (userKey) => {
  try {
    const key = getDeactivatedWorkspacesStorageKey(userKey);
    if (!key) return [];
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const isPersonalWorkspaceDeleted = (userKey) => {
  try {
    const key = getDeletedPersonalStorageKey(userKey);
    return Boolean(key && localStorage.getItem(key) === 'true');
  } catch {
    return false;
  }
};

const extractApiError = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

export const WorkspaceProvider = ({ children }) => {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const userKey = getUserIdentityKey(user);

  const isFirebaseSession = Boolean(
    isFirebaseConfigured &&
      user?.uid &&
      auth?.currentUser?.uid &&
      auth.currentUser.uid === user.uid
  );

  const isDemoSession = (() => {
    if (isFirebaseSession) return false;
    try {
      const tok = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
      return Boolean(tok && tok.startsWith('taskflow-demo-jwt-'));
    } catch {
      return false;
    }
  })();

  const isServerAccount = Boolean(isAuthenticated && userKey && !isDemoSession);

  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState(null);
  const [deactivatedWorkspaceIds, setDeactivatedWorkspaceIds] = useState([]);
  const [personalDeleted, setPersonalDeleted] = useState(false);
  const [members, setMembers] = useState([]);
  const [rawProjects, setRawProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [workspaceInvitations, setWorkspaceInvitations] = useState([]);

  const [workspacesLoading, setWorkspacesLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState('');
  const [migrationStatus, setMigrationStatus] = useState(null);
  const [firestoreFallback, setFirestoreFallback] = useState(false);

  const activeUserKeyRef = useRef(userKey);
  activeUserKeyRef.current = userKey;

  const activeWorkspaceIdRef = useRef(activeWorkspaceId);
  activeWorkspaceIdRef.current = activeWorkspaceId;

  const hasManualWorkspaceSwitchRef = useRef(false);

  const firestoreWorkspacesRef = useRef([]);
  const backendWorkspacesRef = useRef([]);
  const firestorePendingInvitesRef = useRef([]);
  const backendPendingInvitesRef = useRef([]);
  const invitationsByWorkspaceRef = useRef({});
  const firestoreUnavailableRef = useRef(false);

  const userEmailLower = (user?.email || '').trim().toLowerCase();

  const recomputeWorkspacesAndInvitations = useCallback(() => {
    const uid = activeUserKeyRef.current;
    if (!uid) return;
    const personalId = getPersonalWorkspaceId(uid);
    const savedWorkspaceKey = getActiveWorkspaceStorageKey(uid);
    const isDeletedDefault = isPersonalWorkspaceDeleted(uid);
    const optimisticPersonal = isDeletedDefault ? null : buildLocalPersonalWorkspace(user);

    const personalExtras = readLocalWorkspaces(uid).filter(
      (w) => w?.type === 'personal'
    );
    const sharedRegistry = readSharedWorkspacesRegistry()
      .filter((w) => isUserMemberOfSharedWorkspace(w, uid, userEmailLower))
      .map((w) => ({ ...w, localOnly: true }));

    const firestoreList = (firestoreWorkspacesRef.current || []).filter(
      (w) => !(isDeletedDefault && w.id === personalId)
    );
    const backendList = (backendWorkspacesRef.current || [])
      .filter((w) => !(isDeletedDefault && w.id === personalId))
      .map((w) => ({ ...w, backendOnly: true }));

    const combinedPrimary = [
      ...firestoreList,
      ...backendList,
      ...(optimisticPersonal ? [optimisticPersonal] : []),
    ];
    const nextList = mergeWorkspacesList(
      combinedPrimary,
      [...personalExtras, ...sharedRegistry],
      personalId
    );
    setWorkspaces(nextList);
    setWorkspacesLoading(false);

    setActiveWorkspaceId((currentId) => {
      if (currentId && nextList.some((w) => w.id === currentId)) {
        return currentId;
      }
      const prefDefaultId = (() => {
        try {
          return localStorage.getItem(`taskflow_default_workspace_${uid}`) || '';
        } catch {
          return '';
        }
      })();
      const validPrefDefault =
        !hasManualWorkspaceSwitchRef.current &&
        prefDefaultId &&
        nextList.some((w) => w.id === prefDefaultId) &&
        !readDeactivatedIds(uid).includes(prefDefaultId)
          ? prefDefaultId
          : null;
      const savedId = savedWorkspaceKey ? localStorage.getItem(savedWorkspaceKey) : null;
      const fallbackId =
        validPrefDefault ||
        (savedId && nextList.some((w) => w.id === savedId) ? savedId : null) ||
        nextList.find((w) => w.type === 'personal')?.id ||
        nextList[0]?.id ||
        null;
      if (savedWorkspaceKey && fallbackId) {
        localStorage.setItem(savedWorkspaceKey, fallbackId);
      }
      return fallbackId;
    });

    const localPendingInvites = userEmailLower
      ? readSharedInvitationsRegistry()
          .filter(
            (inv) =>
              inv.status === 'pending' &&
              (inv.invitedEmail || '').toLowerCase() === userEmailLower
          )
          .map((inv) => ({ ...inv, localOnly: true }))
      : [];

    const nextPending = mergeInvitationsList(
      [
        ...(firestorePendingInvitesRef.current || []),
        ...(backendPendingInvitesRef.current || []).map((inv) => ({ ...inv, backendOnly: true })),
      ],
      localPendingInvites
    );
    setPendingInvitations(nextPending);
  }, [user, userEmailLower]);

  const syncBackendWorkspaces = useCallback(async () => {
    const uid = activeUserKeyRef.current;
    if (!uid || isDemoSession) return;
    if (!isApiConfigured()) {
      if (!isFirebaseSession || firestoreUnavailableRef.current) {
        setWorkspaceError(
          'Production backend API URL (VITE_API_URL) is not configured. Shared workspaces and server tasks cannot sync.'
        );
      }
      return;
    }
    try {
      const res = await workspaceAPI.list();
      if (activeUserKeyRef.current !== uid) return;
      const data = res?.data || {};
      backendWorkspacesRef.current = Array.isArray(data.workspaces) ? data.workspaces : [];
      backendPendingInvitesRef.current = Array.isArray(data.pendingInvitations)
        ? data.pendingInvitations
        : [];
      invitationsByWorkspaceRef.current =
        data.invitationsByWorkspace && typeof data.invitationsByWorkspace === 'object'
          ? data.invitationsByWorkspace
          : {};
      recomputeWorkspacesAndInvitations();

      const currentWsId = activeWorkspaceIdRef.current;
      if (currentWsId && invitationsByWorkspaceRef.current[currentWsId]) {
        setWorkspaceInvitations(invitationsByWorkspaceRef.current[currentWsId]);
      }
    } catch (err) {
      if (
        activeUserKeyRef.current === uid &&
        (!isFirebaseSession || firestoreUnavailableRef.current)
      ) {
        setWorkspaceError(
          extractApiError(
            err,
            'Unable to reach the TaskFlow backend server to sync workspaces.'
          )
        );
      }
    }
  }, [recomputeWorkspacesAndInvitations, isDemoSession, isFirebaseSession]);

  // 1. Reset all workspace state immediately on logout or account switch, then initialize
  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated || !userKey) {
      hasManualWorkspaceSwitchRef.current = false;
      firestoreWorkspacesRef.current = [];
      backendWorkspacesRef.current = [];
      firestorePendingInvitesRef.current = [];
      backendPendingInvitesRef.current = [];
      invitationsByWorkspaceRef.current = {};
      firestoreUnavailableRef.current = false;
      setFirestoreFallback(false);
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      setDeactivatedWorkspaceIds([]);
      setPersonalDeleted(false);
      setMembers([]);
      setRawProjects([]);
      setTasks([]);
      setPendingInvitations([]);
      setWorkspaceInvitations([]);
      setWorkspaceError('');
      setMigrationStatus(null);
      setWorkspacesLoading(false);
      setTasksLoading(false);
      return;
    }

    let isMounted = true;
    let unsubscribeWorkspaces = () => {};
    let unsubscribeInvitations = () => {};

    // Clear previous user state immediately
    firestoreWorkspacesRef.current = [];
    backendWorkspacesRef.current = [];
    firestorePendingInvitesRef.current = [];
    backendPendingInvitesRef.current = [];
    invitationsByWorkspaceRef.current = {};
    firestoreUnavailableRef.current = false;
    setFirestoreFallback(false);
    setWorkspaces([]);
    setMembers([]);
    setRawProjects([]);
    setTasks([]);
    setPendingInvitations([]);
    setWorkspaceInvitations([]);
    setWorkspaceError('');
    setWorkspacesLoading(true);
    setTasksLoading(true);

    const savedDeactivated = readDeactivatedIds(userKey);
    const isDeletedPersonal = isPersonalWorkspaceDeleted(userKey);
    setDeactivatedWorkspaceIds(savedDeactivated);
    setPersonalDeleted(isDeletedPersonal);

    // Seed Personal, Shared Registry & cached workspaces synchronously (<5ms)
    recomputeWorkspacesAndInvitations();

    const withTimeout = (promise, ms = 6000) =>
      Promise.race([
        promise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Workspace sync timed out')), ms)
        ),
      ]);

    const initWorkspaces = async () => {
      syncBackendWorkspaces();

      if (isFirebaseSession) {
        // Attach real-time listeners immediately (non-blocking)
        unsubscribeWorkspaces = subscribeToUserWorkspaces(
          user.uid,
          (wsList) => {
            if (!isMounted || activeUserKeyRef.current !== userKey) return;
            firestoreWorkspacesRef.current = wsList;
            recomputeWorkspacesAndInvitations();
          },
          (err) => {
            if (!isMounted) return;
            firestoreUnavailableRef.current = true;
            setFirestoreFallback(true);
            console.warn('Workspaces listener fallback:', err);
            firestoreWorkspacesRef.current = [];
            recomputeWorkspacesAndInvitations();
            syncBackendWorkspaces();
          }
        );

        if (user.email) {
          unsubscribeInvitations = subscribeToUserInvitations(
            user.email,
            (invites) => {
              if (!isMounted || activeUserKeyRef.current !== userKey) return;
              firestorePendingInvitesRef.current = invites;
              recomputeWorkspacesAndInvitations();
            },
            (err) => {
              firestoreUnavailableRef.current = true;
              setFirestoreFallback(true);
              console.warn('Invitations listener warning:', err);
            }
          );
        }

        // Ensure Personal Workspace & run legacy migration in background with timeout guard
        if (!isDeletedPersonal) {
          try {
            await withTimeout(ensurePersonalWorkspace(user), 4000);
            if (!isMounted || activeUserKeyRef.current !== userKey) return;

            try {
              const migResult = await withTimeout(
                migrateLegacyTasksToPersonalWorkspace(user),
                4000
              );
              if (isMounted && activeUserKeyRef.current === userKey) {
                setMigrationStatus(migResult);
              }
            } catch (migErr) {
              console.warn('Personal task migration deferred:', migErr);
            }
          } catch (err) {
            if (!isMounted) return;
            firestoreUnavailableRef.current = true;
            setFirestoreFallback(true);
            console.warn('Firestore personal workspace init deferred (switching to backend persistence):', err);
          }
        }
      }
    };

    initWorkspaces();

    // Poll backend & listen to cross-tab storage/focus updates for live invitation delivery
    const pollId = setInterval(() => {
      if (isMounted && activeUserKeyRef.current === userKey) {
        syncBackendWorkspaces();
      }
    }, 4000);

    const handleFocus = () => {
      if (isMounted && activeUserKeyRef.current === userKey) {
        syncBackendWorkspaces();
        recomputeWorkspacesAndInvitations();
      }
    };
    const handleStorage = (event) => {
      if (
        !event.key ||
        event.key === SHARED_WORKSPACES_REGISTRY_KEY ||
        event.key === SHARED_INVITATIONS_REGISTRY_KEY
      ) {
        if (isMounted && activeUserKeyRef.current === userKey) {
          recomputeWorkspacesAndInvitations();
        }
      }
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('storage', handleStorage);

    return () => {
      isMounted = false;
      clearInterval(pollId);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('storage', handleStorage);
      unsubscribeWorkspaces();
      unsubscribeInvitations();
    };
  }, [
    authLoading,
    isAuthenticated,
    userKey,
    isFirebaseSession,
    recomputeWorkspacesAndInvitations,
    syncBackendWorkspaces,
  ]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId]
  );

  // 2. Subscribe to tasks, members, projects, and invitations for the active workspace ONLY
  useEffect(() => {
    if (!isAuthenticated || !userKey || !activeWorkspaceId) {
      setTasks([]);
      setMembers([]);
      setRawProjects([]);
      setWorkspaceInvitations([]);
      setTasksLoading(false);
      return;
    }

    // Clear previous workspace data immediately on workspace switch
    setTasks([]);
    setMembers([]);
    setRawProjects([]);
    setWorkspaceInvitations([]);
    setTasksLoading(true);

    const targetWorkspaceId = activeWorkspaceId;
    const targetUserKey = userKey;

    const useFirestoreForWorkspace = Boolean(
      isFirebaseSession &&
        !firestoreFallback &&
        !firestoreUnavailableRef.current &&
        !activeWorkspace?.localOnly &&
        !activeWorkspace?.backendOnly
    );

    if (useFirestoreForWorkspace) {
      let receivedSnapshot = false;
      const isPersonal = activeWorkspace?.type === 'personal';

      // Show cached local personal tasks right away while Firestore syncs
      if (isPersonal) {
        setTasks(readUserTasks(user));
        setTasksLoading(false);
      }

      const loadingFallbackTimer = setTimeout(() => {
        if (!receivedSnapshot && activeWorkspaceIdRef.current === targetWorkspaceId) {
          setTasksLoading(false);
        }
      }, 2500);

      const unsubTasks = subscribeToWorkspaceTasks(
        targetWorkspaceId,
        (nextTasks) => {
          receivedSnapshot = true;
          clearTimeout(loadingFallbackTimer);
          if (
            activeUserKeyRef.current !== targetUserKey ||
            activeWorkspaceIdRef.current !== targetWorkspaceId
          ) {
            return;
          }
          setTasks(nextTasks);
          setWorkspaceError('');
          setTasksLoading(false);
        },
        (err) => {
          receivedSnapshot = true;
          clearTimeout(loadingFallbackTimer);
          if (activeWorkspaceIdRef.current !== targetWorkspaceId) return;
          if (isFirestoreUnavailableError(err)) {
            firestoreUnavailableRef.current = true;
            setFirestoreFallback(true);
            return;
          }
          console.error('Workspace tasks sync error:', err);
          setWorkspaceError(err?.message || 'Unable to sync workspace tasks.');
          setTasksLoading(false);
        }
      );

      const unsubMembers = subscribeToWorkspaceMembers(
        targetWorkspaceId,
        (nextMembers) => {
          if (activeWorkspaceIdRef.current !== targetWorkspaceId) return;
          setMembers(nextMembers);
        }
      );

      const unsubProjects = subscribeToWorkspaceProjects(
        targetWorkspaceId,
        (nextProjects) => {
          if (activeWorkspaceIdRef.current !== targetWorkspaceId) return;
          setRawProjects(nextProjects);
        }
      );

      let unsubWsInvites = () => {};
      if (activeWorkspace?.type === 'shared') {
        unsubWsInvites = subscribeToWorkspaceInvitations(
          targetWorkspaceId,
          (invites) => {
            if (activeWorkspaceIdRef.current !== targetWorkspaceId) return;
            setWorkspaceInvitations(invites);
          }
        );
      }

      return () => {
        clearTimeout(loadingFallbackTimer);
        unsubTasks();
        unsubMembers();
        unsubProjects();
        unsubWsInvites();
      };
    }

    // Backend-synced OR Local shared/personal workspace mode
    let cancelled = false;
    let pollDataId = null;

    if (activeWorkspace?.type === 'shared') {
      const wsMembers = Array.isArray(activeWorkspace.members)
        ? activeWorkspace.members
        : Array.isArray(activeWorkspace.localMembers)
          ? activeWorkspace.localMembers
          : [];
      setMembers(wsMembers);

      if (activeWorkspace?.backendOnly) {
        setWorkspaceInvitations(invitationsByWorkspaceRef.current[targetWorkspaceId] || []);
      } else {
        setWorkspaceInvitations(
          readSharedInvitationsRegistry()
            .filter((inv) => inv.workspaceId === targetWorkspaceId)
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        );
      }
    } else {
      setMembers([
        {
          uid: targetUserKey,
          email: user?.email || '',
          displayName: user?.displayName || user?.name || 'User',
          photoURL: user?.photoURL || '',
          role: 'owner',
          status: 'active',
        },
      ]);
      setWorkspaceInvitations([]);
    }

    if (activeWorkspace?.backendOnly) {
      const loadBackendWorkspaceData = async () => {
        if (!isApiConfigured()) {
          if (!cancelled) {
            setWorkspaceError(
              'Production backend API URL (VITE_API_URL) is not configured. Unable to load workspace tasks.'
            );
            setTasksLoading(false);
          }
          return;
        }
        try {
          const res = await workspaceAPI.getData(targetWorkspaceId);
          if (
            cancelled ||
            activeUserKeyRef.current !== targetUserKey ||
            activeWorkspaceIdRef.current !== targetWorkspaceId
          ) {
            return;
          }
          setTasks(Array.isArray(res?.data?.tasks) ? res.data.tasks : []);
          setRawProjects(Array.isArray(res?.data?.projects) ? res.data.projects : []);
          setWorkspaceError('');
          setTasksLoading(false);
        } catch (err) {
          if (!cancelled && activeWorkspaceIdRef.current === targetWorkspaceId) {
            setWorkspaceError(
              extractApiError(
                err,
                'Unable to load workspace tasks from the server. Check backend and database connectivity.'
              )
            );
            setTasksLoading(false);
          }
        }
      };
      loadBackendWorkspaceData();
      pollDataId = setInterval(loadBackendWorkspaceData, 4000);
      return () => {
        cancelled = true;
        if (pollDataId) clearInterval(pollDataId);
      };
    }

    try {
      const projectsKey =
        activeWorkspace?.type === 'shared'
          ? getSharedWorkspaceProjectsStorageKey(targetWorkspaceId)
          : `taskflow_projects_${targetUserKey}_${targetWorkspaceId}`;
      const savedProjects = projectsKey ? localStorage.getItem(projectsKey) : null;
      if (savedProjects) {
        const parsedProjects = JSON.parse(savedProjects);
        if (Array.isArray(parsedProjects)) setRawProjects(parsedProjects);
      }
    } catch {}

    const cachedTasks = readLocalWorkspaceTasks(user, targetUserKey, targetWorkspaceId, activeWorkspace);
    const isDefaultPersonal = targetWorkspaceId === getPersonalWorkspaceId(targetUserKey);

    if (isDemoSession) {
      setTasks(cachedTasks);
      setTasksLoading(false);
      return () => {
        cancelled = true;
      };
    }

    if (cachedTasks.length > 0) {
      setTasks(cachedTasks);
    }

    const loadPersonalBackendTasks = async () => {
      if (!isDefaultPersonal) {
        setTasksLoading(false);
        return;
      }
      if (!isApiConfigured()) {
        setWorkspaceError(
          'Production backend API URL (VITE_API_URL) is not configured. Tasks cannot sync with the server.'
        );
        setTasksLoading(false);
        return;
      }
      try {
        const res = await taskAPI.getAll({ workspaceId: targetWorkspaceId });
        if (
          cancelled ||
          activeUserKeyRef.current !== targetUserKey ||
          activeWorkspaceIdRef.current !== targetWorkspaceId
        ) {
          return;
        }
        if (Array.isArray(res?.data)) {
          setTasks(res.data);
          setWorkspaceError('');
          writeLocalWorkspaceTasks(user, targetUserKey, targetWorkspaceId, res.data, activeWorkspace);
        }
        setTasksLoading(false);
      } catch (err) {
        if (!cancelled && activeWorkspaceIdRef.current === targetWorkspaceId) {
          setWorkspaceError(
            extractApiError(
              err,
              'Unable to load tasks from the server. Check backend connectivity and database status.'
            )
          );
          setTasksLoading(false);
        }
      }
    };

    loadPersonalBackendTasks();
    return () => {
      cancelled = true;
      if (pollDataId) clearInterval(pollDataId);
    };
  }, [
    isAuthenticated,
    userKey,
    activeWorkspaceId,
    isFirebaseSession,
    isDemoSession,
    firestoreFallback,
    activeWorkspace?.localOnly,
    activeWorkspace?.backendOnly,
    activeWorkspace?.type,
    activeWorkspace?.members,
    activeWorkspace?.localMembers,
  ]);

  const currentMemberRecord = useMemo(() => {
    if (!activeWorkspace || !userKey) return null;
    const myEmail = (user?.email || '').trim().toLowerCase();
    return (
      members.find(
        (m) => m.uid === userKey || (myEmail && (m.email || '').toLowerCase() === myEmail)
      ) || null
    );
  }, [activeWorkspace, members, userKey, user?.email]);

  const isCurrentMemberDeactivated = Boolean(
    activeWorkspace?.type === 'shared' && currentMemberRecord?.status === 'deactivated'
  );

  const isWorkspaceDeactivated = useCallback(
    (workspaceId) => Boolean(workspaceId && deactivatedWorkspaceIds.includes(workspaceId)),
    [deactivatedWorkspaceIds]
  );

  const isActiveWorkspaceDeactivated = Boolean(
    (activeWorkspaceId && deactivatedWorkspaceIds.includes(activeWorkspaceId)) ||
      isCurrentMemberDeactivated
  );

  const switchWorkspace = useCallback(
    (workspaceId) => {
      if (!workspaceId || workspaceId === activeWorkspaceId) return false;
      if (!workspaces.some((w) => w.id === workspaceId)) return false;
      if (deactivatedWorkspaceIds.includes(workspaceId)) {
        setWorkspaceError('This workspace is deactivated. Activate it in Workspaces before using it.');
        return false;
      }

      hasManualWorkspaceSwitchRef.current = true;
      setWorkspaceError('');
      setActiveWorkspaceId(workspaceId);
      const key = getActiveWorkspaceStorageKey(userKey);
      if (key) {
        localStorage.setItem(key, workspaceId);
      }
      return true;
    },
    [activeWorkspaceId, workspaces, deactivatedWorkspaceIds, userKey]
  );

  const setWorkspaceActivation = useCallback(
    (workspaceId, shouldActivate) => {
      if (!workspaceId || !userKey) return;
      setWorkspaceError('');

      setDeactivatedWorkspaceIds((prev) => {
        const next = shouldActivate
          ? prev.filter((id) => id !== workspaceId)
          : Array.from(new Set([...prev, workspaceId]));
        try {
          const storageKey = getDeactivatedWorkspacesStorageKey(userKey);
          if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {}

        if (shouldActivate) {
          setActiveWorkspaceId(workspaceId);
          const activeKey = getActiveWorkspaceStorageKey(userKey);
          if (activeKey) localStorage.setItem(activeKey, workspaceId);
        } else if (workspaceId === activeWorkspaceIdRef.current) {
          const fallbackActive = workspaces.find(
            (w) => w.id !== workspaceId && !next.includes(w.id)
          );
          if (fallbackActive) {
            setActiveWorkspaceId(fallbackActive.id);
            const activeKey = getActiveWorkspaceStorageKey(userKey);
            if (activeKey) localStorage.setItem(activeKey, fallbackActive.id);
          }
        }
        return next;
      });
    },
    [userKey, workspaces]
  );

  const activeRole = useMemo(() => {
    if (!activeWorkspace || !userKey) return 'member';
    if (activeWorkspace.type === 'personal' || activeWorkspace.ownerId === userKey) {
      return 'owner';
    }
    if (currentMemberRecord?.role) {
      return currentMemberRecord.role === 'owner' ? 'owner' : 'member';
    }
    return 'member';
  }, [activeWorkspace, currentMemberRecord, userKey]);

  const isWorkspaceAdmin = Boolean(
    activeWorkspace && (activeWorkspace.type === 'personal' || activeRole === 'owner')
  );
  const canManageWorkspace = isWorkspaceAdmin;
  const canManageMembers = isWorkspaceAdmin;
  const canManageProjects = isWorkspaceAdmin;
  const canDeleteTasks = isWorkspaceAdmin;
  const canEditOrCreateTasks = Boolean(activeWorkspace && !isCurrentMemberDeactivated);

  // Workspace CRUD & Collaboration actions
  const createWorkspace = async ({ name, description = '', type = 'shared', invitees = [] }) => {
    const cleanName = (name || '').trim();
    const cleanDesc = (description || '').trim();
    if (!cleanName) throw new Error('Workspace name is required.');

    const personalId = getPersonalWorkspaceId(userKey);
    const activeKey = getActiveWorkspaceStorageKey(userKey);

    if (type === 'personal') {
      const nowIso = new Date().toISOString();
      let createdWs = null;

      if (isFirebaseSession && !firestoreFallback && !firestoreUnavailableRef.current) {
        try {
          createdWs = await createPersonalWorkspace({ name: cleanName, description: cleanDesc }, user);
        } catch (err) {
          if (!isFirestoreUnavailableError(err)) throw err;
          firestoreUnavailableRef.current = true;
          setFirestoreFallback(true);
        }
      }

      if (!createdWs && isServerAccount) {
        if (!isApiConfigured()) {
          throw new Error(
            'Production backend API URL (VITE_API_URL) is not configured. Unable to create workspace.'
          );
        }
        const res = await workspaceAPI.create({
          name: cleanName,
          description: cleanDesc || 'Private personal workspace.',
          type: 'personal',
        });
        if (res?.data?.workspace?.id) {
          await syncBackendWorkspaces();
          if (activeKey) localStorage.setItem(activeKey, res.data.workspace.id);
          setActiveWorkspaceId(res.data.workspace.id);
          return { id: res.data.workspace.id, inviteWarnings: [] };
        }
      }

      if (!createdWs) {
        createdWs = {
          id: `personal_${userKey}_${Date.now()}`,
          name: cleanName,
          description: cleanDesc || 'Private personal workspace.',
          type: 'personal',
          ownerId: userKey,
          memberIds: [userKey],
          createdBy: userKey,
          createdAt: nowIso,
          updatedAt: nowIso,
          localOnly: true,
        };
      }

      if (createdWs.localOnly) {
        const nextLocal = [...readLocalWorkspaces(userKey), createdWs];
        writeLocalWorkspaces(userKey, nextLocal);
      }

      recomputeWorkspacesAndInvitations();
      if (activeKey) localStorage.setItem(activeKey, createdWs.id);
      setActiveWorkspaceId(createdWs.id);
      return { id: createdWs.id, inviteWarnings: [] };
    }

    // Shared Workspace validation: max 1 Admin, max 10 Members
    const cleanedInvitees = Array.isArray(invitees)
      ? invitees
          .map((inv) => ({
            email: (inv?.email || '').trim().toLowerCase(),
            role: inv?.role === 'admin' ? 'admin' : 'member',
          }))
          .filter((inv) => inv.email && inv.email.includes('@'))
      : [];

    const adminInvitees = cleanedInvitees.filter((inv) => inv.role === 'admin');
    if (adminInvitees.length > MAX_SHARED_ADMINS) {
      throw new Error(`Maximum ${MAX_SHARED_ADMINS} Admin is allowed per shared workspace.`);
    }
    const creatorRemainsAdmin = adminInvitees.length === 0;
    const totalNonAdminMembers =
      cleanedInvitees.filter((inv) => inv.role !== 'admin').length + (creatorRemainsAdmin ? 0 : 1);
    if (totalNonAdminMembers > MAX_SHARED_MEMBERS) {
      throw new Error(`Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`);
    }

    if (isFirebaseSession && !firestoreFallback && !firestoreUnavailableRef.current) {
      try {
        const newId = await createSharedWorkspace({ name: cleanName, description: cleanDesc }, user);
        if (activeKey) localStorage.setItem(activeKey, newId);
        setActiveWorkspaceId(newId);

        const inviteWarnings = [];
        if (cleanedInvitees.length > 0) {
          const targetWs = { id: newId, name: cleanName, type: 'shared' };
          const creatorEmail = (user?.email || '').trim().toLowerCase();
          for (const inv of cleanedInvitees) {
            if (creatorEmail && inv.email === creatorEmail) continue;
            try {
              await inviteMemberByEmail(
                { workspace: targetWs, invitedEmail: inv.email, role: inv.role },
                user,
                [],
                []
              );
            } catch (invErr) {
              inviteWarnings.push(`${inv.email}: ${invErr?.message || 'Failed to invite'}`);
            }
          }
        }
        return { id: newId, inviteWarnings };
      } catch (err) {
        if (!isFirestoreUnavailableError(err)) throw err;
        firestoreUnavailableRef.current = true;
        setFirestoreFallback(true);
      }
    }

    const creatorEmail = (user?.email || '').trim().toLowerCase();
    const creatorName = user?.displayName || user?.name || (creatorEmail ? creatorEmail.split('@')[0] : 'Workspace Admin');

    // Sync via Express Backend API so invited accounts across browser profiles/devices receive invitations
    if (isServerAccount) {
      if (!isApiConfigured()) {
        throw new Error(
          'Production backend API URL (VITE_API_URL) is not configured. Shared workspaces require backend connectivity.'
        );
      }
      const res = await workspaceAPI.create({
        name: cleanName,
        description: cleanDesc,
        type: 'shared',
        invitees: cleanedInvitees,
        creatorName,
        creatorPhotoURL: user?.photoURL || '',
      });
      if (res?.data?.workspace?.id) {
        await syncBackendWorkspaces();
        if (activeKey) localStorage.setItem(activeKey, res.data.workspace.id);
        setActiveWorkspaceId(res.data.workspace.id);
        return { id: res.data.workspace.id, inviteWarnings: [] };
      }
      throw new Error('Failed to create shared workspace on the server.');
    }

    // Shared browser registry fallback: creator starts as Admin; added emails receive Pending Invitations (NOT instant members)
    const nowIso = new Date().toISOString();
    const localMembers = [
      {
        uid: userKey,
        email: creatorEmail,
        displayName: creatorName,
        photoURL: user?.photoURL || '',
        role: 'owner',
        status: 'active',
        joinedAt: nowIso,
      },
    ];

    const sharedWsId = `shared_local_${Date.now()}`;
    const localSharedWs = {
      id: sharedWsId,
      name: cleanName,
      description: cleanDesc,
      type: 'shared',
      ownerId: userKey,
      memberIds: [userKey],
      members: localMembers,
      localMembers,
      createdBy: userKey,
      createdAt: nowIso,
      updatedAt: nowIso,
      localOnly: true,
    };

    const existingShared = readSharedWorkspacesRegistry();
    writeSharedWorkspacesRegistry([...existingShared, localSharedWs]);

    const seenEmails = new Set(creatorEmail ? [creatorEmail] : []);
    const newInvitations = [];
    for (let i = 0; i < cleanedInvitees.length; i += 1) {
      const inv = cleanedInvitees[i];
      if (seenEmails.has(inv.email)) continue;
      seenEmails.add(inv.email);
      newInvitations.push({
        id: `inv_local_${Date.now()}_${i}`,
        workspaceId: sharedWsId,
        workspaceName: cleanName,
        workspaceType: 'shared',
        invitedEmail: inv.email,
        invitedByUid: userKey,
        invitedByName: creatorName,
        invitedByEmail: creatorEmail,
        role: inv.role,
        status: 'pending',
        acceptedByUid: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        localOnly: true,
      });
    }
    if (newInvitations.length > 0) {
      writeSharedInvitationsRegistry([...readSharedInvitationsRegistry(), ...newInvitations]);
      setWorkspaceInvitations(newInvitations);
    }

    recomputeWorkspacesAndInvitations();
    if (activeKey) localStorage.setItem(activeKey, sharedWsId);
    setActiveWorkspaceId(sharedWsId);

    return { id: sharedWsId, inviteWarnings: [] };
  };

  const updateWorkspace = async ({ name, description, workspaceId = null }) => {
    const target = workspaceId
      ? workspaces.find((w) => w.id === workspaceId)
      : activeWorkspace;
    if (!target) return;
    const cleanName = (name || '').trim();
    if (!cleanName) throw new Error('Workspace name cannot be empty.');
    const cleanDesc = (description || '').trim();

    if (target.type === 'shared' && target.ownerId !== userKey) {
      throw new Error('Only the workspace Admin can rename or update workspace settings.');
    }

    if (target.backendOnly) {
      await workspaceAPI.updateDetails(target.id, { name: cleanName, description: cleanDesc });
      await syncBackendWorkspaces();
      return;
    }

    if (target.localOnly || !isFirebaseSession) {
      if (target.id === getPersonalWorkspaceId(userKey) && userKey) {
        try {
          localStorage.setItem(
            getPersonalMetaStorageKey(userKey),
            JSON.stringify({
              name: cleanName,
              description: cleanDesc,
              createdAt: target.createdAt || new Date().toISOString(),
            })
          );
        } catch {}
      } else if (target.type === 'shared') {
        const updatedShared = readSharedWorkspacesRegistry().map((w) =>
          w.id === target.id
            ? { ...w, name: cleanName, description: cleanDesc, updatedAt: new Date().toISOString() }
            : w
        );
        writeSharedWorkspacesRegistry(updatedShared);
        writeSharedInvitationsRegistry(
          readSharedInvitationsRegistry().map((inv) =>
            inv.workspaceId === target.id ? { ...inv, workspaceName: cleanName } : inv
          )
        );
      } else {
        const updatedLocal = readLocalWorkspaces(userKey).map((w) =>
          w.id === target.id
            ? { ...w, name: cleanName, description: cleanDesc, updatedAt: new Date().toISOString() }
            : w
        );
        writeLocalWorkspaces(userKey, updatedLocal);
      }
      recomputeWorkspacesAndInvitations();
      return;
    }

    await updateWorkspaceDetails(target.id, { name: cleanName, description: cleanDesc });
  };

  const removeWorkspace = async (workspaceId) => {
    const target = workspaces.find((w) => w.id === workspaceId);
    const defaultPersonalId = getPersonalWorkspaceId(userKey);
    const isDefaultPersonal = Boolean(workspaceId && workspaceId === defaultPersonalId);
    const isPersonal = Boolean(
      target?.type === 'personal' || (workspaceId && workspaceId.startsWith('personal_'))
    );

    if (target?.type === 'shared' && target.ownerId !== userKey) {
      throw new Error('Only the workspace Admin can delete this workspace.');
    }

    if (isPersonal) {
      if (target?.backendOnly) {
        await workspaceAPI.remove(workspaceId);
        await syncBackendWorkspaces();
      } else if (isFirebaseSession && !firestoreFallback && !firestoreUnavailableRef.current && !target?.localOnly) {
        await clearPersonalWorkspaceContents(workspaceId);
      }
      try {
        if (isDefaultPersonal) {
          const deletedKey = getDeletedPersonalStorageKey(userKey);
          if (deletedKey) localStorage.setItem(deletedKey, 'true');
          setPersonalDeleted(true);
        } else {
          const nextLocal = readLocalWorkspaces(userKey).filter((w) => w.id !== workspaceId);
          writeLocalWorkspaces(userKey, nextLocal);
          const taskKey = getWorkspaceTasksStorageKey(userKey, workspaceId);
          if (taskKey) localStorage.removeItem(taskKey);
        }
        localStorage.removeItem(`taskflow_projects_${userKey}_${workspaceId}`);
      } catch {}
      writeLocalWorkspaceTasks(user, userKey, workspaceId, []);
      if (activeWorkspaceIdRef.current === workspaceId) {
        setTasks([]);
        setRawProjects([]);
      }

      const remaining = workspaces.filter((w) => w.id !== workspaceId);
      setWorkspaces(remaining);

      if (activeWorkspaceIdRef.current === workspaceId) {
        const nextActive = remaining.find((w) => !deactivatedWorkspaceIds.includes(w.id)) || remaining[0] || null;
        setActiveWorkspaceId(nextActive ? nextActive.id : null);
        const key = getActiveWorkspaceStorageKey(userKey);
        if (key) {
          if (nextActive) localStorage.setItem(key, nextActive.id);
          else localStorage.removeItem(key);
        }
      }
      return;
    }

    if (target?.backendOnly) {
      await workspaceAPI.remove(workspaceId);
      await syncBackendWorkspaces();
    } else if (target?.localOnly || !isFirebaseSession) {
      writeSharedWorkspacesRegistry(
        readSharedWorkspacesRegistry().filter((w) => w.id !== workspaceId)
      );
      writeSharedInvitationsRegistry(
        readSharedInvitationsRegistry().filter((inv) => inv.workspaceId !== workspaceId)
      );
      writeLocalWorkspaces(
        userKey,
        readLocalWorkspaces(userKey).filter((w) => w.id !== workspaceId)
      );
      try {
        const taskKey = getWorkspaceTasksStorageKey(userKey, workspaceId);
        if (taskKey) localStorage.removeItem(taskKey);
        const sharedTaskKey = getSharedWorkspaceTasksStorageKey(workspaceId);
        if (sharedTaskKey) localStorage.removeItem(sharedTaskKey);
        const sharedProjKey = getSharedWorkspaceProjectsStorageKey(workspaceId);
        if (sharedProjKey) localStorage.removeItem(sharedProjKey);
        localStorage.removeItem(`taskflow_projects_${userKey}_${workspaceId}`);
      } catch {}
      recomputeWorkspacesAndInvitations();
    } else {
      await deleteSharedWorkspace(workspaceId);
    }

    const remaining = workspaces.filter((w) => w.id !== workspaceId);
    const nextActive =
      remaining.find((w) => !deactivatedWorkspaceIds.includes(w.id)) ||
      (!personalDeleted ? remaining.find((w) => w.type === 'personal') : null) ||
      remaining[0] ||
      null;
    setActiveWorkspaceId(nextActive ? nextActive.id : null);
    const key = getActiveWorkspaceStorageKey(userKey);
    if (key) {
      if (nextActive) localStorage.setItem(key, nextActive.id);
      else localStorage.removeItem(key);
    }
  };

  const restorePersonalWorkspace = async () => {
    if (!userKey) return;
    try {
      const deletedKey = getDeletedPersonalStorageKey(userKey);
      if (deletedKey) localStorage.removeItem(deletedKey);
    } catch {}
    setPersonalDeleted(false);

    const restored = buildLocalPersonalWorkspace(user);
    if (restored) {
      setWorkspaces((prev) => [restored, ...prev.filter((w) => w.id !== restored.id)]);
      setDeactivatedWorkspaceIds((prev) => {
        const next = prev.filter((id) => id !== restored.id);
        try {
          const sk = getDeactivatedWorkspacesStorageKey(userKey);
          if (sk) localStorage.setItem(sk, JSON.stringify(next));
        } catch {}
        return next;
      });
      setActiveWorkspaceId(restored.id);
      const activeKey = getActiveWorkspaceStorageKey(userKey);
      if (activeKey) localStorage.setItem(activeKey, restored.id);
    }
    if (isFirebaseSession) {
      try {
        await ensurePersonalWorkspace(user);
      } catch {}
    }
  };

  const inviteMember = async ({ email, role = 'member', workspace = null }) => {
    const targetWorkspace = workspace || activeWorkspace;
    if (!targetWorkspace || targetWorkspace.type !== 'shared') {
      throw new Error('Select a shared workspace to send an invitation.');
    }
    if (targetWorkspace.ownerId !== userKey) {
      throw new Error('Only the workspace Admin can add members.');
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Enter a valid email address.');
    }
    if (role === 'admin') {
      throw new Error(
        'Maximum 1 Admin is allowed per shared workspace. Invite as Member, then assign Admin after they accept.'
      );
    }

    const inviterName =
      user?.displayName ||
      user?.name ||
      (user?.email ? user.email.split('@')[0] : 'Workspace Admin');

    if (targetWorkspace.backendOnly) {
      try {
        const res = await workspaceAPI.sendInvitation(targetWorkspace.id, {
          email: cleanEmail,
          role: 'member',
          invitedByName: inviterName,
        });
        await syncBackendWorkspaces();
        return res?.data?.invitation?.id;
      } catch (err) {
        const apiMsg = err?.response?.data?.message;
        if (apiMsg) throw new Error(apiMsg);
        throw err;
      }
    }

    if (targetWorkspace.localOnly || !isFirebaseSession || firestoreUnavailableRef.current) {
      const currentMembers = Array.isArray(targetWorkspace.members)
        ? targetWorkspace.members
        : Array.isArray(targetWorkspace.localMembers)
          ? targetWorkspace.localMembers
          : members;
      if (currentMembers.some((m) => (m.email || '').toLowerCase() === cleanEmail)) {
        throw new Error('This person is already a member of the workspace.');
      }

      const existingInvites = readSharedInvitationsRegistry().filter(
        (inv) => inv.workspaceId === targetWorkspace.id
      );
      if (
        existingInvites.some(
          (inv) => inv.status === 'pending' && inv.invitedEmail.toLowerCase() === cleanEmail
        )
      ) {
        throw new Error('A pending invitation has already been sent to this email.');
      }

      const nonAdminCount = currentMembers.filter((m) => m.role !== 'owner').length;
      const pendingMemberInvitesCount = existingInvites.filter(
        (inv) => inv.status === 'pending' && inv.role !== 'admin'
      ).length;
      if (nonAdminCount + pendingMemberInvitesCount >= MAX_SHARED_MEMBERS) {
        throw new Error(`Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`);
      }

      const nowIso = new Date().toISOString();
      const newInv = {
        id: `inv_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        workspaceId: targetWorkspace.id,
        workspaceName: targetWorkspace.name,
        workspaceType: 'shared',
        invitedEmail: cleanEmail,
        invitedByUid: userKey,
        invitedByName: inviterName,
        invitedByEmail: (user?.email || '').toLowerCase(),
        role: 'member',
        status: 'pending',
        acceptedByUid: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        localOnly: true,
      };
      const allInvites = [...readSharedInvitationsRegistry(), newInv];
      writeSharedInvitationsRegistry(allInvites);
      if (activeWorkspace?.id === targetWorkspace.id) {
        setWorkspaceInvitations(
          allInvites
            .filter((i) => i.workspaceId === targetWorkspace.id)
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        );
      }
      recomputeWorkspacesAndInvitations();
      return newInv.id;
    }

    return inviteMemberByEmail(
      { workspace: targetWorkspace, invitedEmail: cleanEmail, role: 'member' },
      user,
      targetWorkspace.id === activeWorkspace?.id ? members : [],
      targetWorkspace.id === activeWorkspace?.id ? workspaceInvitations : []
    );
  };

  const acceptWorkspaceInvitation = async (invitation) => {
    if (!invitation?.id) return;

    if (invitation.backendOnly) {
      await workspaceAPI.acceptInvitation(invitation.id, {
        displayName: user?.displayName || user?.name || (user?.email ? user.email.split('@')[0] : 'User'),
        photoURL: user?.photoURL || '',
      });
      await syncBackendWorkspaces();
      setActiveWorkspaceId(invitation.workspaceId);
      const key = getActiveWorkspaceStorageKey(userKey);
      if (key) localStorage.setItem(key, invitation.workspaceId);
      return;
    }

    if (invitation.localOnly || !isFirebaseSession) {
      const nowIso = new Date().toISOString();
      const allInvites = readSharedInvitationsRegistry();
      const targetInv = allInvites.find((i) => i.id === invitation.id) || invitation;
      const wantsAdmin = targetInv.role === 'admin';
      const acceptorEmail = (user?.email || '').trim().toLowerCase();
      const acceptorName =
        user?.displayName || user?.name || (acceptorEmail ? acceptorEmail.split('@')[0] : 'User');

      const sharedList = readSharedWorkspacesRegistry().map((ws) => {
        if (ws.id !== targetInv.workspaceId) return ws;
        const baseMembers = Array.isArray(ws.members)
          ? ws.members
          : Array.isArray(ws.localMembers)
            ? ws.localMembers
            : [];
        let nextMembers = wantsAdmin
          ? baseMembers.map((m) => (m.role === 'owner' ? { ...m, role: 'member' } : m))
          : [...baseMembers];

        const memberEntry = {
          uid: userKey,
          email: acceptorEmail,
          displayName: acceptorName,
          photoURL: user?.photoURL || '',
          role: wantsAdmin ? 'owner' : 'member',
          status: 'active',
          invitationId: targetInv.id,
          addedBy: targetInv.invitedByUid,
          joinedAt: nowIso,
        };
        const idx = nextMembers.findIndex(
          (m) => m.uid === userKey || (acceptorEmail && (m.email || '').toLowerCase() === acceptorEmail)
        );
        if (idx >= 0) nextMembers[idx] = memberEntry;
        else nextMembers.push(memberEntry);

        const nextMemberIds = Array.from(
          new Set([...(Array.isArray(ws.memberIds) ? ws.memberIds : []), userKey])
        );
        return {
          ...ws,
          ownerId: wantsAdmin ? userKey : ws.ownerId,
          memberIds: nextMemberIds,
          members: nextMembers,
          localMembers: nextMembers,
          updatedAt: nowIso,
        };
      });
      writeSharedWorkspacesRegistry(sharedList);
      writeSharedInvitationsRegistry(
        allInvites.map((i) =>
          i.id === targetInv.id
            ? { ...i, status: 'accepted', acceptedByUid: userKey, updatedAt: nowIso }
            : i
        )
      );
      recomputeWorkspacesAndInvitations();
      setActiveWorkspaceId(targetInv.workspaceId);
      const key = getActiveWorkspaceStorageKey(userKey);
      if (key) localStorage.setItem(key, targetInv.workspaceId);
      return;
    }

    await acceptInvitation(invitation, user);
    setActiveWorkspaceId(invitation.workspaceId);
    const key = getActiveWorkspaceStorageKey(userKey);
    if (key) localStorage.setItem(key, invitation.workspaceId);
  };

  const declineWorkspaceInvitation = async (invitationOrId) => {
    const invObj =
      typeof invitationOrId === 'object' && invitationOrId !== null
        ? invitationOrId
        : pendingInvitations.find((i) => i.id === invitationOrId) || { id: invitationOrId };
    const invitationId = invObj?.id;
    if (!invitationId) return;

    if (invObj.backendOnly) {
      await workspaceAPI.declineInvitation(invitationId);
      await syncBackendWorkspaces();
      return;
    }
    if (invObj.localOnly || !isFirebaseSession) {
      writeSharedInvitationsRegistry(
        readSharedInvitationsRegistry().map((i) =>
          i.id === invitationId
            ? { ...i, status: 'declined', updatedAt: new Date().toISOString() }
            : i
        )
      );
      recomputeWorkspacesAndInvitations();
      return;
    }
    await declineInvitation(invitationId);
  };

  const revokeInvitation = async (invitationOrId) => {
    const invObj =
      typeof invitationOrId === 'object' && invitationOrId !== null
        ? invitationOrId
        : workspaceInvitations.find((i) => i.id === invitationOrId) || { id: invitationOrId };
    const invitationId = invObj?.id;
    if (!invitationId) return;

    if (activeWorkspace?.backendOnly || invObj.backendOnly) {
      await workspaceAPI.cancelInvitation(invitationId);
      await syncBackendWorkspaces();
      return;
    }
    if (activeWorkspace?.localOnly || invObj.localOnly || !isFirebaseSession) {
      const nextAll = readSharedInvitationsRegistry().filter((i) => i.id !== invitationId);
      writeSharedInvitationsRegistry(nextAll);
      setWorkspaceInvitations(nextAll.filter((i) => i.workspaceId === activeWorkspaceId));
      recomputeWorkspacesAndInvitations();
      return;
    }
    await cancelInvitation(invitationId);
  };

  const changeMemberRole = async (memberUid, newRole) => {
    if (!activeWorkspace) return;
    await updateMemberRole(activeWorkspace.id, memberUid, newRole);
  };

  const kickMember = async (memberUid) => {
    if (!activeWorkspace) return;
    if (activeWorkspace.type === 'shared' && activeWorkspace.ownerId !== userKey) {
      throw new Error('Only the workspace Admin can remove members.');
    }
    if (activeWorkspace.backendOnly) {
      await workspaceAPI.removeMember(activeWorkspace.id, memberUid);
      await syncBackendWorkspaces();
      return;
    }
    if (activeWorkspace.localOnly || !isFirebaseSession) {
      const nextLocalMembers = (activeWorkspace.members || activeWorkspace.localMembers || members).filter(
        (m) => m.uid !== memberUid
      );
      writeSharedWorkspacesRegistry(
        readSharedWorkspacesRegistry().map((w) =>
          w.id === activeWorkspace.id
            ? {
                ...w,
                members: nextLocalMembers,
                localMembers: nextLocalMembers,
                memberIds: nextLocalMembers.map((m) => m.uid),
                updatedAt: new Date().toISOString(),
              }
            : w
        )
      );
      recomputeWorkspacesAndInvitations();
      setMembers(nextLocalMembers);
      return;
    }
    await removeMember(activeWorkspace.id, memberUid);
  };

  const toggleMemberActive = async (memberUid, isActive) => {
    if (!activeWorkspace || activeWorkspace.type !== 'shared') return;
    if (activeWorkspace.ownerId !== userKey) {
      throw new Error('Only the workspace Admin can activate or deactivate members.');
    }
    if (memberUid === activeWorkspace.ownerId) {
      throw new Error('The workspace Admin cannot be deactivated. Assign another Admin first.');
    }

    if (activeWorkspace.backendOnly) {
      await workspaceAPI.setMemberStatus(activeWorkspace.id, memberUid, isActive);
      await syncBackendWorkspaces();
      return;
    }

    if (activeWorkspace.localOnly || !isFirebaseSession) {
      const nextStatus = isActive ? 'active' : 'deactivated';
      const nextLocalMembers = (activeWorkspace.members || activeWorkspace.localMembers || members).map((m) =>
        m.uid === memberUid ? { ...m, status: nextStatus } : m
      );
      writeSharedWorkspacesRegistry(
        readSharedWorkspacesRegistry().map((w) =>
          w.id === activeWorkspace.id
            ? { ...w, members: nextLocalMembers, localMembers: nextLocalMembers }
            : w
        )
      );
      recomputeWorkspacesAndInvitations();
      setMembers(nextLocalMembers);
      return;
    }

    await setMemberActiveStatus(activeWorkspace.id, memberUid, isActive);
  };

  const leaveWorkspace = async (workspaceId = activeWorkspaceId) => {
    if (!workspaceId) return;
    const target = workspaces.find((w) => w.id === workspaceId);
    if (target?.backendOnly) {
      await workspaceAPI.removeMember(workspaceId, userKey);
      await syncBackendWorkspaces();
    } else if (target?.localOnly || !isFirebaseSession) {
      const nextLocalMembers = (target?.members || target?.localMembers || members).filter(
        (m) => m.uid !== userKey && (!userEmailLower || (m.email || '').toLowerCase() !== userEmailLower)
      );
      writeSharedWorkspacesRegistry(
        readSharedWorkspacesRegistry().map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                members: nextLocalMembers,
                localMembers: nextLocalMembers,
                memberIds: nextLocalMembers.map((m) => m.uid),
              }
            : w
        )
      );
      recomputeWorkspacesAndInvitations();
    } else {
      await leaveSharedWorkspace(workspaceId, user);
    }
    const personalId = getPersonalWorkspaceId(userKey);
    setActiveWorkspaceId(personalId);
    const key = getActiveWorkspaceStorageKey(userKey);
    if (key && personalId) localStorage.setItem(key, personalId);
  };

  const transferOwnership = async (newOwnerUid) => {
    if (!activeWorkspace || activeWorkspace.type !== 'shared') return;
    if (activeWorkspace.ownerId !== userKey) {
      throw new Error('Only the workspace Admin can assign a new Admin.');
    }
    if (!newOwnerUid || newOwnerUid === activeWorkspace.ownerId) {
      throw new Error('Select a different workspace member to make Admin.');
    }

    if (activeWorkspace.backendOnly) {
      await workspaceAPI.transferAdmin(activeWorkspace.id, newOwnerUid);
      await syncBackendWorkspaces();
      return;
    }

    if (activeWorkspace.localOnly || !isFirebaseSession) {
      const currentOwnerUid = activeWorkspace.ownerId;
      const nextLocalMembers = (activeWorkspace.members || activeWorkspace.localMembers || members).map((m) => {
        if (m.uid === newOwnerUid) return { ...m, role: 'owner', status: 'active' };
        if (m.uid === currentOwnerUid) return { ...m, role: 'member' };
        return m;
      });
      writeSharedWorkspacesRegistry(
        readSharedWorkspacesRegistry().map((w) =>
          w.id === activeWorkspace.id
            ? {
                ...w,
                ownerId: newOwnerUid,
                members: nextLocalMembers,
                localMembers: nextLocalMembers,
                updatedAt: new Date().toISOString(),
              }
            : w
        )
      );
      recomputeWorkspacesAndInvitations();
      setMembers(nextLocalMembers);
      return;
    }

    await transferWorkspaceOwnership(activeWorkspace.id, user.uid, newOwnerUid);
  };

  const projects = useMemo(
    () => rawProjects.filter((p) => !p.hidden),
    [rawProjects]
  );

  const hiddenProjectNames = useMemo(
    () => rawProjects.filter((p) => p.hidden && p.name).map((p) => p.name),
    [rawProjects]
  );

  const createProject = async (projectData) => {
    if (!activeWorkspaceId) return null;
    const cleanName = (projectData?.name || '').trim();
    if (!cleanName) return null;

    if (isFirebaseSession && !activeWorkspace?.localOnly && !activeWorkspace?.backendOnly) {
      return createWorkspaceProject(activeWorkspaceId, { ...projectData, name: cleanName }, user);
    }

    if (activeWorkspace?.backendOnly) {
      const res = await workspaceAPI.createProject(activeWorkspaceId, {
        ...projectData,
        name: cleanName,
      });
      if (Array.isArray(res?.data?.projects)) {
        setRawProjects(res.data.projects);
      }
      return cleanName;
    }

    const projectsStorageKey =
      activeWorkspace?.type === 'shared'
        ? getSharedWorkspaceProjectsStorageKey(activeWorkspaceId)
        : `taskflow_projects_${userKey}_${activeWorkspaceId}`;

    const newLocalProject = {
      id: 'proj-' + Date.now(),
      workspaceId: activeWorkspaceId,
      name: cleanName,
      icon: projectData?.icon || '💼',
      color: projectData?.color || 'from-amber-600 to-[#E44332]',
      description: projectData?.description || 'Custom workspace project.',
    };
    setRawProjects((prev) => {
      const unhidden = prev.filter((p) => !(p.hidden && p.name === cleanName));
      if (unhidden.some((p) => !p.hidden && p.name === cleanName)) {
        try {
          if (projectsStorageKey) localStorage.setItem(projectsStorageKey, JSON.stringify(unhidden));
        } catch {}
        return unhidden;
      }
      const updated = [...unhidden, newLocalProject];
      try {
        if (projectsStorageKey) localStorage.setItem(projectsStorageKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    return newLocalProject.id;
  };

  const deleteProject = async (projectName, projectId = null) => {
    if (!activeWorkspaceId || !projectName) return;

    if (isFirebaseSession && !activeWorkspace?.localOnly && !activeWorkspace?.backendOnly) {
      await deleteWorkspaceProject(activeWorkspaceId, projectId, projectName, user);
      return;
    }

    if (activeWorkspace?.backendOnly) {
      const res = await workspaceAPI.deleteProject(activeWorkspaceId, { projectId, projectName });
      if (Array.isArray(res?.data?.projects)) {
        setRawProjects(res.data.projects);
      }
      return;
    }

    const projectsStorageKey =
      activeWorkspace?.type === 'shared'
        ? getSharedWorkspaceProjectsStorageKey(activeWorkspaceId)
        : `taskflow_projects_${userKey}_${activeWorkspaceId}`;

    const starterNames = ['Website Redesign', 'Mobile App', 'API Platform', 'General'];
    setRawProjects((prev) => {
      let updated = prev.filter((p) => p.id !== projectId && !( !p.hidden && p.name === projectName ));
      if (starterNames.includes(projectName) && !updated.some((p) => p.hidden && p.name === projectName)) {
        updated = [
          ...updated,
          {
            id: getHiddenProjectDocId(projectName),
            workspaceId: activeWorkspaceId,
            name: projectName,
            hidden: true,
          },
        ];
      }
      try {
        if (projectsStorageKey) localStorage.setItem(projectsStorageKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });

    const isGeneralHiddenAfter =
      projectName === 'General' || hiddenProjectNames.includes('General');
    const fallbackProject = isGeneralHiddenAfter ? '' : 'General';

    const affectedTasks = tasks.filter((t) =>
      projectName === 'General'
        ? !t.project || t.project === 'General'
        : t.project === projectName
    );

    for (const t of affectedTasks) {
      try {
        await taskAPI.update(t._id, { project: fallbackProject });
      } catch {}
    }

    setTasks((prev) => {
      const updated = prev.map((t) => {
        const matches =
          projectName === 'General'
            ? !t.project || t.project === 'General'
            : t.project === projectName;
        return matches
          ? { ...t, project: fallbackProject, updatedAt: new Date().toISOString() }
          : t;
      });
      writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
      return updated;
    });
  };

  // Workspace-isolated Task CRUD
  const isFirestoreActiveForCurrent = Boolean(
    isFirebaseSession &&
      !firestoreFallback &&
      !firestoreUnavailableRef.current &&
      !activeWorkspace?.localOnly &&
      !activeWorkspace?.backendOnly
  );

  const createTask = async (taskData) => {
    if (!activeWorkspaceId) return null;
    if (isFirestoreActiveForCurrent) {
      return createWorkspaceTask(activeWorkspaceId, taskData, user);
    }

    if (activeWorkspace?.backendOnly) {
      const res = await workspaceAPI.createTask(activeWorkspaceId, taskData);
      const newTask = res?.data;
      if (newTask) {
        setTasks((prev) => [newTask, ...prev.filter((t) => t._id !== newTask._id)]);
      }
      return newTask;
    }

    if (isServerAccount) {
      if (!isApiConfigured()) {
        throw new Error(
          'Production backend API URL (VITE_API_URL) is not configured. Tasks cannot be saved to the server.'
        );
      }
      const res = await taskAPI.create({
        ...taskData,
        workspaceId: activeWorkspaceId,
      });
      const created = res?.data;
      if (!created) {
        throw new Error('Server did not return created task.');
      }
      setTasks((prev) => {
        const updated = [created, ...prev.filter((t) => t._id !== created._id)];
        writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
        return updated;
      });
      setWorkspaceError('');
      return created;
    }

    const nowIso = new Date().toISOString();
    const isCompleted = (taskData.status || 'Pending') === 'Completed';
    const newTask = {
      _id: 'task-' + Date.now(),
      ...taskData,
      workspaceId: activeWorkspaceId,
      createdBy: userKey,
      createdAt: nowIso,
      updatedAt: nowIso,
      completedAt: isCompleted ? nowIso : null,
      activities: Array.isArray(taskData.activities)
        ? taskData.activities
        : [{ text: isCompleted ? 'Task created as Completed' : 'Task created', createdAt: nowIso }],
    };
    setTasks((prev) => {
      const updated = [newTask, ...prev.filter((t) => t._id !== newTask._id)];
      writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
      return updated;
    });
    return newTask;
  };

  const addMultipleTasks = async (tasksArray) => {
    if (!activeWorkspaceId) return;
    if (isFirestoreActiveForCurrent) {
      for (const taskData of tasksArray) {
        await createWorkspaceTask(activeWorkspaceId, taskData, user);
      }
      return;
    }

    if (activeWorkspace?.backendOnly) {
      const addedBackend = [];
      for (const t of tasksArray) {
        const res = await workspaceAPI.createTask(activeWorkspaceId, t);
        if (res?.data) addedBackend.push(res.data);
      }
      if (addedBackend.length > 0) {
        setTasks((prev) => [...addedBackend, ...prev]);
      }
      return;
    }

    if (isServerAccount) {
      if (!isApiConfigured()) {
        throw new Error(
          'Production backend API URL (VITE_API_URL) is not configured. Tasks cannot be saved.'
        );
      }
      const createdList = [];
      for (const t of tasksArray) {
        const res = await taskAPI.create({
          ...t,
          workspaceId: activeWorkspaceId,
        });
        if (res?.data) createdList.push(res.data);
      }
      if (createdList.length > 0) {
        setTasks((prev) => {
          const updated = [...createdList, ...prev];
          writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
          return updated;
        });
      }
      setWorkspaceError('');
      return;
    }

    const added = [];
    for (let i = 0; i < tasksArray.length; i++) {
      const t = tasksArray[i];
      const nowIso = new Date().toISOString();
      const isCompleted = (t.status || 'Pending') === 'Completed';
      added.push({
        _id: 'task-ai-' + Date.now() + '-' + i,
        ...t,
        workspaceId: activeWorkspaceId,
        createdBy: userKey,
        createdAt: nowIso,
        updatedAt: nowIso,
        completedAt: isCompleted ? nowIso : null,
      });
    }
    setTasks((prev) => {
      const updated = [...added, ...prev];
      writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
      return updated;
    });
  };

  const updateTask = async (taskId, updates, previousTask = null) => {
    if (!activeWorkspaceId) return;
    if (isFirestoreActiveForCurrent) {
      await updateWorkspaceTask(activeWorkspaceId, taskId, updates, user, previousTask);
      return;
    }

    if (activeWorkspace?.backendOnly) {
      const res = await workspaceAPI.updateTask(activeWorkspaceId, taskId, updates);
      if (res?.data) {
        setTasks((prev) => prev.map((t) => (t._id === taskId ? res.data : t)));
      }
      return;
    }

    if (isServerAccount) {
      if (!isApiConfigured()) {
        throw new Error('Production backend API URL (VITE_API_URL) is not configured.');
      }
      const res = await taskAPI.update(taskId, updates);
      const updatedRemote = res?.data;
      if (updatedRemote) {
        setTasks((prev) => {
          const updated = prev.map((t) => (t._id === taskId ? updatedRemote : t));
          writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
          return updated;
        });
      }
      setWorkspaceError('');
      return;
    }

    setTasks((prev) => {
      const nowIso = new Date().toISOString();
      const updated = prev.map((t) => {
        if (t._id !== taskId) return t;
        const nextActivities = Array.isArray(updates.activities)
          ? updates.activities
          : [...(t.activities || [])];
        if (updates.status && updates.status !== t.status) {
          nextActivities.push({
            text: `Status changed from ${t.status} to ${updates.status}`,
            createdAt: nowIso,
          });
        }
        let nextCompletedAt = t.completedAt || null;
        if (updates.status === 'Completed' && t.status !== 'Completed') {
          nextCompletedAt = updates.completedAt || nowIso;
        } else if (updates.status && updates.status !== 'Completed' && t.status === 'Completed') {
          nextCompletedAt = null;
        }
        return {
          ...t,
          ...updates,
          activities: nextActivities,
          completedAt: nextCompletedAt,
          updatedAt: nowIso,
        };
      });
      writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
      return updated;
    });
  };

  const addTaskComment = async (taskId, task, commentText) => {
    if (!activeWorkspaceId) return;
    if (isFirestoreActiveForCurrent) {
      await addWorkspaceTaskComment(activeWorkspaceId, taskId, task, commentText, user);
      return;
    }

    const author = user?.displayName || user?.name || (user?.email ? user.email.split('@')[0] : 'User');

    if (activeWorkspace?.backendOnly) {
      const res = await workspaceAPI.addTaskComment(activeWorkspaceId, taskId, {
        text: commentText.trim(),
        user: author,
      });
      if (res?.data) {
        setTasks((prev) => prev.map((t) => (t._id === taskId ? res.data : t)));
      }
      return;
    }

    if (isServerAccount) {
      if (!isApiConfigured()) {
        throw new Error('Production backend API URL (VITE_API_URL) is not configured.');
      }
      const res = await taskAPI.addComment(taskId, { text: commentText.trim(), user: author });
      const updatedRemote = res?.data;
      if (updatedRemote) {
        setTasks((prev) => {
          const updated = prev.map((t) => (t._id === taskId ? updatedRemote : t));
          writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
          return updated;
        });
      }
      setWorkspaceError('');
      return;
    }

    const newComment = {
      user: author,
      userId: userKey,
      userEmail: (user?.email || '').toLowerCase(),
      text: commentText.trim(),
      createdAt: new Date().toISOString(),
    };
    const nextTask = {
      ...task,
      comments: [...(task?.comments || []), newComment],
      activities: [
        ...(task?.activities || []),
        {
          text: `${author} commented: "${commentText.trim().substring(0, 30)}${commentText.trim().length > 30 ? '...' : ''}"`,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    setTasks((prev) => {
      const updated = prev.map((t) => (t._id === taskId ? nextTask : t));
      writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
      return updated;
    });
  };

  const deleteTask = async (taskId) => {
    if (!activeWorkspaceId) return;
    if (isFirestoreActiveForCurrent) {
      await deleteWorkspaceTask(activeWorkspaceId, taskId);
      return;
    }

    if (activeWorkspace?.backendOnly) {
      await workspaceAPI.deleteTask(activeWorkspaceId, taskId);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      return;
    }

    if (isServerAccount) {
      if (!isApiConfigured()) {
        throw new Error('Production backend API URL (VITE_API_URL) is not configured.');
      }
      await taskAPI.delete(taskId);
      setTasks((prev) => {
        const updated = prev.filter((t) => t._id !== taskId);
        writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
        return updated;
      });
      setWorkspaceError('');
      return;
    }

    setTasks((prev) => {
      const updated = prev.filter((t) => t._id !== taskId);
      writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
      return updated;
    });
  };

  // Explicit per-UID migration helper for older localOnly browser tasks when server sync is active
  const unsyncedLocalTasks = useMemo(() => {
    if (!isServerAccount || !isApiConfigured() || !userKey) return [];
    const defaultPersonalId = getPersonalWorkspaceId(userKey);
    if (activeWorkspaceId !== defaultPersonalId) return [];
    try {
      const migratedMarker = localStorage.getItem(`taskflow_backend_migrated_${userKey}`);
      if (migratedMarker === 'done') return [];
      const localList = readUserTasks(user);
      if (!Array.isArray(localList) || localList.length === 0) return [];
      const serverSignatures = new Set(
        tasks.map((t) => `${String(t._id || '')}::${String(t.title || '').trim().toLowerCase()}`)
      );
      const serverTitles = new Set(tasks.map((t) => String(t.title || '').trim().toLowerCase()));
      return localList.filter(
        (lt) =>
          lt &&
          lt.title &&
          !String(lt._id || '').match(/^[a-f\d]{24}$/i) &&
          !serverSignatures.has(`${String(lt._id || '')}::${String(lt.title || '').trim().toLowerCase()}`) &&
          !serverTitles.has(String(lt.title || '').trim().toLowerCase())
      );
    } catch {
      return [];
    }
  }, [isServerAccount, userKey, activeWorkspaceId, user, tasks]);

  const syncLocalTasksToServer = async () => {
    if (!isServerAccount || !isApiConfigured() || unsyncedLocalTasks.length === 0) {
      return 0;
    }
    const created = [];
    for (const lt of unsyncedLocalTasks) {
      const res = await taskAPI.create({
        title: String(lt.title).trim(),
        description: lt.description || '',
        priority: lt.priority || 'Medium',
        status: lt.status || 'Pending',
        dueDate: lt.dueDate || null,
        project: lt.project || 'General',
        tags: Array.isArray(lt.tags) ? lt.tags : [],
        estimatedTime: lt.estimatedTime || '',
        workspaceId: getPersonalWorkspaceId(userKey),
      });
      if (res?.data) created.push(res.data);
    }
    try {
      localStorage.setItem(`taskflow_backend_migrated_${userKey}`, 'done');
    } catch {}
    if (created.length > 0) {
      setTasks((prev) => {
        const updated = [...created, ...prev];
        writeLocalWorkspaceTasks(user, userKey, activeWorkspaceId, updated, activeWorkspace);
        return updated;
      });
    }
    return created.length;
  };

  const value = {
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    activeRole,
    deactivatedWorkspaceIds,
    isWorkspaceDeactivated,
    isActiveWorkspaceDeactivated,
    isCurrentMemberDeactivated,
    isWorkspaceAdmin,
    personalDeleted,
    members,
    projects,
    hiddenProjectNames,
    tasks,
    pendingInvitations,
    workspaceInvitations,
    workspacesLoading,
    tasksLoading,
    workspaceError,
    clearWorkspaceError: () => setWorkspaceError(''),
    migrationStatus,
    unsyncedLocalTasksCount: unsyncedLocalTasks.length,
    syncLocalTasksToServer,
    isFirebaseSession,
    canManageWorkspace,
    canManageMembers,
    canManageProjects,
    canDeleteTasks,
    canEditOrCreateTasks,
    switchWorkspace,
    setWorkspaceActivation,
    createWorkspace,
    updateWorkspace,
    removeWorkspace,
    restorePersonalWorkspace,
    inviteMember,
    acceptWorkspaceInvitation,
    declineWorkspaceInvitation,
    revokeInvitation,
    changeMemberRole,
    toggleMemberActive,
    kickMember,
    leaveWorkspace,
    transferOwnership,
    createProject,
    deleteProject,
    createTask,
    addMultipleTasks,
    updateTask,
    addTaskComment,
    deleteTask,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};
