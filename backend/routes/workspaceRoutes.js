const express = require('express');
const {
  getActor,
  isMemberOfWorkspace,
  isWorkspaceAdmin,
  isActiveWorkspaceAccess,
  findWorkspaceById,
  listForActor,
  saveWorkspace,
  deleteWorkspaceAndData,
  getWorkspaceInvitations,
  findInvitationById,
  saveInvitations,
  renameInvitationsForWorkspace,
  deleteInvitation,
  getWorkspaceData,
  createWorkspaceTaskRecord,
  findWorkspaceTask,
  saveWorkspaceTask,
  deleteWorkspaceTaskRecord,
  saveWorkspaceProjects,
} = require('../services/workspaceStorage');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

const MAX_SHARED_ADMINS = 1;
const MAX_SHARED_MEMBERS = 10;

router.use(authMiddleware);

const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch((err) => {
    console.error('Workspace route error:', err?.message || err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Workspace server error.' });
  });

// GET /api/workspaces - List workspaces and pending invitations for signed-in account
router.get(
  '/',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const result = await listForActor(actor);
    return res.json(result);
  })
);

// POST /api/workspaces - Create personal or shared workspace (invitees receive pending invitations)
router.post(
  '/',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const cleanName = String(req.body?.name || '').trim();
    const cleanDesc = String(req.body?.description || '').trim();
    const type = req.body?.type === 'personal' ? 'personal' : 'shared';

    if (!cleanName) {
      return res.status(400).json({ message: 'Workspace name is required.' });
    }

    const nowIso = new Date().toISOString();

    if (type === 'personal') {
      const requestedId =
        typeof req.body?.id === 'string' &&
        req.body.id.startsWith(`personal_${actor.uid}`)
          ? req.body.id.trim()
          : `personal_${actor.uid}_${Date.now()}`;

      const ws = {
        id: requestedId,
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
      await saveWorkspace(ws);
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

    const creatorName = String(
      req.body?.creatorName || actor.displayName || 'Workspace Admin'
    ).trim();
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

    await saveWorkspace(ws);
    await saveInvitations(createdInvitations);

    return res.status(201).json({ workspace: ws, invitations: createdInvitations });
  })
);

// POST /api/workspaces/:workspaceId/invitations - Admin sends invitation to email
router.post(
  '/:workspaceId/invitations',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const role = req.body?.role === 'admin' ? 'admin' : 'member';

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const ws = await findWorkspaceById(workspaceId);
    if (!ws || ws.type !== 'shared') {
      return res.status(404).json({ message: 'Shared workspace not found.' });
    }
    if (!isWorkspaceAdmin(ws, actor)) {
      return res.status(403).json({ message: 'Only the workspace Admin can add members.' });
    }
    if (role === 'admin') {
      return res.status(400).json({
        message:
          'Maximum 1 Admin is allowed per shared workspace. Add as Member first, then assign Admin after they accept.',
      });
    }
    if ((ws.members || []).some((m) => (m.email || '').toLowerCase() === cleanEmail)) {
      return res.status(400).json({ message: 'This user is already a member of the workspace.' });
    }

    const allWsInvites = await getWorkspaceInvitations(workspaceId);
    const wsInvites = allWsInvites.filter((inv) => inv.status === 'pending');
    if (wsInvites.some((inv) => inv.invitedEmail === cleanEmail)) {
      return res
        .status(400)
        .json({ message: 'A pending invitation has already been sent to this email.' });
    }

    const nonAdminMembers = (ws.members || []).filter((m) => m.role !== 'owner').length;
    const pendingMembers = wsInvites.filter((inv) => inv.role !== 'admin').length;
    if (nonAdminMembers + pendingMembers >= MAX_SHARED_MEMBERS) {
      return res.status(400).json({
        message: `Maximum of ${MAX_SHARED_MEMBERS} members allowed per shared workspace.`,
      });
    }

    const nowIso = new Date().toISOString();
    const inviterName = String(
      req.body?.invitedByName || actor.displayName || 'Workspace Admin'
    ).trim();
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

    await saveInvitations([invitation]);
    return res.status(201).json({ invitation });
  })
);

