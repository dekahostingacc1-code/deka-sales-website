/**
 * authService.js
 * Frontend API calls for authentication.
 *
 * Create a .env in my-app/ root:
 *   VITE_API_URL=http://localhost:4000/api
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(endpoint, options = {}) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    credentials: 'include', // send the httpOnly auth cookie on cross-origin requests
    headers: {
      'Content-Type': 'application/json',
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

/** POST /auth/login — { email, password } → { user: { id, username, email, role } } (JWT set as httpOnly cookie) */
export async function login(email, password) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

/** POST /auth/logout — clears the httpOnly auth cookie server-side */
export async function logout() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } finally {
    localStorage.removeItem('user');
  }
}

/** GET /auth/me */
export async function getCurrentUser() {
  return request('/auth/me');
}