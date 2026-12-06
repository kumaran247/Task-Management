const express = require('express');
const fs = require('fs');
const path = require('path');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

const MAX_SHARED_ADMINS = 1;
const MAX_SHARED_MEMBERS = 10;

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'workspacesStore.json');

const readStore = () => {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { workspaces: [], invitations: [], tasksByWorkspace: {}, projectsByWorkspace: {} };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    return {
      workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : [],
      invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
      tasksByWorkspace: parsed.tasksByWorkspace && typeof parsed.tasksByWorkspace === 'object' ? parsed.tasksByWorkspace : {},
      projectsByWorkspace: parsed.projectsByWorkspace && typeof parsed.projectsByWorkspace === 'object' ? parsed.projectsByWorkspace : {},
    };
  } catch {
    return { workspaces: [], invitations: [], tasksByWorkspace: {}, projectsByWorkspace: {} };
  }
};

const writeStore = (store) => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist workspace store:', err?.message || err);
  }
};

const getActor = (req) => {
  const uid = String(req.user?.uid || req.user?.userId || '').trim();
  const email = String(req.user?.email || '').trim().toLowerCase();
  const displayName =
    String(req.user?.name || req.user?.displayName || '').trim() ||
    (email ? email.split('@')[0] : 'User');
  return { uid, email, displayName };
};

const findMemberRecord = (ws, actor) => {
  if (!ws || !Array.isArray(ws.members)) return null;
  return (
    ws.members.find(
      (m) =>
        (actor.uid && m.uid === actor.uid) ||
        (actor.email && (m.email || '').toLowerCase() === actor.email)
    ) || null
  );
};

const isMemberOfWorkspace = (ws, actor) => {
  if (!ws) return false;
  if (ws.type === 'personal') {
    return ws.ownerId === actor.uid;
  }
  if (ws.ownerId === actor.uid) return true;
  if (Array.isArray(ws.memberIds) && ws.memberIds.includes(actor.uid)) return true;
  return Boolean(findMemberRecord(ws, actor));
};

const isWorkspaceAdmin = (ws, actor) => {
  if (!ws) return false;
  if (ws.ownerId === actor.uid) return true;
  const member = findMemberRecord(ws, actor);
  return Boolean(member && member.role === 'owner');
};

const isActiveWorkspaceAccess = (ws, actor) => {
  if (!isMemberOfWorkspace(ws, actor)) return false;
  const member = findMemberRecord(ws, actor);
  if (member && member.status === 'deactivated') return false;
  return true;
};

router.use(authMiddleware);

// GET /api/workspaces - List workspaces and pending invitations for signed-in account
router.get('/', (req, res) => {
  const actor = getActor(req);
  const store = readStore();

  const myWorkspaces = store.workspaces.filter((ws) => isMemberOfWorkspace(ws, actor));
  const pendingInvitations = actor.email
    ? store.invitations.filter(
        (inv) =>
          inv.status === 'pending' &&
          String(inv.invitedEmail || '').toLowerCase() === actor.email
      )
    : [];

  const myWorkspaceIds = new Set(myWorkspaces.map((w) => w.id));
  const invitationsByWorkspace = {};
  for (const inv of store.invitations) {
    if (myWorkspaceIds.has(inv.workspaceId)) {
      if (!invitationsByWorkspace[inv.workspaceId]) {
        invitationsByWorkspace[inv.workspaceId] = [];
      }
      invitationsByWorkspace[inv.workspaceId].push(inv);
    }
  }

  return res.json({
    workspaces: myWorkspaces,
    pendingInvitations,
    invitationsByWorkspace,
  });
});

