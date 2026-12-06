import axios from 'axios';
import { auth, isFirebaseConfigured } from '../config/firebase';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE =
  import.meta.env.VITE_API_URL?.trim() || (isLocalHost ? 'http://localhost:5000/api' : '');

export class AIServiceError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = 'AIServiceError';
    this.code = code;
    this.status = status;
  }
}

const getLocalDateKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const resolveAuthToken = async () => {
  if (isFirebaseConfigured && auth?.currentUser) {
    return auth.currentUser.getIdToken();
  }
  const storedToken = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  if (!storedToken || storedToken.startsWith('taskflow-demo-jwt-')) {
    return null;
  }
  return storedToken;
};

const postAI = async (endpoint, payload) => {
  if (!API_BASE) {
    throw new AIServiceError(
      'API_UNAVAILABLE',
      'TaskFlow AI requires the backend server URL (VITE_API_URL) when hosted remotely.',
      503
    );
  }

  const token = await resolveAuthToken();
  if (!token) {
    throw new AIServiceError(
      'UNAUTHENTICATED',
      'Please sign in with an authenticated Firebase or backend account to use TaskFlow AI.',
      401
    );
  }

  try {
    const response = await axios.post(`${API_BASE}/ai/${endpoint}`, payload, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      timeout: 30_000,
    });
    return response.data;
  } catch (err) {
    if (err.code === 'ECONNABORTED') {
      throw new AIServiceError(
        'AI_TIMEOUT',
        'TaskFlow AI request timed out. Please try again.',
        504
      );
    }

    if (!err.response) {
      throw new AIServiceError(
        'API_UNAVAILABLE',
        'Unable to reach the TaskFlow AI backend server. Make sure the backend is running.',
        503
      );
    }

    const status = err.response.status;
    const data = err.response.data || {};
    const code = data.code || (status === 429 ? 'AI_QUOTA_EXCEEDED' : 'AI_REQUEST_FAILED');
    const message =
      data.message || 'TaskFlow AI could not process your request. Please try again.';

    throw new AIServiceError(code, message, status);
  }
};

export const requestGoalBreakdown = ({ goal, workspaceId }) =>
  postAI('breakdown', {
    goal,
    workspaceId,
    currentDate: getLocalDateKey(),
  });

export const requestPriorityAnalysis = ({
  title,
  description,
  dueDate,
  impact,
  dependencies,
  workspaceId,
}) =>
  postAI('analyze-priority', {
    title,
    description,
    dueDate,
    impact,
    dependencies,
    workspaceId,
    currentDate: getLocalDateKey(),
  });

export const requestDailySchedule = ({
  workspaceId,
  startTime,
  endTime,
  availableHours,
  focusPreferences,
  fallbackTasks,
}) =>
  postAI('generate-planner', {
    workspaceId,
    startTime,
    endTime,
    availableHours,
    focusPreferences,
    ...(Array.isArray(fallbackTasks) ? { fallbackTasks } : {}),
    currentDate: getLocalDateKey(),
  });

export const sendChatMessage = ({ message, history, workspaceId, fallbackTasks }) =>
  postAI('chat', {
    message,
    history,
    workspaceId,
    ...(Array.isArray(fallbackTasks) ? { fallbackTasks } : {}),
    currentDate: getLocalDateKey(),
  });
