const mongoose = require('mongoose');

const userProfileSchema = new mongoose.Schema(
  {
    uid: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      default: 'User',
      trim: true,
    },
    photoURL: {
      type: String,
      default: '',
      trim: true,
    },
    preferences: {
      defaultWorkspaceId: { type: String, default: '' },
      dueAlertsEnabled: { type: Boolean, default: true },
      commentAlertsEnabled: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('UserProfile', userProfileSchema);
