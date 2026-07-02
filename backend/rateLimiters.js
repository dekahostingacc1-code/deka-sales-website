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

import rateLimit from 'express-rate-limit';
import { pool } from './db.js';
import { logAudit } from './auditHelper.js';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,                // 10 requests per IP per window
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