// POST /api/workspaces/invitations/:invitationId/accept
router.post(
  '/invitations/:invitationId/accept',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { invitationId } = req.params;

    const inv = await findInvitationById(invitationId);
    if (!inv) {
      return res.status(404).json({ message: 'Invitation not found.' });
    }
    if (inv.status !== 'pending') {
      return res.status(400).json({ message: `Invitation already ${inv.status}.` });
    }
    if (!actor.email || String(inv.invitedEmail || '').toLowerCase() !== actor.email) {
      return res.status(403).json({ message: 'This invitation belongs to another email account.' });
    }

    const ws = await findWorkspaceById(inv.workspaceId);
    if (!ws) {
      return res.status(404).json({ message: 'Workspace no longer exists.' });
    }

    const nowIso = new Date().toISOString();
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

    const updatedWs = {
      ...ws,
      ownerId: wantsAdmin ? actor.uid : ws.ownerId,
      memberIds: nextMemberIds,
      members: nextMembers,
      updatedAt: nowIso,
    };
    const updatedInv = {
      ...inv,
      status: 'accepted',
      acceptedByUid: actor.uid,
      updatedAt: nowIso,
    };

    await saveWorkspace(updatedWs);
    await saveInvitations([updatedInv]);
    return res.json({ workspace: updatedWs, invitation: updatedInv });
  })
);

// POST /api/workspaces/invitations/:invitationId/decline
router.post(
  '/invitations/:invitationId/decline',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { invitationId } = req.params;

    const inv = await findInvitationById(invitationId);
    if (!inv) {
      return res.status(404).json({ message: 'Invitation not found.' });
    }
    if (!actor.email || String(inv.invitedEmail || '').toLowerCase() !== actor.email) {
      return res.status(403).json({ message: 'Not authorized to deny this invitation.' });
    }

    const updatedInv = {
      ...inv,
      status: 'declined',
      updatedAt: new Date().toISOString(),
    };
    await saveInvitations([updatedInv]);
    return res.json({ invitation: updatedInv });
  })
);

// DELETE /api/workspaces/invitations/:invitationId - Admin cancels pending invitation
router.delete(
  '/invitations/:invitationId',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { invitationId } = req.params;

    const inv = await findInvitationById(invitationId);
    if (!inv) {
      return res.status(404).json({ message: 'Invitation not found.' });
    }
    const ws = await findWorkspaceById(inv.workspaceId);
    if (!ws || !isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can cancel invitations.' });
    }

    await deleteInvitation(invitationId);
    return res.json({ success: true });
  })
);

// PATCH /api/workspaces/:workspaceId - Rename / update details
router.patch(
  '/:workspaceId',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const cleanName = String(req.body?.name || '').trim();
    const cleanDesc = String(req.body?.description || '').trim();
    if (!cleanName) {
      return res.status(400).json({ message: 'Workspace name cannot be empty.' });
    }

    const ws = await findWorkspaceById(workspaceId);
    if (!ws) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }
    if (!isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can rename this workspace.' });
    }

    const nowIso = new Date().toISOString();
    const updatedWs = {
      ...ws,
      name: cleanName,
      description: cleanDesc,
      updatedAt: nowIso,
    };
    await saveWorkspace(updatedWs);
    await renameInvitationsForWorkspace(workspaceId, cleanName);
    return res.json({ workspace: updatedWs });
  })
);

// DELETE /api/workspaces/:workspaceId
router.delete(
  '/:workspaceId',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
    if (!ws) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }
    if (!isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can delete this workspace.' });
    }

    await deleteWorkspaceAndData(workspaceId);
    return res.json({ success: true });
  })
);

