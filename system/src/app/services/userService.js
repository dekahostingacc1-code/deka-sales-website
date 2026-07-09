/**
 * userService.js
 *
 * API calls for admin user management.
 * All routes are protected — requires a valid JWT (admin role).
 * Backend must enforce role check via middleware.
 *
 * Backend endpoints expected:
 *   GET    /api/users              → list all users with branch_ids[]
 *   POST   /api/users              → create user (hashes password server-side)
 *   PUT    /api/users/:id          → update username, email, role, branches, status
 *   PATCH  /api/users/:id/deactivate → set is_active = false
 *   POST   /api/users/:id/reset-password → reset password (hashes server-side)
 *   GET    /api/roles              → list all roles
 *   GET    /api/branches           → list all active branches
 */

import { ensureCsrfToken } from './csrfService';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(endpoint, { skipCsrf, ...options } = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Non-GET requests need the CSRF header (see csrfProtection.js on the backend).
  if (method !== 'GET' && !skipCsrf) {
    headers['X-CSRF-Token'] = await ensureCsrfToken();
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    credentials: 'include', // send the httpOnly auth cookie on cross-origin requests
    ...options,
    headers, // placed after ...options so it isn't clobbered by a raw options.headers
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    localStorage.removeItem('user');
    window.location.href = '/login';
  }

  if (res.status === 403) {
    // data.message distinguishes "not an admin" from a CSRF rejection —
    // both return 403, but the server's own message is always accurate.
    throw new Error(data.message || 'Access denied. Admin privileges required.');
  }

  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }

  return data;
}

// ── Users ─────────────────────────────────────────────────────────────────────

/**
 * GET /users
 * Returns all app_users joined with their role and user_branches.
 * SQL (backend):
 *   SELECT u.*, r.role_name,
 *     COALESCE(ARRAY_AGG(ub.branch_id) FILTER (WHERE ub.branch_id IS NOT NULL), '{}') AS branch_ids
 *   FROM app_users u
 *   JOIN roles r ON u.role_id = r.id
 *   LEFT JOIN user_branches ub ON u.id = ub.user_id
 *   GROUP BY u.id, r.role_name
 *   ORDER BY u.created_at DESC
 */
export function fetchUsers() {
  return request('/users');
}

/**
 * POST /users
 * Body: { username, email, password, role_id, branch_ids[], is_active }
 * Backend must:
 *   1. Hash password with bcrypt (saltRounds = 12)
 *   2. INSERT INTO app_users
 *   3. INSERT INTO user_branches for each branch_id
 *   4. Return the created user row with branch_ids
 */
export function createUser(payload) {
  return request('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * PUT /users/:id
 * Body: { username, email, role_id, branch_ids[], is_active }
 * Backend must:
 *   1. UPDATE app_users SET ...
 *   2. DELETE FROM user_branches WHERE user_id = $1
 *   3. Re-insert updated branch access
 *   4. Return updated user row
 */
export function updateUser(id, payload) {
  return request(`/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

/**
 * PATCH /users/:id/deactivate
 * Backend:
 *   UPDATE app_users SET is_active = false WHERE id = $1
 */
export function deactivateUser(id) {
  return request(`/users/${id}/deactivate`, { method: 'PATCH' });
}

/**
 * POST /users/:id/reset-password
 * Body: { password }
 * Backend must:
 *   1. Hash the new password with bcrypt
 *   2. UPDATE app_users SET password_hash = $1 WHERE id = $2
 *   3. Reset failed_login_attempts = 0, locked_until = NULL
 */
export function resetPassword(id, password) {
  return request(`/users/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

// ── Lookup data ───────────────────────────────────────────────────────────────

/**
 * GET /roles
 * SELECT id, role_name, description FROM roles ORDER BY role_name
 */
export function fetchRoles() {
  return request('/users/roles');
}


/**
 * GET /branches
 * SELECT id, branch_code, branch_name, city FROM branches WHERE is_active = true ORDER BY branch_name
 */
export function fetchBranches() {
  return request('/users/branches');
}


