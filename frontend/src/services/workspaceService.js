import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../config/firebase';

export const MAX_SHARED_ADMINS = 1;
export const MAX_SHARED_MEMBERS = 10;

export const getPersonalWorkspaceId = (uid) => (uid ? `personal_${uid}` : null);

export const getPersonalMetaStorageKey = (uid) =>
  uid ? `taskflow_personal_meta_${uid}` : null;

export const buildLocalPersonalWorkspace = (user) => {
  const uid = user?.uid || user?.id;
  if (!uid) return null;
  let customName = 'Personal Workspace';
  let customDesc = 'Your private workspace for personal tasks and projects.';
  let createdAt = new Date().toISOString();
  try {
    if (typeof localStorage !== 'undefined') {
      const metaKey = getPersonalMetaStorageKey(uid);
      const raw = localStorage.getItem(metaKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.name) customName = parsed.name;
        if (typeof parsed?.description === 'string') customDesc = parsed.description;
        if (parsed?.createdAt) {
          createdAt = parsed.createdAt;
        } else {
          localStorage.setItem(
            metaKey,
            JSON.stringify({ name: customName, description: customDesc, createdAt })
          );
        }
      } else {
        localStorage.setItem(
          metaKey,
          JSON.stringify({ name: customName, description: customDesc, createdAt })
        );
      }
    }
  } catch {}
  return {
    id: getPersonalWorkspaceId(uid),
    name: customName,
    description: customDesc,
    type: 'personal',
    ownerId: uid,
    memberIds: [uid],
    createdBy: uid,
    createdAt,
    localOnly: true,
  };
};

const requireFirestore = () => {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  if (!auth?.currentUser) {
    throw new Error('You must be signed in with Firebase Authentication to perform this action.');
  }
  return db;
};

const normalizeTimestamp = (value) => {
  if (!value) return new Date().toISOString();
  if (typeof value?.toDate === 'function') {
    return value.toDate().toISOString();
  }
  return value;
};

const mapTaskSnapshot = (docSnap) => {
  const data = docSnap.data() || {};
  return {
    _id: docSnap.id,
    ...data,
    createdAt: normalizeTimestamp(data.createdAt),
    updatedAt: normalizeTimestamp(data.updatedAt),
    completedAt: data.completedAt ? normalizeTimestamp(data.completedAt) : null,
  };
};

/**
 * Idempotently ensure the authenticated user has a private Personal Workspace.
 */
export const ensurePersonalWorkspace = async (user) => {
  const firestore = requireFirestore();
  const uid = user?.uid;
  if (!uid) throw new Error('User UID is required.');

  const workspaceId = getPersonalWorkspaceId(uid);
  const workspaceRef = doc(firestore, 'workspaces', workspaceId);
  const memberRef = doc(firestore, 'workspaces', workspaceId, 'members', uid);

  const existing = await getDoc(workspaceRef);
  if (existing.exists()) {
    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      await setDoc(memberRef, {
        uid,
        email: (user.email || '').toLowerCase(),
        displayName: user.displayName || user.name || 'User',
        photoURL: user.photoURL || '',
        role: 'owner',
        joinedAt: serverTimestamp(),
      });
    }
    return { id: existing.id, ...existing.data() };
  }

  const batch = writeBatch(firestore);
  const workspacePayload = {
    id: workspaceId,
    name: 'Personal Workspace',
    description: 'Private workspace for your personal tasks and projects.',
    type: 'personal',
    ownerId: uid,
    memberIds: [uid],
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(workspaceRef, workspacePayload);
  batch.set(memberRef, {
    uid,
    email: (user.email || '').toLowerCase(),
    displayName: user.displayName || user.name || 'User',
    photoURL: user.photoURL || '',
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  await batch.commit();
  return { ...workspacePayload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
};

/**
 * Real-time listener for all workspaces (Personal + Shared) the user belongs to.
 */
export const subscribeToUserWorkspaces = (uid, onUpdate, onError) => {
  if (!isFirebaseConfigured || !db || !uid) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'workspaces'),
    where('memberIds', 'array-contains', uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
        createdAt: normalizeTimestamp(docSnap.data().createdAt),
        updatedAt: normalizeTimestamp(docSnap.data().updatedAt),
      }));

      // Keep Personal Workspace first, then Shared Workspaces alphabetically
      list.sort((a, b) => {
        if (a.type === 'personal' && b.type !== 'personal') return -1;
        if (a.type !== 'personal' && b.type === 'personal') return 1;
        return (a.name || '').localeCompare(b.name || '');
      });
      onUpdate(list);
    },
    (err) => {
      console.error('Workspaces subscription error:', err);
      if (onError) onError(err);
    }
  );
};