// PATCH /api/workspaces/:workspaceId/members/:memberUid/status
router.patch(
  '/:workspaceId/members/:memberUid/status',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId, memberUid } = req.params;
    const isActive = Boolean(req.body?.isActive);

    const ws = await findWorkspaceById(workspaceId);
    if (!ws) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }
    if (!isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can activate or deactivate members.' });
    }
    if (memberUid === ws.ownerId) {
      return res.status(400).json({ message: 'The workspace Admin cannot be deactivated.' });
    }

    const nextStatus = isActive ? 'active' : 'deactivated';
    const updatedWs = {
      ...ws,
      members: (ws.members || []).map((m) =>
        m.uid === memberUid ? { ...m, status: nextStatus } : m
      ),
      updatedAt: new Date().toISOString(),
    };
    await saveWorkspace(updatedWs);
    return res.json({ workspace: updatedWs });
  })
);

// POST /api/workspaces/:workspaceId/transfer-admin
router.post(
  '/:workspaceId/transfer-admin',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const newOwnerUid = String(req.body?.newOwnerUid || '').trim();

    const ws = await findWorkspaceById(workspaceId);
    if (!ws) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }
    if (!isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can assign a new Admin.' });
    }
    if (
      !newOwnerUid ||
      newOwnerUid === ws.ownerId ||
      !(ws.members || []).some((m) => m.uid === newOwnerUid)
    ) {
      return res.status(400).json({ message: 'Select a valid member to make Admin.' });
    }

    const oldOwnerUid = ws.ownerId;
    const updatedWs = {
      ...ws,
      ownerId: newOwnerUid,
      members: (ws.members || []).map((m) => {
        if (m.uid === newOwnerUid) return { ...m, role: 'owner', status: 'active' };
        if (m.uid === oldOwnerUid) return { ...m, role: 'member' };
        return m;
      }),
      updatedAt: new Date().toISOString(),
    };
    await saveWorkspace(updatedWs);
    return res.json({ workspace: updatedWs });
  })
);

// DELETE /api/workspaces/:workspaceId/members/:memberUid (remove by Admin or self-leave)
router.delete(
  '/:workspaceId/members/:memberUid',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId, memberUid } = req.params;

    const ws = await findWorkspaceById(workspaceId);
    if (!ws) {
      return res.status(404).json({ message: 'Workspace not found.' });
    }
    const isSelf = memberUid === actor.uid;
    if (!isSelf && !isWorkspaceAdmin(ws, actor)) {
      return res.status(403).json({ message: 'Only the workspace Admin can remove members.' });
    }
    if (memberUid === ws.ownerId) {
      return res
        .status(400)
        .json({ message: 'Assign another Admin before leaving or removing the Admin.' });
    }

    const nextMembers = (ws.members || []).filter((m) => m.uid !== memberUid);
    const updatedWs = {
      ...ws,
      members: nextMembers,
      memberIds: nextMembers.map((m) => m.uid),
      updatedAt: new Date().toISOString(),
    };
    await saveWorkspace(updatedWs);
    return res.json({ workspace: updatedWs });
  })
);

// GET /api/workspaces/:workspaceId/data - Tasks & projects for an active member
router.get(
  '/:workspaceId/data',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
    if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
      return res.status(403).json({ message: 'No active access to this workspace.' });
    }

    const data = await getWorkspaceData(workspaceId);
    return res.json(data);
  })
);

router.post(
  '/:workspaceId/tasks',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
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

    await createWorkspaceTaskRecord(task);
    return res.status(201).json(task);
  })
);

