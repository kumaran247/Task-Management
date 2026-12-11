const mongoose = require('mongoose');
const Task = require('../models/Task');

const ensureDbConnected = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      code: 'DATABASE_UNAVAILABLE',
      message: 'Task database is currently unavailable.',
    });
    return false;
  }
  return true;
};

const ensureValidTaskId = (id, res) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ code: 'INVALID_ID', message: 'Invalid task ID.' });
    return false;
  }
  return true;
};

const getActorUid = (req) => String(req.user?.uid || req.user?.userId || '').trim();

const buildUserOwnershipMatch = (req) => {
  const uid = getActorUid(req);
  if (mongoose.Types.ObjectId.isValid(uid)) {
    return { $in: [uid, new mongoose.Types.ObjectId(uid)] };
  }
  return uid;
};

const buildStorageUserId = (req) => {
  const uid = getActorUid(req);
  if (mongoose.Types.ObjectId.isValid(uid)) {
    return new mongoose.Types.ObjectId(uid);
  }
  return uid;
};

const handleTaskError = (error, res) => {
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    const firstMsg = error?.errors ? Object.values(error.errors)[0]?.message : error?.message;
    return res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: firstMsg || 'Invalid task data.',
    });
  }
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
};

// Get All Tasks with extended filters
const getAllTasks = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;
    const { status, priority, project, tag, search, workspaceId } = req.query;
    const actorUid = getActorUid(req);
    const defaultPersonalId = `personal_${actorUid}`;
    const andClauses = [{ userId: buildUserOwnershipMatch(req) }];

    if (workspaceId && workspaceId !== defaultPersonalId) {
      andClauses.push({ workspaceId: String(workspaceId).trim() });
    } else {
      andClauses.push({
        $or: [
          { workspaceId: '' },
          { workspaceId: { $exists: false } },
          { workspaceId: defaultPersonalId },
        ],
      });
    }

    if (status && status !== 'All') andClauses.push({ status });
    if (priority && priority !== 'All') andClauses.push({ priority });
    if (project && project !== 'All') andClauses.push({ project });
    if (tag && tag !== 'All') andClauses.push({ tags: tag });

    if (search) {
      const safeSearch = String(search).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (safeSearch) {
        andClauses.push({
          $or: [
            { title: { $regex: safeSearch, $options: 'i' } },
            { description: { $regex: safeSearch, $options: 'i' } },
            { project: { $regex: safeSearch, $options: 'i' } },
            { tags: { $in: [new RegExp(safeSearch, 'i')] } },
          ],
        });
      }
    }

    const filter = andClauses.length === 1 ? andClauses[0] : { $and: andClauses };
    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
  }
};

// Get Single Task
const getTaskById = async (req, res) => {
  try {
    if (!ensureDbConnected(res) || !ensureValidTaskId(req.params.id, res)) return;
    const task = await Task.findOne({ _id: req.params.id, userId: buildUserOwnershipMatch(req) });

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    res.json(task);
  } catch (error) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
  }
};

// Create Task
const createTask = async (req, res) => {
  try {
    if (!ensureDbConnected(res)) return;
    const { title, description, priority, dueDate, project, tags, estimatedTime, status, workspaceId } = req.body;

    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Task title is required.' });
    }

    const actorUid = getActorUid(req);
    const defaultPersonalId = `personal_${actorUid}`;
    const cleanWorkspaceId = typeof workspaceId === 'string' && workspaceId.trim()
      ? workspaceId.trim()
      : defaultPersonalId;

    const isCompleted = (status || 'Pending') === 'Completed';
    const initialActivities = [{
      text: isCompleted ? 'Task created as Completed' : 'Task created',
      createdAt: new Date()
    }];

    const task = await Task.create({
      title: cleanTitle,
      description: description || '',
      priority: priority || 'Medium',
      status: status || 'Pending',
      dueDate: dueDate || null,
      project: project || 'General',
      tags: tags || [],
      estimatedTime: estimatedTime || '',
      comments: [],
      activities: initialActivities,
      userId: buildStorageUserId(req),
      workspaceId: cleanWorkspaceId,
    });

    res.status(201).json(task);
  } catch (error) {
    handleTaskError(error, res);
  }
};

// Update Task
const updateTask = async (req, res) => {
  try {
    if (!ensureDbConnected(res) || !ensureValidTaskId(req.params.id, res)) return;
    const ownerMatch = buildUserOwnershipMatch(req);
    const existingTask = await Task.findOne({ _id: req.params.id, userId: ownerMatch });
    if (!existingTask) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const { title, description, status, priority, dueDate, project, tags, estimatedTime } = req.body;

    const newActivities = [...(existingTask.activities || [])];
    if (status && status !== existingTask.status) {
      newActivities.push({
        text: `Status changed from ${existingTask.status} to ${status}`,
        createdAt: new Date()
      });
    }
    if (priority && priority !== existingTask.priority) {
      newActivities.push({
        text: `Priority changed from ${existingTask.priority} to ${priority}`,
        createdAt: new Date()
      });
    }

    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, userId: ownerMatch },
      {
        title: title !== undefined ? title : existingTask.title,
        description: description !== undefined ? description : existingTask.description,
        status: status !== undefined ? status : existingTask.status,
        priority: priority !== undefined ? priority : existingTask.priority,
        dueDate: dueDate !== undefined ? dueDate : existingTask.dueDate,
        project: project !== undefined ? project : existingTask.project,
        tags: tags !== undefined ? tags : existingTask.tags,
        estimatedTime: estimatedTime !== undefined ? estimatedTime : existingTask.estimatedTime,
        activities: newActivities
      },
      { new: true, runValidators: true }
    );

    res.json(task);
  } catch (error) {
    handleTaskError(error, res);
  }
};

// Add Comment to Task
const addComment = async (req, res) => {
  try {
    if (!ensureDbConnected(res) || !ensureValidTaskId(req.params.id, res)) return;
    const { text, user } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ message: 'Comment text is required' });
    }

    const cleanText = String(text).trim();
    const commentAuthor = user || (req.user?.email ? req.user.email.split('@')[0] : 'User');

    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, userId: buildUserOwnershipMatch(req) },
      {
        $push: {
          comments: { user: commentAuthor, text: cleanText, createdAt: new Date() },
          activities: { text: `${commentAuthor} commented: "${cleanText.substring(0, 30)}${cleanText.length > 30 ? '...' : ''}"`, createdAt: new Date() }
        }
      },
      { new: true }
    );

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    res.json(task);
  } catch (error) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
  }
};

// Delete Task
const deleteTask = async (req, res) => {
  try {
    if (!ensureDbConnected(res) || !ensureValidTaskId(req.params.id, res)) return;
    const task = await Task.findOneAndDelete({ _id: req.params.id, userId: buildUserOwnershipMatch(req) });

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
  }
};

module.exports = {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  addComment,
  deleteTask
};
