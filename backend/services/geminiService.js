const { GoogleGenAI, Type } = require('@google/genai');

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 25_000;

class GeminiServiceError extends Error {
  constructor(code, statusCode, message) {
    super(message);
    this.name = 'GeminiServiceError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const getGeminiConfig = () => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  return { apiKey, model };
};

const createClient = () => {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey || /^your_|placeholder/i.test(apiKey)) {
    throw new GeminiServiceError(
      'AI_NOT_CONFIGURED',
      503,
      'Gemini API is not configured on the server. Add a valid GEMINI_API_KEY in backend/.env.'
    );
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: REQUEST_TIMEOUT_MS },
  });
  return { ai, model };
};

/**
 * Normalize raw SDK / network / quota errors into safe, actionable HTTP errors
 * without ever leaking API keys or internal stack details.
 */
const mapGeminiError = (err) => {
  if (err instanceof GeminiServiceError) return err;

  const status = Number(err?.status || err?.statusCode || err?.code || 0);
  const msg = String(err?.message || '');
  const lower = msg.toLowerCase();

  if (
    err?.name === 'AbortError' ||
    err?.name === 'RequestTimeoutError' ||
    lower.includes('timeout') ||
    lower.includes('etimedout')
  ) {
    return new GeminiServiceError(
      'AI_TIMEOUT',
      504,
      'Gemini AI took too long to respond. Please try again.'
    );
  }

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return new GeminiServiceError(
      'AI_QUOTA_EXCEEDED',
      429,
      'Gemini API free-tier quota or rate limit was reached. Please wait a moment and retry.'
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid api key') ||
    lower.includes('permission_denied')
  ) {
    return new GeminiServiceError(
      'AI_INVALID_KEY',
      502,
      'The configured Gemini API key was rejected by Google AI. Verify GEMINI_API_KEY in backend/.env.'
    );
  }

  if (status === 404 || lower.includes('not_found') || lower.includes('no longer available')) {
    return new GeminiServiceError(
      'AI_MODEL_NOT_FOUND',
      502,
      'The configured GEMINI_MODEL is unavailable or unsupported. Check GEMINI_MODEL in backend/.env.'
    );
  }

  if (
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed') ||
    lower.includes('connection')
  ) {
    return new GeminiServiceError(
      'AI_NETWORK_ERROR',
      503,
      'Unable to reach Google Gemini API due to a network error. Please check connectivity and retry.'
    );
  }

  if (status >= 500) {
    return new GeminiServiceError(
      'AI_UPSTREAM_UNAVAILABLE',
      503,
      'Google Gemini API is temporarily unavailable. Please try again shortly.'
    );
  }

  return new GeminiServiceError(
    'AI_REQUEST_FAILED',
    502,
    'Gemini AI request failed. Please verify your model configuration and try again.'
  );
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const invokeGeminiOnce = async ({
  ai,
  model,
  contents,
  systemInstruction,
  responseSchema,
  maxOutputTokens,
  temperature,
}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const config = {
      maxOutputTokens,
      temperature,
      abortSignal: controller.signal,
    };

    if (systemInstruction) {
      config.systemInstruction = systemInstruction;
    }

    if (responseSchema) {
      config.responseMimeType = 'application/json';
      config.responseSchema = responseSchema;
    }

    const response = await ai.models.generateContent({
      model,
      contents,
      config,
    });

    const text = typeof response?.text === 'string' ? response.text.trim() : '';
    if (!text) {
      throw new GeminiServiceError(
        'AI_INVALID_RESPONSE',
        502,
        'Gemini returned an empty response. Please try again.'
      );
    }

    return { text, model };
  } catch (err) {
    throw err instanceof GeminiServiceError ? err : mapGeminiError(err);
  } finally {
    clearTimeout(timer);
  }
};

const callGemini = async ({ contents, systemInstruction, responseSchema, maxOutputTokens = 1600, temperature = 0.4 }) => {
  const { ai, model } = createClient();
  let lastError = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await invokeGeminiOnce({
        ai,
        model,
        contents,
        systemInstruction,
        responseSchema,
        maxOutputTokens,
        temperature,
      });
    } catch (err) {
      lastError = err;
      if (attempt === 0 && err?.code === 'AI_UPSTREAM_UNAVAILABLE') {
        await sleep(900);
        continue;
      }
      throw err;
    }
  }

  throw lastError;
};

