const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: isFormData
      ? options.headers
      : { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Lead Dashboard Login (stores JWT in httpOnly cookie)
  dashboardLogin: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, loginType: 'dashboard' }),
    }),

  // Team Review Link Login (stores JWT in httpOnly cookie)
  reviewLogin: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, loginType: 'review' }),
    }),

  getMe: () => request('/api/auth/me'),

  logout: () => request('/api/auth/logout', { method: 'POST' }),

  // Lead Team Member Management (triggers Nodemailer unique password email)
  listTeamMembers: () => request('/api/team'),

  addTeamMember: (email) =>
    request('/api/team', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  removeTeamMember: (id) =>
    request(`/api/team/${id}`, { method: 'DELETE' }),

  // Designs
  listDesigns: () => request('/api/designs'),

  uploadDesign: (formData) =>
    request('/api/designs', {
      method: 'POST',
      body: formData,
    }),

  // Token-Scoped Review Workspace
  getReviewSession: (token) => request(`/api/review/${token}`),

  createPin: (token, body) =>
    request(`/api/review/${token}/pins`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  addComment: (token, pinId, body) =>
    request(`/api/review/${token}/pins/${pinId}/comments`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  resolvePin: (token, pinId, actorName) =>
    request(`/api/review/${token}/pins/${pinId}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ actorName }),
    }),

  approveDesign: (token, actorName) =>
    request(`/api/review/${token}/approve`, {
      method: 'POST',
      body: JSON.stringify({ actorName }),
    }),

  verifyHistory: (token) => request(`/api/review/${token}/history/verify`),
};