const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  register,
  login,
  googleAuth,
  getProfile,
  updateProfileDetails,
  updatePreferences,
} = require('../controllers/authController');

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleAuth);
router.get('/profile', authMiddleware, getProfile);
router.put('/profile', authMiddleware, updateProfileDetails);
router.put('/preferences', authMiddleware, updatePreferences);

module.exports = router;
