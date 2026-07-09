/**
 * rateLimiters.js — Deka Sales
 *
 * IP-based rate limiting for auth endpoints (Layer 1 of the login
 * rate-limiting design). This is independent of the existing per-account
 * lockout in authRoutes.js (5 failed attempts -> 15 min lock): the account
 * lockout stops brute-forcing one account, this stops one IP from
 * brute-forcing/spraying across many accounts.
 *
 * Store: in-memory (express-rate-limit default). Fine for a single backend
 * instance. If the backend ever scales to multiple instances, swap the
 * `store` option for a shared store (e.g. Redis) so counters are consistent
 * across instances — in-memory counters are per-process and reset on deploy.
 */

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { pool } from './db.js';
import { logAudit } from './auditHelper.js';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20,                // 20 requests per IP per window
  standardHeaders: true,    // adds RateLimit-* headers
  legacyHeaders: false,
  message: { message: 'Too many login attempts from this network. Please try again later.' },
  handler: (req, res, next, options) => {
    // Fire-and-forget security event — visible in the existing audit log UI.
    logAudit(pool, {
      action: 'rate_limit_block',
      category: 'security',
      entity_type: 'auth',
      description: `Login rate limit exceeded for IP ${req.ip}`,
      performed_by_user_id: null,
      metadata: { ip: req.ip, path: req.originalUrl },
    });

    const retryAfterSeconds = Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000);
    res.set('Retry-After', String(retryAfterSeconds));
    res.status(options.statusCode).json(options.message);
  },
});

/**
 * createUserLimiter — POST /api/users (account creation).
 *
 * Unlike loginLimiter/contactLimiter, this route is already behind
 * requireAuth + requireAdmin (userRoutes.js:23) — there's no public/
 * unauthenticated surface here to protect. This is defense-in-depth against
 * one compromised or automated admin session creating accounts in bulk, so
 * it's keyed by the acting admin's user id (available once requireAuth has
 * run) rather than IP — multiple legitimate admins can share an office IP,
 * and the actual threat is one specific session going rogue, not the network
 * it's on.
 */
export const createUserLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20,                // 20 account creations per admin per window — generous enough for real bulk onboarding
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id?.toString() ?? ipKeyGenerator(req.ip),
  message: { message: 'Too many accounts created in a short time. Please wait before creating more.' },
  handler: (req, res, next, options) => {
    logAudit(pool, {
      action: 'rate_limit_block',
      category: 'security',
      entity_type: 'users',
      description: `Account-creation rate limit exceeded for admin user ${req.user?.id ?? 'unknown'}`,
      performed_by_user_id: req.user?.id ?? null,
      metadata: { ip: req.ip, path: req.originalUrl },
    });

    const retryAfterSeconds = Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000);
    res.set('Retry-After', String(retryAfterSeconds));
    res.status(options.statusCode).json(options.message);
  },
});

/**
 * changePasswordLimiter — PUT /api/profile/change-password (self-service).
 *
 * This route requires the caller's current password to be verified via
 * bcrypt.compare() before the change goes through (dashboardRoutes.js) —
 * that verification step is a brute-forceable surface even under an
 * already-authenticated session (e.g. a stolen cookie, or a shared/unlocked
 * computer). Keyed by the acting user's own id, same reasoning as
 * createUserLimiter.
 */
export const changePasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 5,                 // 5 attempts per user per hour
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id?.toString() ?? ipKeyGenerator(req.ip),
  message: { message: 'Too many password change attempts. Please try again later.' },
  handler: (req, res, next, options) => {
    logAudit(pool, {
      action: 'rate_limit_block',
      category: 'security',
      entity_type: 'app_users',
      description: `Change-password rate limit exceeded for user ${req.user?.id ?? 'unknown'}`,
      performed_by_user_id: req.user?.id ?? null,
      metadata: { ip: req.ip, path: req.originalUrl },
    });

    const retryAfterSeconds = Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000);
    res.set('Retry-After', String(retryAfterSeconds));
    res.status(options.statusCode).json(options.message);
  },
});

/**
 * resetPasswordLimiter — POST /api/users/:id/reset-password (admin action).
 *
 * Same defense-in-depth reasoning as createUserLimiter: this route is already
 * behind requireAuth + requireAdmin (userRoutes.js:23), so this guards
 * against one compromised or automated admin session mass-resetting other
 * users' passwords, not public/unauthenticated abuse. Keyed by the acting
 * admin's id.
 */
export const resetPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 5,                 // 5 resets per admin per hour
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id?.toString() ?? ipKeyGenerator(req.ip),
  message: { message: 'Too many password reset attempts. Please try again later.' },
  handler: (req, res, next, options) => {
    logAudit(pool, {
      action: 'rate_limit_block',
      category: 'security',
      entity_type: 'app_users',
      description: `Admin password-reset rate limit exceeded for admin user ${req.user?.id ?? 'unknown'}`,
      performed_by_user_id: req.user?.id ?? null,
      metadata: { ip: req.ip, path: req.originalUrl, target_user_id: req.params?.id },
    });

    const retryAfterSeconds = Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000);
    res.set('Retry-After', String(retryAfterSeconds));
    res.status(options.statusCode).json(options.message);
  },
});
