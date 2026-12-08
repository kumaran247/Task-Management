const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['Pending', 'In Progress', 'Completed'],
    default: 'Pending'
  },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    default: 'Medium'
  },
  dueDate: {
    type: Date
  },
  project: {
    type: String,
    trim: true,
    default: 'General'
  },
  tags: [{
    type: String,
    trim: true
  }],
  estimatedTime: {
    type: String,
    trim: true,
    default: ''
  },
  comments: [{
    user: { type: String, required: true },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }],
  activities: [{
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }],
  userId: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
    index: true
  },
  workspaceId: {
    type: String,
    default: '',
    trim: true,
    index: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Task', taskSchema);
