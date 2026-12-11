const User = require('../models/User');
const UserProfile = require('../models/UserProfile');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const { verifyFirebaseIdToken, getJwtSecret } = require('../middleware/authMiddleware');

const DATA_DIR = path.join(__dirname, '..', 'data');
const PROFILE_STORE_PATH = path.join(DATA_DIR, 'userProfilesStore.json');

const DEFAULT_PREFERENCES = {
  defaultWorkspaceId: '',
  dueAlertsEnabled: true,
  commentAlertsEnabled: true,
};

const readProfileStore = () => {
  try {
    if (!fs.existsSync(PROFILE_STORE_PATH)) return {};
    const parsed = JSON.parse(fs.readFileSync(PROFILE_STORE_PATH, 'utf8') || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeProfileStore = (store) => {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(PROFILE_STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist profile store:', err?.message || err);
  }
};

const sanitizePreferences = (raw = {}) => ({
  defaultWorkspaceId:
    typeof raw.defaultWorkspaceId === 'string' ? raw.defaultWorkspaceId.trim().slice(0, 128) : '',
  dueAlertsEnabled: raw.dueAlertsEnabled !== false,
  commentAlertsEnabled: raw.commentAlertsEnabled !== false,
});

const isValidPhotoInput = (url) => {
  if (!url) return true;
  if (typeof url !== 'string' || url.length > 1000) return false;
  return /^https?:\/\/.+/i.test(url.trim());
};

// Register User
const register = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        code: 'DATABASE_UNAVAILABLE',
        message: 'Authentication database is currently unavailable.',
      });
    }
    const { name, email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (name || cleanEmail.split('@')[0]).trim();

    // Check if user already exists
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword
    });

    // Generate token
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        photoURL: user.photoURL || '',
        createdAt: user.createdAt,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
  }
};

// Login User
const login = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        code: 'DATABASE_UNAVAILABLE',
        message: 'Authentication database is currently unavailable.',
      });
    }
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if user exists
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    // Generate token
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        photoURL: user.photoURL || '',
        createdAt: user.createdAt,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
  }
};

// Google OAuth / Social Login (requires cryptographically verified Firebase ID token)
const googleAuth = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        code: 'DATABASE_UNAVAILABLE',
        message: 'Authentication database is currently unavailable.',
      });
    }

    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const bodyToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const rawToken = bearerToken || bodyToken;

    if (!rawToken) {
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'Verified Google/Firebase ID token is required.',
      });
    }

    let verifiedUser;
    try {
      verifiedUser = await verifyFirebaseIdToken(rawToken);
    } catch {
      return res.status(401).json({
        code: 'INVALID_TOKEN',
        message: 'Google authentication token is invalid or expired.',
      });
    }

    const cleanEmail = String(verifiedUser?.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ message: 'Verified token does not contain an email address.' });
    }

    // Check if user exists, else create using verified identity claims only
    let user = await User.findOne({ email: cleanEmail });
    if (!user) {
      const salt = await bcrypt.genSalt(10);
      const randomPassword = await bcrypt.hash(Math.random().toString(36), salt);
      user = await User.create({
        name: verifiedUser.name || cleanEmail.split('@')[0],
        email: cleanEmail,
        password: randomPassword,
      });
    }

    // Generate token
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      getJwtSecret(),
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Google login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        photoURL: user.photoURL || '',
        createdAt: user.createdAt,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Server error' });
  }
};

