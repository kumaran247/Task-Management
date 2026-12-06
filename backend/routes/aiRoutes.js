const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');
const {
  WorkspaceAuthError,
  authorizeAndLoadWorkspaceContext,
} = require('../services/workspaceAuthService');
const {
  GeminiServiceError,
  generateGoalBreakdown,
  analyzeTaskPriority,
  generateDailySchedule,
  chatWithAssistant,
} = require('../services/geminiService');

const router = express.Router();

const aiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
});

router.use(authMiddleware);
router.use(aiRateLimiter);

const isValidDateKey = (val) =>
  typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());

const handleRouteError = (res, err) => {
  if (err instanceof WorkspaceAuthError || err instanceof GeminiServiceError) {
    return res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
    });
  }
  console.error('Unexpected AI route error:', err?.name || 'Error');
  return res.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred while processing the AI request.',
  });
};

/**
 * POST /api/ai/breakdown
 * Breaks any high-level goal into structured, ordered tasks via Gemini.
 */
router.post('/breakdown', async (req, res) => {
  try {
    const { goal, workspaceId, currentDate } = req.body || {};

    if (typeof goal !== 'string' || goal.trim().length < 3) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Please provide a goal description of at least 3 characters.',
      });
    }
    if (goal.trim().length > 1000) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Goal description must be 1000 characters or fewer.',
      });
    }

    const { workspace, projectNames } = await authorizeAndLoadWorkspaceContext(
      req.user,
      workspaceId,
      { includeTasks: false }
    );

    const result = await generateGoalBreakdown({
      goal: goal.trim(),
      workspaceName: workspace.name,
      workspaceType: workspace.type,
      existingProjectNames: projectNames,
      currentDate: isValidDateKey(currentDate) ? currentDate.trim() : undefined,
    });

    return res.json({
      success: true,
      workspaceId: workspace.id,
      model: result.model,
      summary: result.summary,
      tasks: result.tasks,
    });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

/**
 * POST /api/ai/analyze-priority
 * Analyzes task urgency, impact, deadline, and dependencies via Gemini.
 */
router.post('/analyze-priority', async (req, res) => {
  try {
    const {
      title,
      description = '',
      dueDate = '',
      impact = '',
      dependencies = '',
      workspaceId,
      currentDate,
    } = req.body || {};

    if (typeof title !== 'string' || title.trim().length < 2) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Please provide a task title or problem description of at least 2 characters.',
      });
    }
    if (title.trim().length > 400 || String(description).length > 1500) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Task title or description exceeds the allowed character limit.',
      });
    }

    const { workspace } = await authorizeAndLoadWorkspaceContext(
      req.user,
      workspaceId,
      { includeTasks: false }
    );

    const result = await analyzeTaskPriority({
      title: title.trim(),
      description: String(description || '').trim(),
      dueDate: isValidDateKey(dueDate) ? dueDate.trim() : '',
      impact: String(impact || '').trim().slice(0, 500),
      dependencies: String(dependencies || '').trim().slice(0, 500),
      currentDate: isValidDateKey(currentDate) ? currentDate.trim() : undefined,
    });

    return res.json({
      success: true,
      workspaceId: workspace.id,
      ...result,
    });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

/**
 * POST /api/ai/generate-planner
 * Generates a realistic non-overlapping daily schedule using the user's actual open workspace tasks.
 */
router.post('/generate-planner', async (req, res) => {
  try {
    const {
      workspaceId,
      startTime = '',
      endTime = '',
      availableHours = null,
      focusPreferences = '',
      fallbackTasks = null,
      currentDate,
    } = req.body || {};

    if (availableHours !== null && availableHours !== '' && (!Number.isFinite(Number(availableHours)) || Number(availableHours) <= 0 || Number(availableHours) > 24)) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Available working hours must be a number between 0.5 and 24.',
      });
    }

    const { workspace, tasks } = await authorizeAndLoadWorkspaceContext(
      req.user,
      workspaceId,
      { includeTasks: true, fallbackTasks }
    );

    const result = await generateDailySchedule({
      tasks,
      startTime: String(startTime || '').trim(),
      endTime: String(endTime || '').trim(),
      availableHours: availableHours !== null && availableHours !== '' ? Number(availableHours) : null,
      focusPreferences: String(focusPreferences || '').trim().slice(0, 500),
      currentDate: isValidDateKey(currentDate) ? currentDate.trim() : undefined,
    });

    return res.json({
      success: true,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      ...result,
    });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

/**
 * POST /api/ai/chat
 * Context-aware conversational assistant strictly scoped to the user's authorized workspace.
 */
router.post('/chat', async (req, res) => {
  try {
    const { message, history = [], workspaceId, fallbackTasks = null, currentDate } = req.body || {};

    if (typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Please enter a message for TaskFlow AI.',
      });
    }
    if (message.trim().length > 1500) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Chat message must be 1500 characters or fewer.',
      });
    }
    if (history !== undefined && !Array.isArray(history)) {
      return res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Conversation history must be an array.',
      });
    }

    const { workspace, tasks } = await authorizeAndLoadWorkspaceContext(
      req.user,
      workspaceId,
      { includeTasks: true, fallbackTasks }
    );

    const result = await chatWithAssistant({
      message: message.trim(),
      history,
      workspace,
      tasks,
      currentDate: isValidDateKey(currentDate) ? currentDate.trim() : undefined,
    });

    return res.json({
      success: true,
      workspaceId: workspace.id,
      ...result,
    });
  } catch (err) {
    return handleRouteError(res, err);
  }
});

module.exports = router;
