/**
 * notificationHelper.js — Deka Sales
 *
 * Provides a reusable createNotification() helper that:
 *   1. Persists the notification to the `notifications` table
 *   2. Emits a real-time 'notification:new' event to the target user's personal
 *      socket room (user_<id>) if they are currently connected
 *
 * The `io` instance is injected once from server.js via setIO().
 * All socket connections join user_<id> in chatSocket.js, so emitting to
 * that room delivers to all of the user's open tabs without any extra setup.
 *
 * Usage:
 *   import { createNotification } from './notificationHelper.js';
 *   createNotification(pool, {
 *     user_id     : targetUserId,
 *     title       : 'Request Approved',
 *     message     : 'Your fund request REF-001 has been approved.',
 *     category    : 'approval',          // 'approval' | 'shipment' | 'disbursement' | 'request'
 *     entity_type : 'incoming_requests', // optional
 *     entity_id   : 42,                  // optional
 *   });
 *   // Fire-and-forget — no need to await.
 */

let _io = null;

/**
 * Called once from server.js after the Socket.IO server is created.
 * @param {import('socket.io').Server} io
 */
export function setIO(io) {
  _io = io;
}

/**
 * Creates a persistent notification and emits it live if the user is connected.
 * Errors are caught and logged — never propagates to the caller.
 *
 * @param {import('pg').Pool} pool
 * @param {{ user_id: number, title: string, message: string, category: string,
 *           entity_type?: string, entity_id?: number }} params
 * @returns {Promise<object|null>} The inserted notification row, or null on error.
 */
export async function createNotification(pool, {
  user_id,
  title,
  message,
  category,
  entity_type = null,
  entity_id   = null,
} = {}) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO notifications (user_id, title, message, category, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [user_id, title, message, category, entity_type ?? null, entity_id ?? null]
    );
    const notification = rows[0];
    console.log(`[notificationHelper] Created notification id=${notification.id} for user_id=${user_id} title="${title}"`);

    // Real-time delivery — chatSocket.js joins every connected user to user_<id>,
    // so this reaches all open tabs for this user without extra socket setup.
    if (_io && notification) {
      _io.to(`user_${user_id}`).emit('notification:new', notification);
      console.log(`[notificationHelper] Emitted notification:new to room user_${user_id}`);
    } else if (!_io) {
      console.warn('[notificationHelper] io not set — real-time delivery skipped.');
    }

    return notification;
  } catch (err) {
    console.error(`[notificationHelper] Failed to create notification for user ${user_id}:`, err.message);
    return null;
  }
}

/**
 * Convenience: notify all active admin users (e.g. when a request needs approval).
 * Fire-and-forget — call without await.
 *
 * @param {import('pg').Pool} pool
 * @param {{ title: string, message: string, category: string,
 *           entity_type?: string, entity_id?: number }} notifParams
 */
export async function notifyAdmins(pool, notifParams) {
  try {
    const { rows: admins } = await pool.query(
      `SELECT u.id FROM app_users u
       JOIN roles r ON u.role_id = r.id
       WHERE r.role_name = 'admin' AND u.is_active = true`
    );
    for (const admin of admins) {
      await createNotification(pool, { user_id: admin.id, ...notifParams });
    }
  } catch (err) {
    console.error('[notificationHelper] notifyAdmins error:', err.message);
  }
}

/**
 * Convenience: notify all active accounting users (e.g. when a disbursement becomes pending).
 * Fire-and-forget — call without await.
 *
 * @param {import('pg').Pool} pool
 * @param {{ title: string, message: string, category: string,
 *           entity_type?: string, entity_id?: number }} notifParams
 */
export async function notifyAccounting(pool, notifParams) {
  try {
    const { rows: accountants } = await pool.query(
      `SELECT u.id FROM app_users u
       JOIN roles r ON u.role_id = r.id
       WHERE r.role_name = 'accounting' AND u.is_active = true`
    );
    for (const user of accountants) {
      await createNotification(pool, { user_id: user.id, ...notifParams });
    }
  } catch (err) {
    console.error('[notificationHelper] notifyAccounting error:', err.message);
  }
}

/**
 * Convenience: notify all active users assigned to a specific branch.
 * Useful for "shipment incoming" alerts to destination-branch staff.
 * Fire-and-forget — call without await.
 *
 * @param {import('pg').Pool} pool
 * @param {number} branchId
 * @param {{ title: string, message: string, category: string,
 *           entity_type?: string, entity_id?: number }} notifParams
 */
export async function notifyBranchUsers(pool, branchId, notifParams) {
  if (!branchId) return;
  try {
    const { rows: users } = await pool.query(
      `SELECT ub.user_id FROM user_branches ub
       JOIN app_users u ON ub.user_id = u.id
       WHERE ub.branch_id = $1 AND u.is_active = true`,
      [branchId]
    );
    for (const user of users) {
      await createNotification(pool, { user_id: user.user_id, ...notifParams });
    }
  } catch (err) {
    console.error('[notificationHelper] notifyBranchUsers error:', err.message);
  }
}
