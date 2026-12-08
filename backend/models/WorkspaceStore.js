const mongoose = require('mongoose');

const workspaceSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    type: { type: String, enum: ['personal', 'shared'], default: 'shared' },
    ownerId: { type: String, required: true, index: true },
    memberIds: [{ type: String, index: true }],
    members: { type: Array, default: [] },
    createdBy: { type: String, default: '' },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { minimize: false }
);

const invitationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    workspaceName: { type: String, default: '' },
    workspaceType: { type: String, default: 'shared' },
    invitedEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    invitedByUid: { type: String, default: '' },
    invitedByName: { type: String, default: '' },
    invitedByEmail: { type: String, default: '' },
    role: { type: String, default: 'member' },
    status: { type: String, default: 'pending', index: true },
    acceptedByUid: { type: String, default: null },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  { minimize: false }
);

const workspaceTaskSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    workspaceId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status: { type: String, default: 'Pending' },
    priority: { type: String, default: 'Medium' },
    dueDate: { type: mongoose.Schema.Types.Mixed, default: null },
    project: { type: String, default: 'General' },
    tags: [{ type: String }],
    estimatedTime: { type: String, default: '' },
    assignedToUid: { type: String, default: '' },
    assignedToName: { type: String, default: '' },
    assignedToEmail: { type: String, default: '' },
    comments: { type: Array, default: [] },
    activities: { type: Array, default: [] },
    createdBy: { type: String, default: '' },
    createdAt: { type: String },
    updatedAt: { type: String },
    completedAt: { type: String, default: null },
  },
  { strict: false, minimize: false }
);

const workspaceProjectSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    icon: { type: String, default: '💼' },
    color: { type: String, default: 'from-amber-600 to-[#E44332]' },
    description: { type: String, default: '' },
    hidden: { type: Boolean, default: false },
  },
  { minimize: false }
);
workspaceProjectSchema.index({ workspaceId: 1, id: 1 }, { unique: true });

module.exports = {
  WorkspaceModel: mongoose.model('Workspace', workspaceSchema),
  WorkspaceInvitationModel: mongoose.model('WorkspaceInvitation', invitationSchema),
  WorkspaceTaskModel: mongoose.model('WorkspaceTask', workspaceTaskSchema),
  WorkspaceProjectModel: mongoose.model('WorkspaceProject', workspaceProjectSchema),
};
