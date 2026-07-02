/**
 * auditHelper.js — Deka Sales
 *
 * Provides a fire-and-forget logAudit() helper that writes one row to audit_logs.
 * Call it AFTER a successful DB write, never inside a transaction that may roll back.
 * Errors are swallowed so they never break the calling endpoint.
 *
 * Usage:
 *   import { logAudit } from './auditHelper.js';
 *   logAudit(pool, {
 *     action       : 'create',          // 'create' | 'update' | 'delete' | 'approve' | 'reject' | 'deactivate' | 'reset_password'
 *     category     : 'material_request',// free-text grouping label shown in history UI
 *     entity_type  : 'material_requests',
 *     entity_id    : newId,
 *     description  : `Created MR ${ref}`,
 *     performed_by_user_id: req.user.id,
 *     branch_id    : branchId,          // optional
 *     metadata     : { ref, status },   // optional JSONB extra info
 *   });
 */

export function logAudit(pool, {
  action,
  category,
  entity_type,
  entity_id   = null,
  description,
  performed_by_user_id,
  branch_id   = null,
  metadata    = null,
} = {}) {
  // Fire-and-forget: do not await, do not propagate errors.
  pool.query(
    `INSERT INTO audit_logs
       (action, category, entity_type, entity_id, description,
        performed_by_user_id, branch_id, metadata)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      action,
      category,
      entity_type,
      entity_id   ?? null,
      description,
      performed_by_user_id,
      branch_id   ?? null,
      metadata != null ? JSON.stringify(metadata) : null,
    ]
  ).catch((err) => {
    console.error('[auditHelper] Failed to write audit log:', err.message);
  });
}
