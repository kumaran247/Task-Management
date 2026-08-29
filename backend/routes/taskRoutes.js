const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  addComment,
  deleteTask
} = require('../controllers/taskController');

// All routes require authentication
router.use(authMiddleware);

router.get('/', getAllTasks);
router.get('/:id', getTaskById);
router.post('/', createTask);
router.put('/:id', updateTask);
router.post('/:id/comments', addComment);
router.delete('/:id', deleteTask);

module.exports = router;
