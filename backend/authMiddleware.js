/**
 * authMiddleware.js
 * JWT authentication + role/branch helpers.
 */

import jwt from 'jsonwebtoken';
import { pool } from './db.js';
import { AUTH_COOKIE_NAME } from './cookieOptions.js';

/** Verify the JWT from the httpOnly auth cookie, attach decoded payload to req.user */
export function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) return res.status(401).json({ message: 'Authentication required.' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

/** Must run after requireAuth. Blocks non-admin users. */
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin')
    return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
  next();
}

/** Must run after requireAuth. Blocks any user whose role isn't in the allowed list. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role))
      return res.status(403).json({ message: 'Access denied. Insufficient privileges.' });
    next();
  };
}

/** Must run after requireAuth. Blocks non-accounting users. */
export const requireAccounting = requireRole('accounting');

/**
 * getBranchContext — resolves branch_id for the current request.
 */
export async function getBranchContext(req) {
  const userId = req.user.id;
  const isAdmin = req.user.role === 'admin';

  const { rows } = await pool.query(
    `SELECT ub.branch_id, b.branch_name, b.branch_code
     FROM user_branches ub
     JOIN branches b ON ub.branch_id = b.id
     WHERE ub.user_id = $1 AND b.is_active = true
     ORDER BY ub.branch_id`,
    [userId]
  );

  const branchIds = rows.map(r => r.branch_id);
  const firstBranch = rows[0] || null;

  if (isAdmin || branchIds.length > 1) {
    const reqBranch = parseInt(req.query.branch_id, 10);
    if (reqBranch && (isAdmin || branchIds.includes(reqBranch))) {
      return { branchId: reqBranch, isAdmin, branchIds, branchRow: rows.find(r => r.branch_id === reqBranch) || firstBranch };
    }
    if (isAdmin && !reqBranch) return { branchId: null, isAdmin, branchIds, branchRow: null };
  }

  return { branchId: firstBranch?.branch_id || null, isAdmin, branchIds, branchRow: firstBranch };
}

/**
 * resolveWriteBranchId — resolves the exact branch_id a new record must be
 * written under. Unlike getBranchContext (read-scoping, null = "all branches"
 * allowed), a write must always resolve to exactly one concrete, active branch
 * or fail.
 *
 * Non-admin: DB-assigned branch only (user_branches) — clientBranchId is
 * ignored entirely, since non-admins must not be able to pick their branch.
 * Admin: no DB-assigned branch exists, so it must come from the client —
 * validated as a real, active branches row, not just checked for presence.
 */
export async function resolveWriteBranchId(req, clientBranchId) {
  const isAdmin = req.user.role === 'admin';

  if (!isAdmin) {
    const { rows } = await pool.query(
      `SELECT branch_id FROM user_branches WHERE user_id = $1 ORDER BY branch_id LIMIT 1`,
      [req.user.id]
    );
    if (!rows[0]) return { branchId: null, error: 'No branch assigned to this account.' };
    return { branchId: rows[0].branch_id, error: null };
  }

  const parsed = Number(clientBranchId);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return { branchId: null, error: 'A valid branch must be selected.' };
  }
  const { rows } = await pool.query(
    `SELECT id FROM branches WHERE id = $1 AND is_active = true`,
    [parsed]
  );
  if (!rows[0]) return { branchId: null, error: 'Selected branch is invalid or inactive.' };
  return { branchId: parsed, error: null };
}
