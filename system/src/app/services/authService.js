/**
 * authService.js
 * Frontend API calls for authentication.
 *
 * Create a .env in my-app/ root:
 *   VITE_API_URL=http://localhost:4000/api
 */

import { ensureCsrfToken, clearCsrfToken } from './csrfService';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(endpoint, { skipCsrf, ...options } = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Non-GET requests need the CSRF header — except login, which has no
  // session yet to fetch one for (skipCsrf: true, see login() below).
  if (method !== 'GET' && !skipCsrf) {
    headers['X-CSRF-Token'] = await ensureCsrfToken();
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    credentials: 'include', // send the httpOnly auth cookie on cross-origin requests
    ...options,
    headers, // placed after ...options so it isn't clobbered by a raw options.headers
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
    skipCsrf: true,
    body: JSON.stringify({ email, password }),
  });
}

/** POST /auth/logout — clears the httpOnly auth cookie server-side */
export async function logout() {
  try {
    await request('/auth/logout', { method: 'POST' });
  } finally {
    localStorage.removeItem('user');
    clearCsrfToken();
  }
}

/** GET /auth/me */
export async function getCurrentUser() {
  return request('/auth/me');
}