// POST /api/workspaces - Create personal or shared workspace (invitees receive pending invitations)
router.post('/', (req, res) => {
  const actor = getActor(req);
  const cleanName = String(req.body?.name || '').trim();
  const cleanDesc = String(req.body?.description || '').trim();
  const type = req.body?.type === 'personal' ? 'personal' : 'shared';

  if (!cleanName) {
    return res.status(400).json({ message: 'Workspace name is required.' });
  }

  const nowIso = new Date().toISOString();
  const store = readStore();

  if (type === 'personal') {
    const ws = {
      id: `personal_${actor.uid}_${Date.now()}`,
      name: cleanName,
      description: cleanDesc || 'Private personal workspace.',
      type: 'personal',
      ownerId: actor.uid,
      memberIds: [actor.uid],
      members: [
        {
          uid: actor.uid,
          email: actor.email,
          displayName: actor.displayName,
          photoURL: '',
          role: 'owner',
          status: 'active',
          joinedAt: nowIso,
        },
      ],
      createdBy: actor.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.workspaces.push(ws);
    writeStore(store);
    return res.status(201).json({ workspace: ws, invitations: [] });
  }

  const rawInvitees = Array.isArray(req.body?.invitees) ? req.body.invitees : [];
  const cleanedInvitees = [];
  const seenEmails = new Set(actor.email ? [actor.email] : []);

  for (const inv of rawInvitees) {
    const email = String(inv?.email || '').trim().toLowerCase();
    const role = inv?.role === 'admin' ? 'admin' : 'member';
    if (!email || !email.includes('@') || seenEmails.has(email)) continue;
    seenEmails.add(email);
    cleanedInvitees.push({ email, role });
  }

  const adminInvitees = cleanedInvitees.filter((i) => i.role === 'admin');
  if (adminInvitees.length > MAX_SHARED_ADMINS) {
    return res.status(400).json({
      message: `Maximum ${MAX_SHARED_ADMINS} Admin is allowed per shared workspace.`,
    });
  }
  const hasInvitedAdmin = adminInvitees.length > 0;
  const nonAdminCount =
    cleanedInvitees.filter((i) => i.role !== 'admin').length + (hasInvitedAdmin ? 1 : 0);
  if (nonAdminCount > MAX_SHARED_MEMBERS) {
    return res.status(400).json({
      message: `Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`,
    });
  }

  const creatorName = String(req.body?.creatorName || actor.displayName || 'Workspace Admin').trim();
  const wsId = `shared_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ws = {
    id: wsId,
    name: cleanName,
    description: cleanDesc,
    type: 'shared',
    ownerId: actor.uid,
    memberIds: [actor.uid],
    members: [
      {
        uid: actor.uid,
        email: actor.email,
        displayName: creatorName,
        photoURL: String(req.body?.creatorPhotoURL || ''),
        role: 'owner',
        status: 'active',
        joinedAt: nowIso,
      },
    ],
    createdBy: actor.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const createdInvitations = cleanedInvitees.map((inv, idx) => ({
    id: `inv_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    workspaceId: wsId,
    workspaceName: cleanName,
    workspaceType: 'shared',
    invitedEmail: inv.email,
    invitedByUid: actor.uid,
    invitedByName: creatorName,
    invitedByEmail: actor.email,
    role: inv.role,
    status: 'pending',
    acceptedByUid: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));

  store.workspaces.push(ws);
  store.invitations.push(...createdInvitations);
  writeStore(store);

  return res.status(201).json({ workspace: ws, invitations: createdInvitations });
});

// POST /api/workspaces/:workspaceId/invitations - Admin sends invitation to email
router.post('/:workspaceId/invitations', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const role = req.body?.role === 'admin' ? 'admin' : 'member';

  if (!cleanEmail || !cleanEmail.includes('@')) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }

  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || ws.type !== 'shared') {
    return res.status(404).json({ message: 'Shared workspace not found.' });
  }
  if (!isWorkspaceAdmin(ws, actor)) {
    return res.status(403).json({ message: 'Only the workspace Admin can add members.' });
  }
  if (role === 'admin') {
    return res.status(400).json({
      message: 'Maximum 1 Admin is allowed per shared workspace. Add as Member first, then assign Admin after they accept.',
    });
  }
  if (ws.members.some((m) => (m.email || '').toLowerCase() === cleanEmail)) {
    return res.status(400).json({ message: 'This user is already a member of the workspace.' });
  }

  const wsInvites = store.invitations.filter(
    (inv) => inv.workspaceId === workspaceId && inv.status === 'pending'
  );
  if (wsInvites.some((inv) => inv.invitedEmail === cleanEmail)) {
    return res.status(400).json({ message: 'A pending invitation has already been sent to this email.' });
  }

  const nonAdminMembers = ws.members.filter((m) => m.role !== 'owner').length;
  const pendingMembers = wsInvites.filter((inv) => inv.role !== 'admin').length;
  if (nonAdminMembers + pendingMembers >= MAX_SHARED_MEMBERS) {
    return res.status(400).json({
      message: `Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`,
    });
  }

  const nowIso = new Date().toISOString();
  const inviterName = String(req.body?.invitedByName || actor.displayName || 'Workspace Admin').trim();
  const invitation = {
    id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    workspaceId,
    workspaceName: ws.name,
    workspaceType: 'shared',
    invitedEmail: cleanEmail,
    invitedByUid: actor.uid,
    invitedByName: inviterName,
    invitedByEmail: actor.email,
    role: 'member',
    status: 'pending',
    acceptedByUid: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.invitations.push(invitation);
  writeStore(store);

  return res.status(201).json({ invitation });
});