const parseJsonResponse = (rawText) => {
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new GeminiServiceError(
      'AI_INVALID_RESPONSE',
      502,
      'Gemini returned malformed structured JSON. Please retry.'
    );
  }
};

const normalizePriority = (val) => {
  const lower = String(val || '').trim().toLowerCase();
  if (lower === 'high') return 'High';
  if (lower === 'low') return 'Low';
  return 'Medium';
};

const normalizeDueDate = (val) => {
  if (!val || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return '';
  const parsed = new Date(`${trimmed}T12:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? '' : trimmed;
};

const normalizeTags = (tags) => {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of tags) {
    const clean = String(raw || '').trim().replace(/\s+/g, '-').toLowerCase();
    if (!clean) continue;
    const formatted = clean.startsWith('#') ? clean : `#${clean}`;
    if (!seen.has(formatted) && formatted.length <= 32) {
      seen.add(formatted);
      out.push(formatted);
    }
    if (out.length >= 5) break;
  }
  return out;
};

const timeToMinutes = (hhmm) => {
  if (typeof hhmm !== 'string') return null;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
};

const formatDisplayTime = (hhmm) => {
  const mins = timeToMinutes(hhmm);
  if (mins === null) return String(hhmm || '');
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
};

/**
 * 1. Semantic Goal Task Breakdown
 */
const generateGoalBreakdown = async ({
  goal,
  workspaceName = 'Workspace',
  workspaceType = 'personal',
  existingProjectNames = ['General'],
  currentDate,
}) => {
  const today = currentDate || new Date().toISOString().split('T')[0];

  const schema = {
    type: Type.OBJECT,
    properties: {
      summary: { type: Type.STRING },
      tasks: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            order: { type: Type.INTEGER },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
            estimatedTime: { type: Type.STRING },
            dueDate: { type: Type.STRING },
            project: { type: Type.STRING },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['order', 'title', 'description', 'priority', 'estimatedTime', 'tags'],
        },
      },
    },
    required: ['summary', 'tasks'],
  };

  const systemInstruction = [
    'You are TaskFlow AI, an expert project and personal productivity planner.',
    'Break down the user goal into 4 to 8 concrete, domain-specific, actionable tasks in logical execution order.',
    'Do not use generic software templates unless the goal is software development.',
    `Today's date is ${today}. Suggest realistic YYYY-MM-DD due dates starting on or after ${today} when timeline is implied or helpful, otherwise "".`,
    `Available workspace projects: ${existingProjectNames.join(', ')}. Pick the closest matching project name or "General".`,
    'Keep descriptions clear and practical (1-2 sentences).',
  ].join(' ');

  const userPrompt = `Workspace: ${workspaceName} (${workspaceType})\nGoal: ${goal}`;

  const { text, model } = await callGemini({
    contents: userPrompt,
    systemInstruction,
    responseSchema: schema,
    maxOutputTokens: 2048,
    temperature: 0.45,
  });

  const parsed = parseJsonResponse(text);
  const rawTasks = Array.isArray(parsed?.tasks) ? parsed.tasks : [];

  const validTasks = rawTasks
    .map((item, idx) => {
      const title = String(item?.title || '').trim().slice(0, 160);
      if (!title) return null;
      const projectCandidate = String(item?.project || '').trim();
      const project =
        existingProjectNames.includes(projectCandidate)
          ? projectCandidate
          : existingProjectNames.includes('General')
            ? 'General'
            : existingProjectNames[0] || 'General';

      return {
        order: Number.isInteger(item?.order) && item.order > 0 ? item.order : idx + 1,
        title,
        description: String(item?.description || '').trim().slice(0, 600),
        priority: normalizePriority(item?.priority),
        estimatedTime: String(item?.estimatedTime || '').trim().slice(0, 40) || '1 hour',
        dueDate: normalizeDueDate(item?.dueDate),
        project,
        tags: normalizeTags(item?.tags),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.order - b.order);

  if (validTasks.length === 0) {
    throw new GeminiServiceError(
      'AI_EMPTY_RESULT',
      502,
      'Gemini did not produce any valid tasks for that goal. Please refine your prompt and retry.'
    );
  }

  return {
    model,
    summary: String(parsed?.summary || '').trim(),
    tasks: validTasks,
  };
};

/**
 * 2. Semantic Priority & Urgency Analysis
 */
const analyzeTaskPriority = async ({
  title,
  description = '',
  dueDate = '',
  impact = '',
  dependencies = '',
  currentDate,
}) => {
  const today = currentDate || new Date().toISOString().split('T')[0];

  const schema = {
    type: Type.OBJECT,
    properties: {
      priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
      explanation: { type: Type.STRING },
      urgencyAssessment: { type: Type.STRING },
      suggestedTags: { type: Type.ARRAY, items: { type: Type.STRING } },
      recommendedNextAction: { type: Type.STRING },
    },
    required: [
      'priority',
      'explanation',
      'urgencyAssessment',
      'suggestedTags',
      'recommendedNextAction',
    ],
  };

  const systemInstruction = [
    'You are TaskFlow AI, an executive prioritization specialist.',
    `Today is ${today}. Analyze the task title, description, deadline proximity, business/academic impact, and dependencies.`,
    'Classify priority strictly as High, Medium, or Low with specific, grounded reasoning.',
    'Do not instruct automatic mutation; provide advisory analysis and a clear next action.',
  ].join(' ');

  const promptParts = [
    `Task Title: ${title}`,
    description ? `Description: ${description}` : null,
    dueDate ? `Due Date: ${dueDate}` : 'Due Date: Not specified',
    impact ? `Business / Academic Impact: ${impact}` : null,
    dependencies ? `Dependencies / Blockers: ${dependencies}` : null,
  ].filter(Boolean);

  const { text, model } = await callGemini({
    contents: promptParts.join('\n'),
    systemInstruction,
    responseSchema: schema,
    maxOutputTokens: 1024,
    temperature: 0.25,
  });

  const parsed = parseJsonResponse(text);
  const explanation = String(parsed?.explanation || '').trim();
  const urgencyAssessment = String(parsed?.urgencyAssessment || '').trim();
  const recommendedNextAction = String(parsed?.recommendedNextAction || '').trim();

  if (!explanation || !urgencyAssessment || !recommendedNextAction) {
    throw new GeminiServiceError(
      'AI_INVALID_RESPONSE',
      502,
      'Gemini returned an incomplete priority analysis. Please retry.'
    );
  }

  return {
    model,
    task: title,
    priority: normalizePriority(parsed?.priority),
    explanation,
    urgencyAssessment,
    suggestedTags: normalizeTags(parsed?.suggestedTags),
    recommendedNextAction,
  };
};

/**
 * 3. Intelligent Daily Schedule Planner grounded in real workspace tasks
 */
const generateDailySchedule = async ({
  tasks = [],
  startTime = '',
  endTime = '',
  availableHours = null,
  focusPreferences = '',
  currentDate,
}) => {
  const today = currentDate || new Date().toISOString().split('T')[0];

  // Exclude completed, deleted, and archived tasks strictly
  const openTasks = tasks.filter(
    (t) =>
      t &&
      t.status !== 'Completed' &&
      t.deleted !== true &&
      t.isDeleted !== true &&
      t.archived !== true
  );

  if (openTasks.length === 0) {
    return {
      needsMoreInfo: true,
      missingFields: ['tasks'],
      message:
        'There are no open (Pending or In Progress) tasks in this workspace to schedule. Create or reopen a task first.',
      schedule: [],
    };
  }

  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  const missingFields = [];
  if (startMin === null) missingFields.push('startTime');
  if (endMin === null || (startMin !== null && endMin <= startMin)) missingFields.push('endTime');
  if (!availableHours || Number(availableHours) <= 0) missingFields.push('availableHours');

  if (missingFields.length > 0) {
    return {
      needsMoreInfo: true,
      missingFields,
      message:
        'Please provide a valid working start time, end time (after start time), and available working hours so your schedule fits your real availability.',
      schedule: [],
    };
  }

  const openTaskMap = new Map(openTasks.map((t) => [String(t._id), t]));

  const sanitizedTaskPayload = openTasks.slice(0, 35).map((t) => ({
    id: String(t._id),
    title: t.title,
    description: t.description ? t.description.slice(0, 180) : '',
    priority: normalizePriority(t.priority),
    status: t.status || 'Pending',
    dueDate: t.dueDate || '',
    isOverdue: Boolean(t.dueDate && t.dueDate < today),
    estimatedTime: t.estimatedTime || '',
    project: t.project || 'General',
  }));

  const schema = {
    type: Type.OBJECT,
    properties: {
      summary: { type: Type.STRING },
      unscheduledNote: { type: Type.STRING },
      schedule: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, enum: ['task', 'break'] },
            taskId: { type: Type.STRING },
            title: { type: Type.STRING },
            startTime: { type: Type.STRING },
            endTime: { type: Type.STRING },
            durationMinutes: { type: Type.INTEGER },
            priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
            reason: { type: Type.STRING },
          },
          required: [
            'type',
            'taskId',
            'title',
            'startTime',
            'endTime',
            'durationMinutes',
            'priority',
            'reason',
          ],
        },
      },
    },
    required: ['summary', 'schedule'],
  };

  const systemInstruction = [
    'You are TaskFlow AI, an intelligent daily time-blocking scheduler.',
    `Today's date is ${today}.`,
    `Available window: ${startTime} to ${endTime} (24-hour HH:MM format), target total work capacity: ${availableHours} hours.`,
    'STRICT RULES:',
    '1. Only schedule tasks from the provided OPEN_TASKS JSON list. Never invent new tasks.',
    '2. For every entry with type="task", set taskId to the EXACT "id" from OPEN_TASKS and use that task title.',
    '3. Prioritize overdue tasks, tasks due today/soon, High priority items, and In Progress work.',
    '4. Include short realistic breaks (type="break", taskId="") between deep-work sessions.',
    '5. All startTime and endTime values MUST use 24-hour HH:MM format, stay strictly inside the working window, and NEVER overlap (next startTime >= previous endTime).',
  ].join(' ');

  const userPrompt = [
    `Focus preferences / constraints: ${focusPreferences || 'None provided'}`,
    `OPEN_TASKS:\n${JSON.stringify(sanitizedTaskPayload)}`,
  ].join('\n\n');

  const { text, model } = await callGemini({
    contents: userPrompt,
    systemInstruction,
    responseSchema: schema,
    maxOutputTokens: 2048,
    temperature: 0.25,
  });

  const parsed = parseJsonResponse(text);
  const rawEntries = Array.isArray(parsed?.schedule) ? parsed.schedule : [];

  // Validate entries, prevent overlapping blocks, and ensure every task references an actual open task
  const validated = [];
  let cursorMin = startMin;

  for (const entry of rawEntries) {
    const type = entry?.type === 'break' ? 'break' : 'task';
    let sMin = timeToMinutes(entry?.startTime);
    let eMin = timeToMinutes(entry?.endTime);

    if (sMin === null || eMin === null || eMin <= sMin) continue;
    if (sMin < cursorMin) sMin = cursorMin;
    if (sMin >= endMin) continue;
    if (eMin > endMin) eMin = endMin;
    if (eMin - sMin < 10) continue;

    if (type === 'task') {
      const matchedTask = openTaskMap.get(String(entry?.taskId || ''));
      if (!matchedTask) {
        // Reject hallucinated task entries not grounded in the user's open tasks
        continue;
      }
      const start24 = `${String(Math.floor(sMin / 60)).padStart(2, '0')}:${String(sMin % 60).padStart(2, '0')}`;
      const end24 = `${String(Math.floor(eMin / 60)).padStart(2, '0')}:${String(eMin % 60).padStart(2, '0')}`;
      validated.push({
        type: 'task',
        taskId: matchedTask._id,
        title: matchedTask.title,
        startTime: start24,
        endTime: end24,
        displayRange: `${formatDisplayTime(start24)} – ${formatDisplayTime(end24)}`,
        durationMinutes: eMin - sMin,
        priority: normalizePriority(matchedTask.priority),
        reason: String(entry?.reason || 'Prioritized based on deadline and urgency.').trim(),
      });
    } else {
      const start24 = `${String(Math.floor(sMin / 60)).padStart(2, '0')}:${String(sMin % 60).padStart(2, '0')}`;
      const end24 = `${String(Math.floor(eMin / 60)).padStart(2, '0')}:${String(eMin % 60).padStart(2, '0')}`;
      validated.push({
        type: 'break',
        taskId: '',
        title: String(entry?.title || 'Short Break & Recharge').trim(),
        startTime: start24,
        endTime: end24,
        displayRange: `${formatDisplayTime(start24)} – ${formatDisplayTime(end24)}`,
        durationMinutes: eMin - sMin,
        priority: 'Low',
        reason: String(entry?.reason || 'Cognitive recovery between focus blocks.').trim(),
      });
    }

    cursorMin = eMin;
  }

  const scheduledTaskCount = validated.filter((b) => b.type === 'task').length;
  if (scheduledTaskCount === 0) {
    throw new GeminiServiceError(
      'AI_INVALID_RESPONSE',
      502,
      'Gemini could not build a valid non-overlapping schedule from your open tasks. Please adjust your window and retry.'
    );
  }

  return {
    model,
    needsMoreInfo: false,
    summary: String(parsed?.summary || '').trim(),
    unscheduledNote: String(parsed?.unscheduledNote || '').trim(),
    schedule: validated,
  };
};

