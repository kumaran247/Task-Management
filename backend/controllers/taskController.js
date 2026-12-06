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
    const { status, priority, project, tag, search } = req.query;
    const filter = { userId: req.user.userId };

    if (status && status !== 'All') filter.status = status;
    if (priority && priority !== 'All') filter.priority = priority;
    if (project && project !== 'All') filter.project = project;
    if (tag && tag !== 'All') filter.tags = tag;

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { project: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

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
    const task = await Task.findOne({ _id: req.params.id, userId: req.user.userId });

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
    const { title, description, priority, dueDate, project, tags, estimatedTime, status } = req.body;

    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Task title is required.' });
    }

    const initialActivities = [{
      text: 'Task created',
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
      userId: req.user.userId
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
    const existingTask = await Task.findOne({ _id: req.params.id, userId: req.user.userId });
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
      { _id: req.params.id, userId: req.user.userId },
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
      { _id: req.params.id, userId: req.user.userId },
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
    const task = await Task.findOneAndDelete({ _id: req.params.id, userId: req.user.userId });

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
