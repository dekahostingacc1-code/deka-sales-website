/**
 * authRoutes.js
 * POST /api/auth/login   — verify credentials, set JWT as an httpOnly cookie
 * POST /api/auth/logout  — clear the auth cookie (JWT itself stays stateless)
 * GET  /api/auth/me      — return current user from DB
 *
 * Install: npm install bcrypt jsonwebtoken cookie-parser
 */

import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';
import { requireAuth } from './authMiddleware.js';
import { loginLimiter } from './rateLimiters.js';
import { AUTH_COOKIE_NAME, authCookieOptions } from './cookieOptions.js';
import { doubleCsrfProtection } from './csrfProtection.js';
import { validate } from './middleware/validate.js';
import { loginSchema } from './schemas/authSchemas.js';

const router = express.Router();

// ── POST /api/auth/login ──────────────────────────────────────────────────────
// loginLimiter throttles by IP before credentials are ever checked (Layer 1).
router.post('/login', loginLimiter, validate(loginSchema, 'body'), async (req, res) => {
  const { email, password } = req.body;

  // Input validation
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    // 1. Find user by email — parameterized query prevents SQL injection
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, u.password_hash, u.is_active,
              u.failed_login_attempts, u.locked_until,
              r.role_name AS role
       FROM app_users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.email = $1`,
      [email.toLowerCase().trim()]
    );

    const user = rows[0];

    // 2. User not found — use same error message to avoid user enumeration
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // 3. Check if account is locked
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return res.status(403).json({
        message: `Account locked. Try again after ${new Date(user.locked_until).toLocaleTimeString()}.`,
      });
    }

    // 4. Check if account is active
    if (!user.is_active) {
      return res.status(403).json({ message: 'Account is inactive. Contact your administrator.' });
    }

    // 5. Verify password with bcrypt
    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      // Increment failed login attempts
      const attempts = (user.failed_login_attempts || 0) + 1;
      const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null; // lock 15 min after 5 fails

      await pool.query(
        `UPDATE app_users SET failed_login_attempts = $1, locked_until = $2 WHERE id = $3`,
        [attempts, lockUntil, user.id]
      );

      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // 6. Reset failed attempts on success + update last_login
    await pool.query(
      `UPDATE app_users SET failed_login_attempts = 0, locked_until = NULL, last_login = NOW() WHERE id = $1`,
      [user.id]
    );

    // 7. Sign JWT and set it as an httpOnly cookie — never exposed to frontend JS,
    // so it can't be read/exfiltrated by an XSS payload the way localStorage can.
    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions());

    return res.json({
      user: { id: user.id, username: user.username, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────────
// JWT is stateless — the token itself stays valid until it expires. Clearing the
// cookie removes the browser's only copy, which is enough for the normal logout
// flow. For true server-side invalidation (e.g. a compromised token), implement
// a token blacklist table.
router.post('/logout', requireAuth, doubleCsrfProtection, (req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions());
  return res.json({ message: 'Logged out successfully.' });
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────────
router.get('/me', requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, u.is_active, u.last_login, r.role_name AS role
       FROM app_users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'User not found.' });
    return res.json(rows[0]);
  } catch (err) {
    console.error('Get me error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

export default router;