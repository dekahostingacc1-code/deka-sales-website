/**
 * authService.js
 * Frontend API calls for authentication.
 *
 * Create a .env in my-app/ root:
 *   VITE_API_URL=http://localhost:4000/api
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('token');

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }

  return data;
}

/** POST /auth/login — { email, password } → { token, user: { id, username, email, role } } */
export async function login(email, password) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

/** POST /auth/logout */
export async function logout() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } finally {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
}

/** GET /auth/me */
export async function getCurrentUser() {
  return request('/auth/me');
}