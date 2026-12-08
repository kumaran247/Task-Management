import axios from 'axios';
import { auth, isFirebaseConfigured } from '../config/firebase';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const normalizeApiBase = (rawUrl) => {
  if (typeof rawUrl !== 'string') return '';
  return rawUrl.trim().replace(/\/+$/, '');
};

export const getApiBaseUrl = () => {
  const configured = normalizeApiBase(import.meta.env.VITE_API_URL);
  if (configured) return configured;
  return isLocalHost ? 'http://localhost:5000/api' : '';
};

export const isApiConfigured = () => Boolean(getApiBaseUrl());

export const resolveAuthToken = async () => {
  if (isFirebaseConfigured && auth?.currentUser) {
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      // Fallback to stored token if getIdToken temporarily fails
    }
  }
  const storedToken =
    typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  if (!storedToken || storedToken.startsWith('taskflow-demo-jwt-')) {
    return null;
  }
  return storedToken;
};

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Dynamically attach fresh auth token or fail explicitly when production API URL is missing
api.interceptors.request.use(async (config) => {
  const currentBase = getApiBaseUrl();
  if (!currentBase) {
    const offlineError = new Error(
      'Production backend API URL (VITE_API_URL) is not configured.'
    );
    offlineError.isOfflineMode = true;
    return Promise.reject(offlineError);
  }
  config.baseURL = currentBase;

  const isPublicEndpoint =
    config.url === '/health' ||
    config.url === '/auth/login' ||
    config.url === '/auth/register' ||
    config.url === '/auth/google';

  if (!isPublicEndpoint) {
    const token = await resolveAuthToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export const healthAPI = {
  check: () => api.get('/health'),
};

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  googleLogin: (data) => api.post('/auth/google', data),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  updatePreferences: (data) => api.put('/auth/preferences', data),
};

export const taskAPI = {
  getAll: (params) => api.get('/tasks', { params }),
  getById: (id) => api.get(`/tasks/${id}`),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  addComment: (id, data) => api.post(`/tasks/${id}/comments`, data),
  delete: (id) => api.delete(`/tasks/${id}`),
};

export const workspaceAPI = {
  list: () => api.get('/workspaces'),
  create: (data) => api.post('/workspaces', data),
  sendInvitation: (workspaceId, data) => api.post(`/workspaces/${workspaceId}/invitations`, data),
  acceptInvitation: (invitationId, data) =>
    api.post(`/workspaces/invitations/${invitationId}/accept`, data),
  declineInvitation: (invitationId) =>
    api.post(`/workspaces/invitations/${invitationId}/decline`),
  cancelInvitation: (invitationId) =>
    api.delete(`/workspaces/invitations/${invitationId}`),
  updateDetails: (workspaceId, data) => api.patch(`/workspaces/${workspaceId}`, data),
  remove: (workspaceId) => api.delete(`/workspaces/${workspaceId}`),
  setMemberStatus: (workspaceId, memberUid, isActive) =>
    api.patch(`/workspaces/${workspaceId}/members/${memberUid}/status`, { isActive }),
  transferAdmin: (workspaceId, newOwnerUid) =>
    api.post(`/workspaces/${workspaceId}/transfer-admin`, { newOwnerUid }),
  removeMember: (workspaceId, memberUid) =>
    api.delete(`/workspaces/${workspaceId}/members/${memberUid}`),
  getData: (workspaceId) => api.get(`/workspaces/${workspaceId}/data`),
  createTask: (workspaceId, data) => api.post(`/workspaces/${workspaceId}/tasks`, data),
  updateTask: (workspaceId, taskId, data) =>
    api.put(`/workspaces/${workspaceId}/tasks/${taskId}`, data),
  addTaskComment: (workspaceId, taskId, data) =>
    api.post(`/workspaces/${workspaceId}/tasks/${taskId}/comments`, data),
  deleteTask: (workspaceId, taskId) =>
    api.delete(`/workspaces/${workspaceId}/tasks/${taskId}`),
  createProject: (workspaceId, data) => api.post(`/workspaces/${workspaceId}/projects`, data),
  deleteProject: (workspaceId, data) =>
    api.delete(`/workspaces/${workspaceId}/projects`, { data }),
};

export default api;
