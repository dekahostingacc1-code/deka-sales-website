/**
 * userRoutes.js
 * All routes require requireAuth. Read (GET) routes additionally require
 * admin or accounting (requireRole); write routes (create/update/deactivate/
 * reset-password) require admin only (requireAdmin). Accounting gets
 * read-only visibility into Account Management — enforced here, not just
 * hidden in the UI.
 *
 * GET    /api/users                  — list all users            (admin, accounting)
 * POST   /api/users                  — create user                (admin only)
 * PUT    /api/users/:id              — update user                (admin only)
 * PATCH  /api/users/:id/deactivate   — deactivate user             (admin only)
 * POST   /api/users/:id/reset-password — reset password            (admin only)
 * GET    /api/roles                  — list roles                (admin, accounting)
 * GET    /api/branches               — list active branches      (admin, accounting)
 */

import express from 'express';
import bcrypt from 'bcrypt';
import { pool } from './db.js';
import { requireAuth, requireAdmin, requireRole } from './authMiddleware.js';
import { logAudit } from './auditHelper.js';
import { createUserLimiter, resetPasswordLimiter } from './rateLimiters.js';
import { doubleCsrfProtection } from './csrfProtection.js';
import { validate } from './middleware/validate.js';
import { idParamSchema } from './schemas/common.js';
import { userCreateSchema, userUpdateSchema, resetPasswordSchema } from './schemas/userSchemas.js';

const router = express.Router();

// Only auth is blanket here — role is enforced per-route below, since GET
// and write routes now have different requirements (admin+accounting vs
// admin-only).
router.use(requireAuth);
router.use(doubleCsrfProtection);

const requireAdminOrAccounting = requireRole('admin', 'accounting');

const SALT_ROUNDS = 12;

// ── Helpers ───────────────────────────────────────────────────────────────────

// Fetch a user with their branch_ids array
async function getUserById(id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.email, u.role_id, u.is_active,
            u.created_at, u.last_login,
            r.role_name,
            COALESCE(
              ARRAY_AGG(ub.branch_id) FILTER (WHERE ub.branch_id IS NOT NULL),
              '{}'
            ) AS branch_ids
     FROM app_users u
     JOIN roles r ON u.role_id = r.id
     LEFT JOIN user_branches ub ON u.id = ub.user_id
     WHERE u.id = $1
     GROUP BY u.id, r.role_name`,
    [id]
  );
  return rows[0] || null;
}

// ── GET /api/users ────────────────────────────────────────────────────────────
router.get('/', requireAdminOrAccounting, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, u.role_id, u.is_active,
              u.created_at, u.last_login,
              r.role_name,
              COALESCE(
                ARRAY_AGG(ub.branch_id) FILTER (WHERE ub.branch_id IS NOT NULL),
                '{}'
              ) AS branch_ids
       FROM app_users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN user_branches ub ON u.id = ub.user_id
       GROUP BY u.id, r.role_name
       ORDER BY u.created_at DESC`
    );
    return res.json(rows);
  } catch (err) {
    console.error('Fetch users error:', err);
    return res.status(500).json({ message: 'Failed to fetch users.' });
  }
});

