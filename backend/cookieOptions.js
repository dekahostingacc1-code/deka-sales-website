/**
 * cookieOptions.js — Deka Sales
 *
 * Shared config for the httpOnly auth cookie. One source of truth so the
 * `set` (login) and `clear` (logout) calls always agree — clearCookie only
 * removes a cookie if its options match the ones it was set with.
 *
 * sameSite/secure depend on deployment topology:
 *   - Local dev: frontend (localhost:5173) and backend (localhost:4000) are
 *     different ports but the same site, and both run over http — 'lax' +
 *     non-secure works.
 *   - Production: frontend (Vercel) and backend (Railway/Render) are on
 *     different domains, so the cookie is cross-site — 'none' + secure is
 *     required, or browsers drop it. If frontend/backend ever move to
 *     subdomains of one root domain, switch this back to 'lax' to regain
 *     stronger CSRF protection from SameSite alone.
 */

const isProd = process.env.NODE_ENV === 'production';

export const AUTH_COOKIE_NAME = 'token';

export function authCookieOptions() {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 8 * 60 * 60 * 1000, // matches JWT expiresIn: '8h'
    path: '/',
  };
}
