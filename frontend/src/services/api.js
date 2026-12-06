import axios from 'axios';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_URL =
  import.meta.env.VITE_API_URL?.trim() || (isLocalHost ? 'http://localhost:5000/api' : '');

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 1200,
});

// Add token to requests, or fail fast when running without a backend API (e.g. GitHub Pages)
api.interceptors.request.use((config) => {
  if (!API_URL) {
    const offlineError = new Error('No backend API URL configured for static hosting.');
    offlineError.isOfflineMode = true;
    return Promise.reject(offlineError);
  }

  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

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