// POST /api/workspaces/invitations/:invitationId/accept
router.post('/invitations/:invitationId/accept', (req, res) => {
  const actor = getActor(req);
  const { invitationId } = req.params;
  const store = readStore();

  const invIndex = store.invitations.findIndex((i) => i.id === invitationId);
  if (invIndex === -1) {
    return res.status(404).json({ message: 'Invitation not found.' });
  }
  const inv = store.invitations[invIndex];
  if (inv.status !== 'pending') {
    return res.status(400).json({ message: `Invitation already ${inv.status}.` });
  }
  if (!actor.email || String(inv.invitedEmail || '').toLowerCase() !== actor.email) {
    return res.status(403).json({ message: 'This invitation belongs to another email account.' });
  }

  const wsIndex = store.workspaces.findIndex((w) => w.id === inv.workspaceId);
  if (wsIndex === -1) {
    return res.status(404).json({ message: 'Workspace no longer exists.' });
  }

  const nowIso = new Date().toISOString();
  const ws = store.workspaces[wsIndex];
  const wantsAdmin = inv.role === 'admin';
  const acceptedName = String(req.body?.displayName || actor.displayName || 'User').trim();
  const acceptedPhoto = String(req.body?.photoURL || '');

  let nextMembers = Array.isArray(ws.members) ? [...ws.members] : [];
  if (wantsAdmin) {
    nextMembers = nextMembers.map((m) => (m.role === 'owner' ? { ...m, role: 'member' } : m));
  }

  const existingMemberIdx = nextMembers.findIndex(
    (m) => m.uid === actor.uid || (actor.email && (m.email || '').toLowerCase() === actor.email)
  );
  const newMemberEntry = {
    uid: actor.uid,
    email: actor.email,
    displayName: acceptedName,
    photoURL: acceptedPhoto,
    role: wantsAdmin ? 'owner' : 'member',
    status: 'active',
    invitationId: inv.id,
    addedBy: inv.invitedByUid,
    joinedAt: nowIso,
  };
  if (existingMemberIdx >= 0) {
    nextMembers[existingMemberIdx] = newMemberEntry;
  } else {
    nextMembers.push(newMemberEntry);
  }

  const nextMemberIds = Array.from(
    new Set([...(Array.isArray(ws.memberIds) ? ws.memberIds : []), actor.uid])
  );

  store.workspaces[wsIndex] = {
    ...ws,
    ownerId: wantsAdmin ? actor.uid : ws.ownerId,
    memberIds: nextMemberIds,
    members: nextMembers,
    updatedAt: nowIso,
  };

  store.invitations[invIndex] = {
    ...inv,
    status: 'accepted',
    acceptedByUid: actor.uid,
    updatedAt: nowIso,
  };

  writeStore(store);
  return res.json({ workspace: store.workspaces[wsIndex], invitation: store.invitations[invIndex] });
});