// GET /api/auth/profile - Authenticated user profile & preferences
const getProfile = async (req, res) => {
  try {
    const actorUid = String(req.user?.uid || req.user?.userId || '').trim();
    const actorEmail = String(req.user?.email || '').trim().toLowerCase();
    if (!actorUid) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    const store = readProfileStore();
    const storedEntry = store[actorUid] || {};

    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(actorUid)) {
      const dbUser = await User.findById(actorUid).select('name email photoURL role preferences createdAt');
      if (dbUser) {
        return res.json({
          profile: {
            name: dbUser.name,
            displayName: dbUser.name,
            email: dbUser.email,
            photoURL: dbUser.photoURL || '',
            role: dbUser.role,
            createdAt: dbUser.createdAt,
          },
          preferences: sanitizePreferences({
            ...DEFAULT_PREFERENCES,
            ...(dbUser.preferences || {}),
          }),
        });
      }
    }

    if (mongoose.connection.readyState === 1) {
      const extProfile = await UserProfile.findOne({ uid: actorUid }).lean();
      if (extProfile) {
        return res.json({
          profile: {
            name: extProfile.name || req.user?.name || (actorEmail ? actorEmail.split('@')[0] : 'User'),
            displayName: extProfile.name || req.user?.name || (actorEmail ? actorEmail.split('@')[0] : 'User'),
            email: extProfile.email || actorEmail,
            photoURL: extProfile.photoURL || '',
            createdAt: extProfile.createdAt || null,
          },
          preferences: sanitizePreferences({
            ...DEFAULT_PREFERENCES,
            ...(extProfile.preferences || {}),
          }),
        });
      }
    }

    return res.json({
      profile: {
        name: storedEntry.name || req.user?.name || (actorEmail ? actorEmail.split('@')[0] : 'User'),
        displayName:
          storedEntry.name || req.user?.name || (actorEmail ? actorEmail.split('@')[0] : 'User'),
        email: actorEmail,
        photoURL: typeof storedEntry.photoURL === 'string' ? storedEntry.photoURL : '',
        createdAt: storedEntry.createdAt || null,
      },
      preferences: sanitizePreferences({
        ...DEFAULT_PREFERENCES,
        ...(storedEntry.preferences || {}),
      }),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load profile.' });
  }
};

// PUT /api/auth/profile - Update authenticated user's supported profile fields (name, photoURL)
const updateProfileDetails = async (req, res) => {
  try {
    const actorUid = String(req.user?.uid || req.user?.userId || '').trim();
    const actorEmail = String(req.user?.email || '').trim().toLowerCase();
    if (!actorUid) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    if (req.body?.email && String(req.body.email).trim().toLowerCase() !== actorEmail) {
      return res.status(400).json({
        message: 'Email changes cannot be applied here and require identity verification.',
      });
    }

    const cleanName = String(req.body?.name || req.body?.displayName || '').trim();
    if (!cleanName || cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({
        message: 'Display name must be between 2 and 80 characters.',
      });
    }

    const cleanPhotoURL = typeof req.body?.photoURL === 'string' ? req.body.photoURL.trim() : '';
    if (!isValidPhotoInput(cleanPhotoURL)) {
      return res.status(400).json({
        message: 'Profile photo URL must start with http:// or https://.',
      });
    }

    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(actorUid)) {
      const updated = await User.findByIdAndUpdate(
        actorUid,
        { $set: { name: cleanName, photoURL: cleanPhotoURL } },
        { new: true }
      ).select('name email photoURL role preferences createdAt');
      if (updated) {
        return res.json({
          profile: {
            name: updated.name,
            displayName: updated.name,
            email: updated.email,
            photoURL: updated.photoURL || '',
            role: updated.role,
            createdAt: updated.createdAt,
          },
          preferences: sanitizePreferences({
            ...DEFAULT_PREFERENCES,
            ...(updated.preferences || {}),
          }),
        });
      }
    }

    if (mongoose.connection.readyState === 1) {
      const updatedProfile = await UserProfile.findOneAndUpdate(
        { uid: actorUid },
        {
          $set: { email: actorEmail, name: cleanName, photoURL: cleanPhotoURL },
          $setOnInsert: { uid: actorUid, preferences: DEFAULT_PREFERENCES },
        },
        { upsert: true, new: true }
      ).lean();
      return res.json({
        profile: {
          name: updatedProfile.name,
          displayName: updatedProfile.name,
          email: updatedProfile.email || actorEmail,
          photoURL: updatedProfile.photoURL || '',
          createdAt: updatedProfile.createdAt || null,
        },
        preferences: sanitizePreferences({
          ...DEFAULT_PREFERENCES,
          ...(updatedProfile.preferences || {}),
        }),
      });
    }

    const store = readProfileStore();
    const existing = store[actorUid] || {};
    const nowIso = new Date().toISOString();
    store[actorUid] = {
      ...existing,
      email: actorEmail,
      name: cleanName,
      photoURL: cleanPhotoURL,
      createdAt: existing.createdAt || nowIso,
      updatedAt: nowIso,
      preferences: sanitizePreferences({
        ...DEFAULT_PREFERENCES,
        ...(existing.preferences || {}),
      }),
    };
    writeProfileStore(store);

    return res.json({
      profile: {
        name: store[actorUid].name,
        displayName: store[actorUid].name,
        email: actorEmail,
        photoURL: store[actorUid].photoURL,
        createdAt: store[actorUid].createdAt,
      },
      preferences: store[actorUid].preferences,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update profile.' });
  }
};

// PUT /api/auth/preferences - Update user preferences for authenticated account
const updatePreferences = async (req, res) => {
  try {
    const actorUid = String(req.user?.uid || req.user?.userId || '').trim();
    if (!actorUid) {
      return res.status(401).json({ message: 'Authentication required.' });
    }

    const nextPrefs = sanitizePreferences(req.body || {});

    if (mongoose.connection.readyState === 1 && mongoose.Types.ObjectId.isValid(actorUid)) {
      const updated = await User.findByIdAndUpdate(
        actorUid,
        { $set: { preferences: nextPrefs } },
        { new: true }
      ).select('preferences');
      if (updated) {
        return res.json({ preferences: sanitizePreferences(updated.preferences || nextPrefs) });
      }
    }

    if (mongoose.connection.readyState === 1) {
      const updatedProfile = await UserProfile.findOneAndUpdate(
        { uid: actorUid },
        {
          $set: { preferences: nextPrefs },
          $setOnInsert: {
            uid: actorUid,
            email: String(req.user?.email || '').trim().toLowerCase(),
            name: req.user?.name || 'User',
          },
        },
        { upsert: true, new: true }
      ).lean();
      return res.json({ preferences: sanitizePreferences(updatedProfile.preferences || nextPrefs) });
    }

    const store = readProfileStore();
    const existing = store[actorUid] || {};
    store[actorUid] = {
      ...existing,
      preferences: nextPrefs,
      updatedAt: new Date().toISOString(),
    };
    writeProfileStore(store);

    return res.json({ preferences: nextPrefs });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to save preferences.' });
  }
};

module.exports = {
  register,
  login,
  googleAuth,
  getProfile,
  updateProfileDetails,
  updatePreferences,
};
