/**
 * csrfProtection.js — Deka Sales
 *
 * Double-submit-cookie CSRF protection (via the `csrf-csrf` package),
 * applied to authenticated, state-changing routes.
 *
 * How it works: the server generates a token — HMAC-signed with
 * CSRF_SECRET and bound to the acting user's id via getSessionIdentifier —
 * and stores it in an httpOnly cookie. A legitimate authenticated client
 * fetches that same token value from GET /api/csrf-token (whose response
 * body only a CORS-allowed origin can read) and echoes it back as an
 * X-CSRF-Token header on every state-changing request. A forged cross-site
 * request carries the ambient auth cookie automatically (that's the whole
 * CSRF problem), but has no way to read the csrf_token cookie (httpOnly)
 * or the /csrf-token response body (blocked by CORS), so it can never
 * construct a matching header and gets rejected.
 *
 * Not applied to: POST /api/auth/login (no session exists yet to protect),
 * POST /api/contact (public, no session to ride), or any GET request
 * (ignored by default — side-effect-free by convention).
 */

import { doubleCsrf } from 'csrf-csrf';

const isProd = process.env.NODE_ENV === 'production';

export const { doubleCsrfProtection, generateCsrfToken } = doubleCsrf({
  getSecret: () => process.env.CSRF_SECRET,
  getSessionIdentifier: (req) => req.user?.id?.toString() ?? '',
  cookieName: 'csrf_token',
  cookieOptions: {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  },
});