export const subscribeToWorkspaceMembers = (workspaceId, onUpdate, onError) => {
  if (!isFirebaseConfigured || !db || !workspaceId) {
    onUpdate([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, 'workspaces', workspaceId, 'members'),
    (snapshot) => {
      const roleOrder = { owner: 0, admin: 1, member: 2 };
      const list = snapshot.docs.map((docSnap) => ({
        uid: docSnap.id,
        ...docSnap.data(),
      }));
      list.sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));
      onUpdate(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

export const subscribeToWorkspaceProjects = (workspaceId, onUpdate, onError) => {
  if (!isFirebaseConfigured || !db || !workspaceId) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'workspaces', workspaceId, 'projects'),
    orderBy('createdAt', 'asc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(
        snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }))
      );
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

export const subscribeToWorkspaceTasks = (workspaceId, onUpdate, onError) => {
  if (!isFirebaseConfigured || !db || !workspaceId) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'workspaces', workspaceId, 'tasks'),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.docs.map(mapTaskSnapshot));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

export const subscribeToWorkspaceTask = (workspaceId, taskId, onUpdate, onError) => {
  if (!isFirebaseConfigured || !db || !workspaceId || !taskId) {
    onUpdate(null);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'workspaces', workspaceId, 'tasks', taskId),
    (docSnap) => {
      onUpdate(docSnap.exists() ? mapTaskSnapshot(docSnap) : null);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

export const subscribeToUserInvitations = (email, onUpdate, onError) => {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!isFirebaseConfigured || !db || !cleanEmail) {
    onUpdate([]);
    return () => {};
  }

  // Single-field equality query avoids requiring a custom composite index
  const q = query(
    collection(db, 'invitations'),
    where('invitedEmail', '==', cleanEmail)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(
        snapshot.docs
          .map((docSnap) => ({
            id: docSnap.id,
            ...docSnap.data(),
            createdAt: normalizeTimestamp(docSnap.data().createdAt),
          }))
          .filter((inv) => inv.status === 'pending')
      );
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

export const subscribeToWorkspaceInvitations = (workspaceId, onUpdate, onError) => {
  if (!isFirebaseConfigured || !db || !workspaceId) {
    onUpdate([]);
    return () => {};
  }

  const q = query(
    collection(db, 'invitations'),
    where('workspaceId', '==', workspaceId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
        createdAt: normalizeTimestamp(docSnap.data().createdAt),
      }));
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      onUpdate(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
};

export const createPersonalWorkspace = async ({ name, description = '' }, currentUser) => {
  const firestore = requireFirestore();
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Workspace name is required.');

  const uid = currentUser.uid;
  const workspaceId = `personal_${uid}_${Date.now()}`;
  const workspaceRef = doc(firestore, 'workspaces', workspaceId);
  const memberRef = doc(firestore, 'workspaces', workspaceId, 'members', uid);

  const batch = writeBatch(firestore);
  const nowIso = new Date().toISOString();
  const payload = {
    id: workspaceId,
    name: cleanName,
    description: description.trim(),
    type: 'personal',
    ownerId: uid,
    memberIds: [uid],
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(workspaceRef, payload);
  batch.set(memberRef, {
    uid,
    email: (currentUser.email || '').toLowerCase(),
    displayName: currentUser.displayName || currentUser.name || 'User',
    photoURL: currentUser.photoURL || '',
    role: 'owner',
    status: 'active',
    joinedAt: serverTimestamp(),
  });

  await Promise.race([
    batch.commit(),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Firestore personal workspace creation timed out.')), 6000)
    ),
  ]);

  return { ...payload, createdAt: nowIso, updatedAt: nowIso };
};

/**
 * Create a new Shared Workspace with the creator as Admin (max 1 Admin, max 10 Members).
 */
export const createSharedWorkspace = async ({ name, description = '' }, currentUser) => {
  const firestore = requireFirestore();
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Workspace name is required.');

  const uid = currentUser.uid;
  const workspaceRef = doc(collection(firestore, 'workspaces'));
  const memberRef = doc(firestore, 'workspaces', workspaceRef.id, 'members', uid);

  const batch = writeBatch(firestore);
  batch.set(workspaceRef, {
    id: workspaceRef.id,
    name: cleanName,
    description: description.trim(),
    type: 'shared',
    ownerId: uid,
    memberIds: [uid],
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid,
    email: (currentUser.email || '').toLowerCase(),
    displayName: currentUser.displayName || currentUser.name || 'User',
    photoURL: currentUser.photoURL || '',
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  try {
    await Promise.race([
      batch.commit(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Firestore workspace creation timed out.')), 8000)
      ),
    ]);
  } catch (err) {
    const code = String(err?.code || '');
    const msg = String(err?.message || '').toLowerCase();
    if (
      code.includes('permission-denied') ||
      code.includes('unavailable') ||
      code.includes('failed-precondition') ||
      msg.includes('timed out') ||
      msg.includes('permission') ||
      msg.includes('offline')
    ) {
      throw new Error(
        'Cloud Firestore is not enabled or security rules are not published for this Firebase project yet. Enable Firestore in Firebase Console and deploy firestore.rules to create shared workspaces.'
      );
    }
    throw err;
  }
  return workspaceRef.id;
};

export const updateWorkspaceDetails = async (workspaceId, { name, description = '' }) => {
  const firestore = requireFirestore();
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Workspace name cannot be empty.');

  await updateDoc(doc(firestore, 'workspaces', workspaceId), {
    name: cleanName,
    description: description.trim(),
    updatedAt: serverTimestamp(),
  });
};

export const inviteMemberByEmail = async ({ workspace, invitedEmail, role = 'member' }, currentUser, existingMembers = [], existingInvitations = []) => {
  const firestore = requireFirestore();
  const cleanEmail = (invitedEmail || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (!workspace || workspace.type !== 'shared') {
    throw new Error('Invitations can only be sent for shared workspaces.');
  }
  if (cleanEmail === (currentUser.email || '').toLowerCase()) {
    throw new Error('You cannot invite yourself.');
  }
  if (existingMembers.some((m) => (m.email || '').toLowerCase() === cleanEmail)) {
    throw new Error('This user is already a member of this workspace.');
  }
  if (
    existingInvitations.some(
      (inv) => inv.status === 'pending' && (inv.invitedEmail || '').toLowerCase() === cleanEmail
    )
  ) {
    throw new Error('A pending invitation already exists for this email.');
  }

  const safeRole = role === 'admin' ? 'admin' : 'member';
  const currentMembersCount = existingMembers.filter((m) => m.role !== 'owner').length;
  const pendingMembersCount = existingInvitations.filter(
    (inv) => inv.status === 'pending' && inv.role !== 'admin'
  ).length;
  if (safeRole === 'member' && currentMembersCount + pendingMembersCount >= MAX_SHARED_MEMBERS) {
    throw new Error(`Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`);
  }
  if (safeRole === 'admin') {
    const hasPendingAdmin = existingInvitations.some(
      (inv) => inv.status === 'pending' && inv.role === 'admin'
    );
    if (hasPendingAdmin) {
      throw new Error('Maximum 1 Admin is allowed per shared workspace.');
    }
  }
  const inviteRef = doc(collection(firestore, 'invitations'));
  await setDoc(inviteRef, {
    id: inviteRef.id,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    workspaceType: 'shared',
    invitedEmail: cleanEmail,
    invitedByUid: currentUser.uid,
    invitedByName: currentUser.displayName || currentUser.name || 'Workspace Member',
    invitedByEmail: (currentUser.email || '').toLowerCase(),
    role: safeRole,
    status: 'pending',
    acceptedByUid: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return inviteRef.id;
};

export const acceptInvitation = async (invitation, currentUser) => {
  const firestore = requireFirestore();
  if (!invitation?.id || !invitation?.workspaceId) {
    throw new Error('Invalid invitation.');
  }

  const uid = currentUser.uid;
  const invRef = doc(firestore, 'invitations', invitation.id);
  const workspaceRef = doc(firestore, 'workspaces', invitation.workspaceId);
  const memberRef = doc(firestore, 'workspaces', invitation.workspaceId, 'members', uid);

  const batch = writeBatch(firestore);
  batch.update(invRef, {
    status: 'accepted',
    acceptedByUid: uid,
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid,
    email: (currentUser.email || '').toLowerCase(),
    displayName: currentUser.displayName || currentUser.name || 'User',
    photoURL: currentUser.photoURL || '',
    role: invitation.role === 'admin' ? 'admin' : 'member',
    invitationId: invitation.id,
    addedBy: invitation.invitedByUid,
    joinedAt: serverTimestamp(),
  });
  batch.update(workspaceRef, {
    memberIds: arrayUnion(uid),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
};

export const declineInvitation = async (invitationId) => {
  const firestore = requireFirestore();
  await updateDoc(doc(firestore, 'invitations', invitationId), {
    status: 'declined',
    updatedAt: serverTimestamp(),
  });
};

export const cancelInvitation = async (invitationId) => {
  const firestore = requireFirestore();
  await deleteDoc(doc(firestore, 'invitations', invitationId));
};

export const updateMemberRole = async (workspaceId, targetUid, newRole) => {
  const firestore = requireFirestore();
  if (!['admin', 'member'].includes(newRole)) {
    throw new Error('Role must be admin or member.');
  }
  await updateDoc(doc(firestore, 'workspaces', workspaceId, 'members', targetUid), {
    role: newRole,
    updatedAt: serverTimestamp(),
  });
};

export const removeMember = async (workspaceId, targetUid) => {
  const firestore = requireFirestore();
  const batch = writeBatch(firestore);
  batch.update(doc(firestore, 'workspaces', workspaceId), {
    memberIds: arrayRemove(targetUid),
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(firestore, 'workspaces', workspaceId, 'members', targetUid));
  await batch.commit();
};

export const leaveSharedWorkspace = async (workspaceId, currentUser) => {
  return removeMember(workspaceId, currentUser.uid);
};

export const setMemberActiveStatus = async (workspaceId, targetUid, isActive) => {
  const firestore = requireFirestore();
  await updateDoc(doc(firestore, 'workspaces', workspaceId, 'members', targetUid), {
    status: isActive ? 'active' : 'deactivated',
    updatedAt: serverTimestamp(),
  });
};

export const transferWorkspaceOwnership = async (workspaceId, currentOwnerUid, newOwnerUid) => {
  const firestore = requireFirestore();
  if (!newOwnerUid || newOwnerUid === currentOwnerUid) {
    throw new Error('Select a different workspace member to assign Admin.');
  }

  const batch = writeBatch(firestore);
  batch.update(doc(firestore, 'workspaces', workspaceId), {
    ownerId: newOwnerUid,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(firestore, 'workspaces', workspaceId, 'members', newOwnerUid), {
    role: 'owner',
    status: 'active',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(firestore, 'workspaces', workspaceId, 'members', currentOwnerUid), {
    role: 'member',
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
};

export const clearPersonalWorkspaceContents = async (workspaceId) => {
  if (!isFirebaseConfigured || !db || !auth?.currentUser || !workspaceId) return;
  try {
    const [tasksSnap, projectsSnap] = await Promise.all([
      getDocs(collection(db, 'workspaces', workspaceId, 'tasks')),
      getDocs(collection(db, 'workspaces', workspaceId, 'projects')),
    ]);
    const docsToDelete = [...tasksSnap.docs, ...projectsSnap.docs];
    for (let i = 0; i < docsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      docsToDelete.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    console.warn('Firestore personal workspace cleanup skipped:', err?.message || err);
  }
};

export const deleteSharedWorkspace = async (workspaceId) => {
  const firestore = requireFirestore();
  if (!workspaceId || workspaceId.startsWith('personal_')) {
    throw new Error('Personal workspaces cannot be deleted.');
  }

  // Delete subcollections and related invitations before deleting the workspace document
  const [tasksSnap, projectsSnap, membersSnap, invitesSnap] = await Promise.all([
    getDocs(collection(firestore, 'workspaces', workspaceId, 'tasks')),
    getDocs(collection(firestore, 'workspaces', workspaceId, 'projects')),
    getDocs(collection(firestore, 'workspaces', workspaceId, 'members')),
    getDocs(query(collection(firestore, 'invitations'), where('workspaceId', '==', workspaceId))),
  ]);

  const docsToDelete = [
    ...tasksSnap.docs.map((d) => d.ref),
    ...projectsSnap.docs.map((d) => d.ref),
    ...invitesSnap.docs.map((d) => d.ref),
  ];

  // Commit in chunks under Firestore's 500-op batch limit
  for (let i = 0; i < docsToDelete.length; i += 400) {
    const batch = writeBatch(firestore);
    docsToDelete.slice(i, i + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  // Delete member docs + workspace doc together so owner check remains valid during batch
  const finalBatch = writeBatch(firestore);
  membersSnap.docs.forEach((d) => finalBatch.delete(d.ref));
  finalBatch.delete(doc(firestore, 'workspaces', workspaceId));
  await finalBatch.commit();
};

const DEFAULT_STARTER_PROJECTS = ['Website Redesign', 'Mobile App', 'API Platform', 'General'];

export const getHiddenProjectDocId = (name) =>
  `hidden_${String(name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

export const createWorkspaceProject = async (workspaceId, projectData, currentUser) => {
  const firestore = requireFirestore();
  const cleanName = (projectData?.name || '').trim();
  if (!cleanName) throw new Error('Project name is required.');

  const batch = writeBatch(firestore);
  const projectRef = doc(collection(firestore, 'workspaces', workspaceId, 'projects'));

  if (DEFAULT_STARTER_PROJECTS.includes(cleanName)) {
    batch.delete(doc(firestore, 'workspaces', workspaceId, 'projects', getHiddenProjectDocId(cleanName)));
  }

  batch.set(projectRef, {
    id: projectRef.id,
    workspaceId,
    name: cleanName,
    icon: projectData.icon || '💼',
    color: projectData.color || 'from-amber-600 to-[#E44332]',
    description: projectData.description || 'Custom workspace project.',
    createdBy: currentUser.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return projectRef.id;
};

export const deleteWorkspaceProject = async (workspaceId, projectId, projectName, currentUser) => {
  const firestore = requireFirestore();
  if (!workspaceId) throw new Error('Workspace ID is required.');
  if (!projectName) throw new Error('Project name is required.');

  const batch = writeBatch(firestore);

  if (projectId) {
    batch.delete(doc(firestore, 'workspaces', workspaceId, 'projects', projectId));
  } else {
    const matchingProjects = await getDocs(
      query(
        collection(firestore, 'workspaces', workspaceId, 'projects'),
        where('name', '==', projectName)
      )
    );
    matchingProjects.docs.forEach((d) => {
      if (!d.data()?.hidden) batch.delete(d.ref);
    });
  }

  // Persist deletion marker for starter projects so they stay deleted across reloads & members
  if (DEFAULT_STARTER_PROJECTS.includes(projectName)) {
    const hiddenId = getHiddenProjectDocId(projectName);
    batch.set(doc(firestore, 'workspaces', workspaceId, 'projects', hiddenId), {
      id: hiddenId,
      workspaceId,
      name: projectName,
      hidden: true,
      createdBy: currentUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Determine fallback project name for reassigned tasks
  let fallbackProject = 'General';
  if (projectName === 'General') {
    fallbackProject = '';
  } else {
    const hiddenGeneralSnap = await getDoc(
      doc(firestore, 'workspaces', workspaceId, 'projects', getHiddenProjectDocId('General'))
    );
    if (hiddenGeneralSnap.exists()) {
      fallbackProject = '';
    }
  }

  // Reassign tasks in the deleted project so no tasks are lost
  const allTasksSnap = await getDocs(collection(firestore, 'workspaces', workspaceId, 'tasks'));
  allTasksSnap.docs.forEach((taskDoc) => {
    const taskProj = taskDoc.data()?.project;
    const matches =
      projectName === 'General'
        ? !taskProj || taskProj === 'General'
        : taskProj === projectName;
    if (matches) {
      batch.update(taskDoc.ref, {
        project: fallbackProject,
        updatedBy: currentUser.uid,
        updatedAt: serverTimestamp(),
      });
    }
  });

  await batch.commit();
};

export const createWorkspaceTask = async (workspaceId, taskData, currentUser) => {
  const firestore = requireFirestore();
  const taskRef = doc(collection(firestore, 'workspaces', workspaceId, 'tasks'));
  const status = taskData.status || 'Pending';
  const isCompleted = status === 'Completed';
  const nowIso = new Date().toISOString();
  const payload = {
    title: (taskData.title || '').trim(),
    description: taskData.description || '',
    priority: taskData.priority || 'Medium',
    status,
    dueDate: taskData.dueDate || '',
    project: taskData.project || 'General',
    tags: Array.isArray(taskData.tags) ? taskData.tags : [],
    estimatedTime: taskData.estimatedTime || '',
    assignedToUid: taskData.assignedToUid || '',
    assignedToName: taskData.assignedToName || '',
    assignedToEmail: taskData.assignedToEmail || '',
    comments: Array.isArray(taskData.comments) ? taskData.comments : [],
    activities: Array.isArray(taskData.activities)
      ? taskData.activities
      : [{ text: isCompleted ? 'Task created as Completed' : 'Task created', createdAt: nowIso }],
    workspaceId,
    createdBy: currentUser.uid,
    createdByName: currentUser.displayName || currentUser.name || 'User',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    completedAt: isCompleted ? serverTimestamp() : null,
  };

  await setDoc(taskRef, payload);
  return {
    _id: taskRef.id,
    ...payload,
    createdAt: nowIso,
    updatedAt: nowIso,
    completedAt: isCompleted ? nowIso : null,
  };
};

export const updateWorkspaceTask = async (workspaceId, taskId, updates, currentUser, previousTask = null) => {
  const firestore = requireFirestore();
  const taskRef = doc(firestore, 'workspaces', workspaceId, 'tasks', taskId);

  const activities = Array.isArray(updates.activities)
    ? updates.activities
    : [...(previousTask?.activities || [])];

  if (previousTask && updates.status && updates.status !== previousTask.status) {
    activities.push({
      text: `Status changed from ${previousTask.status} to ${updates.status}`,
      createdAt: new Date().toISOString(),
    });
  }
  if (previousTask && updates.priority && updates.priority !== previousTask.priority) {
    activities.push({
      text: `Priority changed from ${previousTask.priority} to ${updates.priority}`,
      createdAt: new Date().toISOString(),
    });
  }
  if (
    previousTask &&
    updates.assignedToUid !== undefined &&
    updates.assignedToUid !== (previousTask.assignedToUid || '')
  ) {
    activities.push({
      text: updates.assignedToUid
        ? `Assigned to ${updates.assignedToName || updates.assignedToEmail || 'Member'}`
        : 'Unassigned task',
      createdAt: new Date().toISOString(),
    });
  }

  const sanitizedUpdates = { ...updates };
  delete sanitizedUpdates._id;
  delete sanitizedUpdates.createdBy;
  delete sanitizedUpdates.createdAt;
  delete sanitizedUpdates.workspaceId;

  if (updates.status === 'Completed' && previousTask?.status !== 'Completed' && sanitizedUpdates.completedAt === undefined) {
    sanitizedUpdates.completedAt = serverTimestamp();
  } else if (updates.status && updates.status !== 'Completed' && previousTask?.status === 'Completed') {
    sanitizedUpdates.completedAt = null;
  }

  await updateDoc(taskRef, {
    ...sanitizedUpdates,
    activities,
    updatedBy: currentUser.uid,
    updatedAt: serverTimestamp(),
  });
};

export const addWorkspaceTaskComment = async (workspaceId, taskId, task, commentText, currentUser) => {
  const firestore = requireFirestore();
  const author = currentUser?.displayName || currentUser?.name || (currentUser?.email ? currentUser.email.split('@')[0] : 'User');
  const trimmed = commentText.trim();
  const newComment = {
    user: author,
    userId: currentUser.uid,
    userEmail: (currentUser?.email || '').toLowerCase(),
    text: trimmed,
    createdAt: new Date().toISOString(),
  };

  const nextComments = [...(task?.comments || []), newComment];
  const nextActivities = [
    ...(task?.activities || []),
    {
      text: `${author} commented: "${trimmed.substring(0, 30)}${trimmed.length > 30 ? '...' : ''}"`,
      createdAt: new Date().toISOString(),
    },
  ];

  await updateDoc(doc(firestore, 'workspaces', workspaceId, 'tasks', taskId), {
    comments: nextComments,
    activities: nextActivities,
    updatedBy: currentUser.uid,
    updatedAt: serverTimestamp(),
  });
};

export const deleteWorkspaceTask = async (workspaceId, taskId) => {
  const firestore = requireFirestore();
  await deleteDoc(doc(firestore, 'workspaces', workspaceId, 'tasks', taskId));
};
