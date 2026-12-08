const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const {
  WorkspaceModel,
  WorkspaceInvitationModel,
  WorkspaceTaskModel,
  WorkspaceProjectModel,
} = require('../models/WorkspaceStore');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'workspacesStore.json');

const isMongoReady = () => mongoose.connection.readyState === 1;

const readJsonStore = () => {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { workspaces: [], invitations: [], tasksByWorkspace: {}, projectsByWorkspace: {} };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    return {
      workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : [],
      invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
      tasksByWorkspace:
        parsed.tasksByWorkspace && typeof parsed.tasksByWorkspace === 'object'
          ? parsed.tasksByWorkspace
          : {},
      projectsByWorkspace:
        parsed.projectsByWorkspace && typeof parsed.projectsByWorkspace === 'object'
          ? parsed.projectsByWorkspace
          : {},
    };
  } catch {
    return { workspaces: [], invitations: [], tasksByWorkspace: {}, projectsByWorkspace: {} };
  }
};

const writeJsonStore = (store) => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist local workspace store:', err?.message || err);
  }
};

const getActor = (reqUser) => {
  const uid = String(reqUser?.uid || reqUser?.userId || '').trim();
  const email = String(reqUser?.email || '').trim().toLowerCase();
  const displayName =
    String(reqUser?.name || reqUser?.displayName || '').trim() ||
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

const findWorkspaceById = async (workspaceId) => {
  if (isMongoReady()) {
    return WorkspaceModel.findOne({ id: workspaceId }).lean();
  }
  const store = readJsonStore();
  return store.workspaces.find((w) => w.id === workspaceId) || null;
};

const listForActor = async (actor) => {
  if (isMongoReady()) {
    const queryOr = [{ ownerId: actor.uid }, { memberIds: actor.uid }];
    if (actor.email) {
      queryOr.push({ 'members.email': actor.email });
    }
    const candidateWorkspaces = await WorkspaceModel.find({ $or: queryOr }).lean();
    const myWorkspaces = candidateWorkspaces.filter((ws) => isMemberOfWorkspace(ws, actor));

    const pendingInvitations = actor.email
      ? await WorkspaceInvitationModel.find({
          status: 'pending',
          invitedEmail: actor.email,
        }).lean()
      : [];

    const myWorkspaceIds = myWorkspaces.map((w) => w.id);
    const workspaceInvites =
      myWorkspaceIds.length > 0
        ? await WorkspaceInvitationModel.find({ workspaceId: { $in: myWorkspaceIds } }).lean()
        : [];
    const invitationsByWorkspace = {};
    for (const inv of workspaceInvites) {
      if (!invitationsByWorkspace[inv.workspaceId]) {
        invitationsByWorkspace[inv.workspaceId] = [];
      }
      invitationsByWorkspace[inv.workspaceId].push(inv);
    }

    return { workspaces: myWorkspaces, pendingInvitations, invitationsByWorkspace };
  }

  const store = readJsonStore();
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
  return { workspaces: myWorkspaces, pendingInvitations, invitationsByWorkspace };
};

const saveWorkspace = async (ws) => {
  if (isMongoReady()) {
    await WorkspaceModel.findOneAndUpdate({ id: ws.id }, { $set: ws }, { upsert: true, new: true });
    return ws;
  }
  const store = readJsonStore();
  const idx = store.workspaces.findIndex((w) => w.id === ws.id);
  if (idx >= 0) store.workspaces[idx] = ws;
  else store.workspaces.push(ws);
  writeJsonStore(store);
  return ws;
};

const deleteWorkspaceAndData = async (workspaceId) => {
  if (isMongoReady()) {
    await Promise.all([
      WorkspaceModel.deleteOne({ id: workspaceId }),
      WorkspaceInvitationModel.deleteMany({ workspaceId }),
      WorkspaceTaskModel.deleteMany({ workspaceId }),
      WorkspaceProjectModel.deleteMany({ workspaceId }),
    ]);
    return;
  }
  const store = readJsonStore();
  store.workspaces = store.workspaces.filter((w) => w.id !== workspaceId);
  store.invitations = store.invitations.filter((i) => i.workspaceId !== workspaceId);
  delete store.tasksByWorkspace[workspaceId];
  delete store.projectsByWorkspace[workspaceId];
  writeJsonStore(store);
};

const getWorkspaceInvitations = async (workspaceId) => {
  if (isMongoReady()) {
    return WorkspaceInvitationModel.find({ workspaceId }).lean();
  }
  const store = readJsonStore();
  return store.invitations.filter((inv) => inv.workspaceId === workspaceId);
};

const findInvitationById = async (invitationId) => {
  if (isMongoReady()) {
    return WorkspaceInvitationModel.findOne({ id: invitationId }).lean();
  }
  const store = readJsonStore();
  return store.invitations.find((i) => i.id === invitationId) || null;
};

const saveInvitations = async (invitationsList) => {
  if (!Array.isArray(invitationsList) || invitationsList.length === 0) return;
  if (isMongoReady()) {
    await Promise.all(
      invitationsList.map((inv) =>
        WorkspaceInvitationModel.findOneAndUpdate(
          { id: inv.id },
          { $set: inv },
          { upsert: true, new: true }
        )
      )
    );
    return;
  }
  const store = readJsonStore();
  for (const inv of invitationsList) {
    const idx = store.invitations.findIndex((i) => i.id === inv.id);
    if (idx >= 0) store.invitations[idx] = inv;
    else store.invitations.push(inv);
  }
  writeJsonStore(store);
};

const renameInvitationsForWorkspace = async (workspaceId, cleanName) => {
  if (isMongoReady()) {
    await WorkspaceInvitationModel.updateMany(
      { workspaceId },
      { $set: { workspaceName: cleanName } }
    );
    return;
  }
  const store = readJsonStore();
  store.invitations = store.invitations.map((inv) =>
    inv.workspaceId === workspaceId ? { ...inv, workspaceName: cleanName } : inv
  );
  writeJsonStore(store);
};

const deleteInvitation = async (invitationId) => {
  if (isMongoReady()) {
    await WorkspaceInvitationModel.deleteOne({ id: invitationId });
    return;
  }
  const store = readJsonStore();
  store.invitations = store.invitations.filter((i) => i.id !== invitationId);
  writeJsonStore(store);
};

const getWorkspaceData = async (workspaceId) => {
  if (isMongoReady()) {
    const [tasks, projects] = await Promise.all([
      WorkspaceTaskModel.find({ workspaceId }).sort({ createdAt: -1 }).lean(),
      WorkspaceProjectModel.find({ workspaceId }).lean(),
    ]);
    return { tasks, projects };
  }
  const store = readJsonStore();
  return {
    tasks: Array.isArray(store.tasksByWorkspace[workspaceId])
      ? store.tasksByWorkspace[workspaceId]
      : [],
    projects: Array.isArray(store.projectsByWorkspace[workspaceId])
      ? store.projectsByWorkspace[workspaceId]
      : [],
  };
};

const createWorkspaceTaskRecord = async (task) => {
  if (isMongoReady()) {
    await WorkspaceTaskModel.create(task);
    return task;
  }
  const store = readJsonStore();
  if (!Array.isArray(store.tasksByWorkspace[task.workspaceId])) {
    store.tasksByWorkspace[task.workspaceId] = [];
  }
  store.tasksByWorkspace[task.workspaceId].unshift(task);
  writeJsonStore(store);
  return task;
};

const findWorkspaceTask = async (workspaceId, taskId) => {
  if (isMongoReady()) {
    return WorkspaceTaskModel.findOne({ _id: taskId, workspaceId }).lean();
  }
  const store = readJsonStore();
  const list = Array.isArray(store.tasksByWorkspace[workspaceId])
    ? store.tasksByWorkspace[workspaceId]
    : [];
  return list.find((t) => t._id === taskId) || null;
};

const saveWorkspaceTask = async (workspaceId, task) => {
  if (isMongoReady()) {
    await WorkspaceTaskModel.findOneAndUpdate(
      { _id: task._id, workspaceId },
      { $set: task },
      { upsert: true, new: true }
    );
    return task;
  }
  const store = readJsonStore();
  const list = Array.isArray(store.tasksByWorkspace[workspaceId])
    ? store.tasksByWorkspace[workspaceId]
    : [];
  const idx = list.findIndex((t) => t._id === task._id);
  if (idx >= 0) list[idx] = task;
  else list.unshift(task);
  store.tasksByWorkspace[workspaceId] = list;
  writeJsonStore(store);
  return task;
};

const deleteWorkspaceTaskRecord = async (workspaceId, taskId) => {
  if (isMongoReady()) {
    await WorkspaceTaskModel.deleteOne({ _id: taskId, workspaceId });
    return;
  }
  const store = readJsonStore();
  store.tasksByWorkspace[workspaceId] = (store.tasksByWorkspace[workspaceId] || []).filter(
    (t) => t._id !== taskId
  );
  writeJsonStore(store);
};

const saveWorkspaceProjects = async (workspaceId, projectsList) => {
  if (isMongoReady()) {
    await WorkspaceProjectModel.deleteMany({ workspaceId });
    if (Array.isArray(projectsList) && projectsList.length > 0) {
      await WorkspaceProjectModel.insertMany(
        projectsList.map((p) => ({ ...p, workspaceId }))
      );
    }
    return projectsList;
  }
  const store = readJsonStore();
  store.projectsByWorkspace[workspaceId] = projectsList;
  writeJsonStore(store);
  return projectsList;
};

module.exports = {
  getActor,
  findMemberRecord,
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
};