// POST /api/workspaces/invitations/:invitationId/decline
router.post('/invitations/:invitationId/decline', (req, res) => {
  const actor = getActor(req);
  const { invitationId } = req.params;
  const store = readStore();

  const invIndex = store.invitations.findIndex((i) => i.id === invitationId);
  if (invIndex === -1) {
    return res.status(404).json({ message: 'Invitation not found.' });
  }
  const inv = store.invitations[invIndex];
  if (!actor.email || String(inv.invitedEmail || '').toLowerCase() !== actor.email) {
    return res.status(403).json({ message: 'Not authorized to deny this invitation.' });
  }

  store.invitations[invIndex] = {
    ...inv,
    status: 'declined',
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  return res.json({ invitation: store.invitations[invIndex] });
});

// DELETE /api/workspaces/invitations/:invitationId - Admin cancels pending invitation
router.delete('/invitations/:invitationId', (req, res) => {
  const actor = getActor(req);
  const { invitationId } = req.params;
  const store = readStore();

  const inv = store.invitations.find((i) => i.id === invitationId);
  if (!inv) {
    return res.status(404).json({ message: 'Invitation not found.' });
  }
  const ws = store.workspaces.find((w) => w.id === inv.workspaceId);
  if (!ws || !isWorkspaceAdmin(ws, actor)) {
    return res.status(403).json({ message: 'Only the workspace Admin can cancel invitations.' });
  }

  store.invitations = store.invitations.filter((i) => i.id !== invitationId);
  writeStore(store);
  return res.json({ success: true });
});

// PATCH /api/workspaces/:workspaceId - Rename / update details
router.patch('/:workspaceId', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const cleanName = String(req.body?.name || '').trim();
  const cleanDesc = String(req.body?.description || '').trim();
  if (!cleanName) {
    return res.status(400).json({ message: 'Workspace name cannot be empty.' });
  }

  const store = readStore();
  const idx = store.workspaces.findIndex((w) => w.id === workspaceId);
  if (idx === -1) {
    return res.status(404).json({ message: 'Workspace not found.' });
  }
  if (!isWorkspaceAdmin(store.workspaces[idx], actor)) {
    return res.status(403).json({ message: 'Only the workspace Admin can rename this workspace.' });
  }

  const nowIso = new Date().toISOString();
  store.workspaces[idx] = {
    ...store.workspaces[idx],
    name: cleanName,
    description: cleanDesc,
    updatedAt: nowIso,
  };
  store.invitations = store.invitations.map((inv) =>
    inv.workspaceId === workspaceId ? { ...inv, workspaceName: cleanName } : inv
  );
  writeStore(store);
  return res.json({ workspace: store.workspaces[idx] });
});

// DELETE /api/workspaces/:workspaceId
router.delete('/:workspaceId', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws) {
    return res.status(404).json({ message: 'Workspace not found.' });
  }
  if (!isWorkspaceAdmin(ws, actor)) {
    return res.status(403).json({ message: 'Only the workspace Admin can delete this workspace.' });
  }

  store.workspaces = store.workspaces.filter((w) => w.id !== workspaceId);
  store.invitations = store.invitations.filter((i) => i.workspaceId !== workspaceId);
  delete store.tasksByWorkspace[workspaceId];
  delete store.projectsByWorkspace[workspaceId];
  writeStore(store);
  return res.json({ success: true });
});