/**
 * 4. Context-Aware Conversational Assistant
 */
const chatWithAssistant = async ({
  message,
  history = [],
  workspace = { name: 'Personal Workspace', type: 'personal' },
  tasks = [],
  currentDate,
}) => {
  const today = currentDate || new Date().toISOString().split('T')[0];

  const openTasks = tasks.filter((t) => t.status !== 'Completed');
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const overdueTasks = openTasks.filter((t) => t.dueDate && t.dueDate < today);

  const taskContext = tasks.slice(0, 60).map((t) => ({
    title: t.title,
    status: t.status,
    priority: t.priority,
    dueDate: t.dueDate || null,
    isOverdue: Boolean(t.status !== 'Completed' && t.dueDate && t.dueDate < today),
    project: t.project || 'General',
    estimatedTime: t.estimatedTime || null,
    tags: Array.isArray(t.tags) ? t.tags : [],
  }));

  const systemInstruction = [
    'You are TaskFlow AI, an intelligent, helpful productivity assistant.',
    `Today's date is ${today}.`,
    `Active workspace: "${workspace.name}" (${workspace.type === 'personal' ? 'Private Personal Workspace' : 'Shared Team Workspace'}).`,
    `Workspace summary: ${tasks.length} total tasks (${openTasks.length} open, ${completedCount} completed, ${overdueTasks.length} overdue).`,
    'SECURITY & ACCURACY RULES:',
    '- Answer strictly using the tasks in THIS workspace context and general productivity advice.',
    '- Never claim to have created, modified, or deleted tasks in the database (you are read-only; guide the user instead).',
    '- If there are no matching tasks (e.g. 0 overdue tasks), state that honestly.',
    '- Be concise, structured, and directly helpful.',
    `\nWORKSPACE_TASKS_JSON:\n${JSON.stringify(taskContext)}`,
  ].join('\n');

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-8)
        .filter((h) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string' && h.text.trim())
        .map((h) => ({
          role: h.role,
          parts: [{ text: h.text.trim().slice(0, 2000) }],
        }))
    : [];

  const contents = [
    ...safeHistory,
    { role: 'user', parts: [{ text: message.trim() }] },
  ];

  const { text, model } = await callGemini({
    contents,
    systemInstruction,
    maxOutputTokens: 1400,
    temperature: 0.45,
  });

  return {
    model,
    reply: text,
    contextStats: {
      workspaceName: workspace.name,
      totalTasks: tasks.length,
      openTasks: openTasks.length,
      overdueTasks: overdueTasks.length,
    },
  };
};

module.exports = {
  GeminiServiceError,
  getGeminiConfig,
  generateGoalBreakdown,
  analyzeTaskPriority,
  generateDailySchedule,
  chatWithAssistant,
};
