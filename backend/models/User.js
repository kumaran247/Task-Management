const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  photoURL: {
    type: String,
    default: '',
    trim: true
  },
  preferences: {
    defaultWorkspaceId: { type: String, default: '' },
    dueAlertsEnabled: { type: Boolean, default: true },
    commentAlertsEnabled: { type: Boolean, default: true },
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