// PATCH /api/workspaces/:workspaceId/members/:memberUid/status
router.patch('/:workspaceId/members/:memberUid/status', (req, res) => {
  const actor = getActor(req);
  const { workspaceId, memberUid } = req.params;
  const isActive = Boolean(req.body?.isActive);
  const store = readStore();

  const idx = store.workspaces.findIndex((w) => w.id === workspaceId);
  if (idx === -1) {
    return res.status(404).json({ message: 'Workspace not found.' });
  }
  const ws = store.workspaces[idx];
  if (!isWorkspaceAdmin(ws, actor)) {
    return res.status(403).json({ message: 'Only the workspace Admin can activate or deactivate members.' });
  }
  if (memberUid === ws.ownerId) {
    return res.status(400).json({ message: 'The workspace Admin cannot be deactivated.' });
  }

  const nextStatus = isActive ? 'active' : 'deactivated';
  store.workspaces[idx] = {
    ...ws,
    members: ws.members.map((m) => (m.uid === memberUid ? { ...m, status: nextStatus } : m)),
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  return res.json({ workspace: store.workspaces[idx] });
});

// POST /api/workspaces/:workspaceId/transfer-admin
router.post('/:workspaceId/transfer-admin', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const newOwnerUid = String(req.body?.newOwnerUid || '').trim();
  const store = readStore();

  const idx = store.workspaces.findIndex((w) => w.id === workspaceId);
  if (idx === -1) {
    return res.status(404).json({ message: 'Workspace not found.' });
  }
  const ws = store.workspaces[idx];
  if (!isWorkspaceAdmin(ws, actor)) {
    return res.status(403).json({ message: 'Only the workspace Admin can assign a new Admin.' });
  }
  if (!newOwnerUid || newOwnerUid === ws.ownerId || !ws.members.some((m) => m.uid === newOwnerUid)) {
    return res.status(400).json({ message: 'Select a valid member to make Admin.' });
  }

  const oldOwnerUid = ws.ownerId;
  store.workspaces[idx] = {
    ...ws,
    ownerId: newOwnerUid,
    members: ws.members.map((m) => {
      if (m.uid === newOwnerUid) return { ...m, role: 'owner', status: 'active' };
      if (m.uid === oldOwnerUid) return { ...m, role: 'member' };
      return m;
    }),
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  return res.json({ workspace: store.workspaces[idx] });
});

// DELETE /api/workspaces/:workspaceId/members/:memberUid (remove by Admin or self-leave)
router.delete('/:workspaceId/members/:memberUid', (req, res) => {
  const actor = getActor(req);
  const { workspaceId, memberUid } = req.params;
  const store = readStore();

  const idx = store.workspaces.findIndex((w) => w.id === workspaceId);
  if (idx === -1) {
    return res.status(404).json({ message: 'Workspace not found.' });
  }
  const ws = store.workspaces[idx];
  const isSelf = memberUid === actor.uid;
  if (!isSelf && !isWorkspaceAdmin(ws, actor)) {
    return res.status(403).json({ message: 'Only the workspace Admin can remove members.' });
  }
  if (memberUid === ws.ownerId) {
    return res.status(400).json({ message: 'Assign another Admin before leaving or removing the Admin.' });
  }

  const nextMembers = ws.members.filter((m) => m.uid !== memberUid);
  store.workspaces[idx] = {
    ...ws,
    members: nextMembers,
    memberIds: nextMembers.map((m) => m.uid),
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  return res.json({ workspace: store.workspaces[idx] });
});

// GET /api/workspaces/:workspaceId/data - Tasks & projects for an active member
router.get('/:workspaceId/data', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
    return res.status(403).json({ message: 'No active access to this workspace.' });
  }

  return res.json({
    tasks: Array.isArray(store.tasksByWorkspace[workspaceId]) ? store.tasksByWorkspace[workspaceId] : [],
    projects: Array.isArray(store.projectsByWorkspace[workspaceId]) ? store.projectsByWorkspace[workspaceId] : [],
  });
});

router.post('/:workspaceId/tasks', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
    return res.status(403).json({ message: 'No active access to this workspace.' });
  }

  const nowIso = new Date().toISOString();
  const taskData = req.body || {};
  const isCompleted = (taskData.status || 'Pending') === 'Completed';
  const task = {
    _id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...taskData,
    workspaceId,
    createdBy: actor.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
    completedAt: isCompleted ? nowIso : null,
    activities: Array.isArray(taskData.activities)
      ? taskData.activities
      : [{ text: isCompleted ? 'Task created as Completed' : 'Task created', createdAt: nowIso }],
  };
  if (!Array.isArray(store.tasksByWorkspace[workspaceId])) {
    store.tasksByWorkspace[workspaceId] = [];
  }
  store.tasksByWorkspace[workspaceId].unshift(task);
  writeStore(store);
  return res.status(201).json(task);
});

router.put('/:workspaceId/tasks/:taskId', (req, res) => {
  const actor = getActor(req);
  const { workspaceId, taskId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
    return res.status(403).json({ message: 'No active access to this workspace.' });
  }

  const updates = req.body || {};
  const nowIso = new Date().toISOString();
  const list = Array.isArray(store.tasksByWorkspace[workspaceId]) ? store.tasksByWorkspace[workspaceId] : [];
  const idx = list.findIndex((t) => t._id === taskId);
  if (idx === -1) {
    return res.status(404).json({ message: 'Task not found.' });
  }
  const existing = list[idx];
  const nextActivities = Array.isArray(updates.activities)
    ? updates.activities
    : [...(existing.activities || [])];
  if (updates.status && updates.status !== existing.status) {
    nextActivities.push({ text: `Status changed from ${existing.status} to ${updates.status}`, createdAt: nowIso });
  }
  if (
    updates.assignedToUid !== undefined &&
    updates.assignedToUid !== (existing.assignedToUid || '')
  ) {
    nextActivities.push({
      text: updates.assignedToUid
        ? `Assigned to ${updates.assignedToName || updates.assignedToEmail || 'Member'}`
        : 'Unassigned task',
      createdAt: nowIso,
    });
  }
  let nextCompletedAt = existing.completedAt || null;
  if (updates.status === 'Completed' && existing.status !== 'Completed') {
    nextCompletedAt = updates.completedAt || nowIso;
  } else if (updates.status && updates.status !== 'Completed' && existing.status === 'Completed') {
    nextCompletedAt = null;
  }

  list[idx] = {
    ...existing,
    ...updates,
    activities: nextActivities,
    completedAt: nextCompletedAt,
    updatedAt: nowIso,
  };
  store.tasksByWorkspace[workspaceId] = list;
  writeStore(store);
  return res.json(list[idx]);
});