// ── POST /api/users ───────────────────────────────────────────────────────────
// createUserLimiter runs after requireAuth/requireAdmin (router.use above) —
// only counts against an authenticated admin's own budget, not public traffic.
router.post('/', requireAdmin, createUserLimiter, validate(userCreateSchema, 'body'), async (req, res) => {
  const { username, email, password, role_id, branch_ids = [], is_active = true } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Hash password
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

    // Insert user
    const { rows } = await client.query(
      `INSERT INTO app_users (username, email, password_hash, role_id, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [username.trim(), email.toLowerCase().trim(), password_hash, role_id, is_active, req.user.id]
    );
    const newUserId = rows[0].id;

    // Insert branch access
    for (const branch_id of branch_ids) {
      await client.query(
        `INSERT INTO user_branches (user_id, branch_id) VALUES ($1, $2)`,
        [newUserId, branch_id]
      );
    }

    await client.query('COMMIT');

    const created = await getUserById(newUserId);
    logAudit(pool, {
      action: 'create', category: 'user',
      entity_type: 'app_users', entity_id: newUserId,
      description: `Created user "${username.trim()}" (${email.toLowerCase().trim()})`,
      performed_by_user_id: req.user.id,
      metadata: { username: username.trim(), email: email.toLowerCase().trim(), role_id, branch_ids },
    });
    return res.status(201).json(created);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      // Unique constraint violation
      const field = err.constraint?.includes('email') ? 'email' : 'username';
      return res.status(409).json({ message: `That ${field} is already taken.` });
    }
    console.error('Create user error:', err);
    return res.status(500).json({ message: 'Failed to create user.' });
  } finally {
    client.release();
  }
});

// ── PUT /api/users/:id ────────────────────────────────────────────────────────
router.put('/:id', requireAdmin, validate(idParamSchema, 'params'), validate(userUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { username, email, role_id, branch_ids = [], is_active } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE app_users
       SET username = $1, email = $2, role_id = $3, is_active = $4, updated_at = NOW()
       WHERE id = $5`,
      [username.trim(), email.toLowerCase().trim(), role_id, is_active ?? true, id]
    );

    // Refresh branch access
    await client.query(`DELETE FROM user_branches WHERE user_id = $1`, [id]);
    for (const branch_id of branch_ids) {
      await client.query(
        `INSERT INTO user_branches (user_id, branch_id) VALUES ($1, $2)`,
        [id, branch_id]
      );
    }

    await client.query('COMMIT');

    const updated = await getUserById(Number(id));
    if (!updated) return res.status(404).json({ message: 'User not found.' });
    logAudit(pool, {
      action: 'update', category: 'user',
      entity_type: 'app_users', entity_id: Number(id),
      description: `Updated user "${username.trim()}" (${email.toLowerCase().trim()})`,
      performed_by_user_id: req.user.id,
      metadata: { username: username.trim(), email: email.toLowerCase().trim(), role_id, branch_ids, is_active },
    });
    return res.json(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      const field = err.constraint?.includes('email') ? 'email' : 'username';
      return res.status(409).json({ message: `That ${field} is already taken.` });
    }
    console.error('Update user error:', err);
    return res.status(500).json({ message: 'Failed to update user.' });
  } finally {
    client.release();
  }
});

// ── PATCH /api/users/:id/deactivate ──────────────────────────────────────────
router.patch('/:id/deactivate', requireAdmin, validate(idParamSchema, 'params'), async (req, res) => {
  const { id } = req.params;
  try {
    const { rowCount } = await pool.query(
      `UPDATE app_users SET is_active = false, updated_at = NOW() WHERE id = $1`,
      [id]
    );
    if (rowCount === 0) return res.status(404).json({ message: 'User not found.' });
    logAudit(pool, {
      action: 'deactivate', category: 'user',
      entity_type: 'app_users', entity_id: Number(id),
      description: `Deactivated user id=${id}`,
      performed_by_user_id: req.user.id,
    });
    return res.json({ message: 'User deactivated.' });
  } catch (err) {
    console.error('Deactivate error:', err);
    return res.status(500).json({ message: 'Failed to deactivate user.' });
  }
});

// ── POST /api/users/:id/reset-password ───────────────────────────────────────
router.post('/:id/reset-password', requireAdmin, resetPasswordLimiter, validate(idParamSchema, 'params'), validate(resetPasswordSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;

  try {
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const { rowCount } = await pool.query(
      `UPDATE app_users
       SET password_hash = $1, failed_login_attempts = 0, locked_until = NULL, updated_at = NOW()
       WHERE id = $2`,
      [password_hash, id]
    );
    if (rowCount === 0) return res.status(404).json({ message: 'User not found.' });
    logAudit(pool, {
      action: 'reset_password', category: 'user',
      entity_type: 'app_users', entity_id: Number(id),
      description: `Password reset for user id=${id}`,
      performed_by_user_id: req.user.id,
    });
    return res.json({ message: 'Password reset successfully.' });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ message: 'Failed to reset password.' });
  }
});

// ── GET /api/roles ────────────────────────────────────────────────────────────
router.get('/roles', requireAdminOrAccounting, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, role_name, description FROM roles ORDER BY role_name`
    );
    return res.json(rows);
  } catch (err) {
    console.error('Fetch roles error:', err);
    return res.status(500).json({ message: 'Failed to fetch roles.' });
  }
});

// ── GET /api/branches ─────────────────────────────────────────────────────────
router.get('/branches', requireAdminOrAccounting, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, branch_code, branch_name, city FROM branches WHERE is_active = true ORDER BY branch_name`
    );
    return res.json(rows);
  } catch (err) {
    console.error('Fetch branches error:', err);
    return res.status(500).json({ message: 'Failed to fetch branches.' });
  }
});

export default router;