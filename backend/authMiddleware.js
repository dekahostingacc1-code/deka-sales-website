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
