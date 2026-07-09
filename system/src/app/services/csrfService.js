/**
 * csrfService.js
 * Manages the CSRF token used on state-changing (non-GET) requests.
 *
 * The token is fetched from GET /api/csrf-token — its value is only ever
 * readable by a CORS-allowed origin, since it comes back in the response
 * body, not a JS-readable cookie. It's cached in memory here and echoed
 * back as an X-CSRF-Token header by the shared request() helpers in
 * apiService.js / authService.js / userService.js. See backend/csrfProtection.js
 * for the full server-side mechanism.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

let cachedToken = null;
let pendingFetch = null;

async function fetchToken() {
  const res = await fetch(`${BASE_URL}/csrf-token`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch CSRF token.');
  const data = await res.json();
  cachedToken = data.csrfToken;
  return cachedToken;
}

/** Returns the cached CSRF token, fetching one first if not already cached. */
export function ensureCsrfToken() {
  if (cachedToken) return Promise.resolve(cachedToken);
  if (!pendingFetch) {
    pendingFetch = fetchToken().finally(() => { pendingFetch = null; });
  }
  return pendingFetch;
}

/** Clears the cached token — call on logout so the next session fetches a fresh one. */
export function clearCsrfToken() {
  cachedToken = null;
}