router.put(
  '/:workspaceId/tasks/:taskId',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId, taskId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
    if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
      return res.status(403).json({ message: 'No active access to this workspace.' });
    }

    const existing = await findWorkspaceTask(workspaceId, taskId);
    if (!existing) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    const updates = req.body || {};
    const nowIso = new Date().toISOString();
    const nextActivities = Array.isArray(updates.activities)
      ? updates.activities
      : [...(existing.activities || [])];
    if (updates.status && updates.status !== existing.status) {
      nextActivities.push({
        text: `Status changed from ${existing.status} to ${updates.status}`,
        createdAt: nowIso,
      });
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
    } else if (
      updates.status &&
      updates.status !== 'Completed' &&
      existing.status === 'Completed'
    ) {
      nextCompletedAt = null;
    }

    const updatedTask = {
      ...existing,
      ...updates,
      _id: existing._id,
      workspaceId,
      activities: nextActivities,
      completedAt: nextCompletedAt,
      updatedAt: nowIso,
    };
    await saveWorkspaceTask(workspaceId, updatedTask);
    return res.json(updatedTask);
  })
);

router.post(
  '/:workspaceId/tasks/:taskId/comments',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId, taskId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
    if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
      return res.status(403).json({ message: 'No active access to this workspace.' });
    }

    const existing = await findWorkspaceTask(workspaceId, taskId);
    if (!existing) {
      return res.status(404).json({ message: 'Task not found.' });
    }
    const text = String(req.body?.text || '').trim();
    const author = String(req.body?.user || actor.displayName).trim();
    const nowIso = new Date().toISOString();

    const updatedTask = {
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
        {
          text: `${author} commented: "${text.substring(0, 30)}${text.length > 30 ? '...' : ''}"`,
          createdAt: nowIso,
        },
      ],
      updatedAt: nowIso,
    };
    await saveWorkspaceTask(workspaceId, updatedTask);
    return res.json(updatedTask);
  })
);

router.delete(
  '/:workspaceId/tasks/:taskId',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId, taskId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
    if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
      return res.status(403).json({ message: 'No active access to this workspace.' });
    }
    if (ws.type === 'shared' && !isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can delete tasks in a shared workspace.' });
    }

    await deleteWorkspaceTaskRecord(workspaceId, taskId);
    return res.json({ success: true });
  })
);

router.post(
  '/:workspaceId/projects',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
    if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
      return res.status(403).json({ message: 'No active access to this workspace.' });
    }
    if (ws.type === 'shared' && !isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can manage projects in a shared workspace.' });
    }
    const data = await getWorkspaceData(workspaceId);
    const cleanName = String(req.body?.name || '').trim();
    const filtered = (data.projects || []).filter((p) => !(p.hidden && p.name === cleanName));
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
    await saveWorkspaceProjects(workspaceId, filtered);
    return res.status(201).json({ projects: filtered });
  })
);

router.delete(
  '/:workspaceId/projects',
  wrap(async (req, res) => {
    const actor = getActor(req.user);
    const { workspaceId } = req.params;
    const ws = await findWorkspaceById(workspaceId);
    if (!ws || !isActiveWorkspaceAccess(ws, actor)) {
      return res.status(403).json({ message: 'No active access to this workspace.' });
    }
    if (ws.type === 'shared' && !isWorkspaceAdmin(ws, actor)) {
      return res
        .status(403)
        .json({ message: 'Only the workspace Admin can manage projects in a shared workspace.' });
    }
    const { projectId, projectName } = req.body || {};
    const data = await getWorkspaceData(workspaceId);
    const projects = (data.projects || []).filter(
      (p) => p.id !== projectId && !(!p.hidden && p.name === projectName)
    );
    const starterNames = ['Website Redesign', 'Mobile App', 'API Platform', 'General'];
    if (
      starterNames.includes(projectName) &&
      !projects.some((p) => p.hidden && p.name === projectName)
    ) {
      projects.push({
        id: `hidden_${String(projectName).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        workspaceId,
        name: projectName,
        hidden: true,
      });
    }
    await saveWorkspaceProjects(workspaceId, projects);
    return res.json({ projects });
  })
);

module.exports = router;