router.post('/:workspaceId/tasks/:taskId/comments', (req, res) => {
  const actor = getActor(req);
  const { workspaceId, taskId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
    return res.status(403).json({ message: 'No active access to this workspace.' });
  }

  const list = Array.isArray(store.tasksByWorkspace[workspaceId]) ? store.tasksByWorkspace[workspaceId] : [];
  const idx = list.findIndex((t) => t._id === taskId);
  if (idx === -1) {
    return res.status(404).json({ message: 'Task not found.' });
  }
  const text = String(req.body?.text || '').trim();
  const author = String(req.body?.user || actor.displayName).trim();
  const nowIso = new Date().toISOString();
  const existing = list[idx];
  list[idx] = {
    ...existing,
    comments: [
      ...(existing.comments || []),
      {
        user: author,
        userId: actor.uid,
        userEmail: actor.email,
        text,
        createdAt: nowIso,
      },
    ],
    activities: [
      ...(existing.activities || []),
      { text: `${author} commented: "${text.substring(0, 30)}${text.length > 30 ? '...' : ''}"`, createdAt: nowIso },
    ],
    updatedAt: nowIso,
  };
  store.tasksByWorkspace[workspaceId] = list;
  writeStore(store);
  return res.json(list[idx]);
});

router.delete('/:workspaceId/tasks/:taskId', (req, res) => {
  const actor = getActor(req);
  const { workspaceId, taskId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
    return res.status(403).json({ message: 'No active access to this workspace.' });
  }

  store.tasksByWorkspace[workspaceId] = (store.tasksByWorkspace[workspaceId] || []).filter(
    (t) => t._id !== taskId
  );
  writeStore(store);
  return res.json({ success: true });
});

router.post('/:workspaceId/projects', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
    return res.status(403).json({ message: 'No active access to this workspace.' });
  }
  const projects = Array.isArray(store.projectsByWorkspace[workspaceId])
    ? [...store.projectsByWorkspace[workspaceId]]
    : [];
  const cleanName = String(req.body?.name || '').trim();
  const filtered = projects.filter((p) => !(p.hidden && p.name === cleanName));
  if (!filtered.some((p) => !p.hidden && p.name === cleanName)) {
    filtered.push({
      id: `proj-${Date.now()}`,
      workspaceId,
      name: cleanName,
      icon: req.body?.icon || '💼',
      color: req.body?.color || 'from-amber-600 to-[#E44332]',
      description: req.body?.description || 'Custom workspace project.',
    });
  }
  store.projectsByWorkspace[workspaceId] = filtered;
  writeStore(store);
  return res.status(201).json({ projects: filtered });
});

router.delete('/:workspaceId/projects', (req, res) => {
  const actor = getActor(req);
  const { workspaceId } = req.params;
  const store = readStore();
  const ws = store.workspaces.find((w) => w.id === workspaceId);
  if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
    return res.status(403).json({ message: 'No active access to this workspace.' });
  }
  const { projectId, projectName } = req.body || {};
  let projects = Array.isArray(store.projectsByWorkspace[workspaceId])
    ? store.projectsByWorkspace[workspaceId].filter(
        (p) => p.id !== projectId && !(!p.hidden && p.name === projectName)
      )
    : [];
  const starterNames = ['Website Redesign', 'Mobile App', 'API Platform', 'General'];
  if (starterNames.includes(projectName) && !projects.some((p) => p.hidden && p.name === projectName)) {
    projects.push({
      id: `hidden_${String(projectName).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      workspaceId,
      name: projectName,
      hidden: true,
    });
  }
  store.projectsByWorkspace[workspaceId] = projects;
  writeStore(store);
  return res.json({ projects });
});

module.exports = router;
