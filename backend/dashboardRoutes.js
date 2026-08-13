/**
 * dashboardRoutes.js  —  Deka Sales
 * All routes require authentication.
 *
 * New features added:
 *  - estimated_cost on material_requests
 *  - branch_id isolation on all operational tables
 *  - created_by_user_id tracking
 *  - edit_requests (approval workflow)
 *  - logistics_status_log
 *  - change-password endpoint
 */

import express from 'express';
import bcrypt from 'bcrypt';
import { pool } from './db.js';
import { requireAuth, requireAdmin, requireAccounting, requireRole, getBranchContext, resolveWriteBranchId, blockMultiBranchWrite } from './authMiddleware.js';
import { logAudit } from './auditHelper.js';
import { createNotification, notifyAdmins, notifyBranchUsers, notifyAccounting } from './notificationHelper.js';
import { changePasswordLimiter } from './rateLimiters.js';
import { doubleCsrfProtection } from './csrfProtection.js';
import { validate } from './middleware/validate.js';
import { idParamSchema } from './schemas/common.js';
import { userCreateSchema, userUpdateSchema, resetPasswordSchema } from './schemas/userSchemas.js';
import { orderCreateSchema, orderUpdateSchema } from './schemas/ordersSchemas.js';
import { editRequestCreateSchema, editRequestDataSchemas, isNoOpEditRequest, TABLES_WITH_UPDATE_AUDIT_COLUMNS } from './schemas/editRequestSchemas.js';
import { disbursementCreateSchema, disbursementUpdateSchema } from './schemas/disbursementsSchemas.js';
import { transactionCreateSchema, transactionUpdateSchema } from './schemas/transactionsSchemas.js';
import { invoiceCreateSchema, invoiceUpdateSchema } from './schemas/invoicesSchemas.js';
import { deliveryCreateSchema, deliveryUpdateSchema } from './schemas/deliveriesSchemas.js';
import { incomingRequestModuleSchemas, validateIncomingRequestModule } from './schemas/incomingRequestSchemas.js';
import { stockTransferCreateSchema } from './schemas/stockTransferSchemas.js';
import { shipmentCreateSchema, shipmentUpdateSchema } from './schemas/shipmentsSchemas.js';
import { statusLogCreateSchema } from './schemas/statusLogSchemas.js';
import { materialRequestCreateSchema, materialRequestUpdateSchema } from './schemas/materialRequestsSchemas.js';
import { projectCreateSchema, projectUpdateSchema } from './schemas/projectsSchemas.js';
import { changePasswordSchema } from './schemas/profileSchemas.js';
import { stockCreateSchema, stockUpdateSchema } from './schemas/stocksSchemas.js';

const router = express.Router();
router.use(requireAuth);
router.use(doubleCsrfProtection);

// Full access for both roles — used where accounting has been granted the
// same write access as admin (incoming-requests approve/reject, stocks CRUD).
// Distinct from requireAdmin (admin-only) and requireAccounting (accounting-only).
const requireAdminOrAccounting = requireRole('admin', 'accounting');

// ── Helpers ───────────────────────────────────────────────────────────────────

function isValidDate(d) { return d && !isNaN(Date.parse(d)); }

function branchWhere(branchId, alias = '') {
  const col = alias ? `${alias}.branch_id` : 'branch_id';
  return branchId != null ? `AND ${col} = ${branchId}` : '';
}

// ── CSRF token ────────────────────────────────────────────────────────────────
// Authenticated clients fetch the current token here (its value is only
// readable by a CORS-allowed origin, since it comes back in the response
// body) and echo it back as an X-CSRF-Token header on state-changing
// requests. See csrfProtection.js for the full mechanism.
router.get('/csrf-token', (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

// ── Profile ───────────────────────────────────────────────────────────────────

router.get('/profile', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, u.is_active, u.created_at, u.last_login,
              r.role_name AS role,
              COALESCE(
                JSON_AGG(
                  JSON_BUILD_OBJECT('id', b.id, 'branch_name', b.branch_name, 'branch_code', b.branch_code, 'city', b.city)
                ) FILTER (WHERE b.id IS NOT NULL), '[]'
              ) AS branches
       FROM app_users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN user_branches ub ON u.id = ub.user_id
       LEFT JOIN branches b ON ub.branch_id = b.id
       WHERE u.id = $1
       GROUP BY u.id, r.role_name`,
      [req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'User not found.' });
    return res.json(rows[0]);
  } catch (err) {
    console.error('Profile error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── Change Password ───────────────────────────────────────────────────────────

router.put('/profile/change-password', changePasswordLimiter, validate(changePasswordSchema, 'body'), async (req, res) => {
  const { current_password, new_password, confirm_password } = req.body;

  try {
    const { rows } = await pool.query('SELECT password_hash FROM app_users WHERE id = $1', [req.user.id]);
    if (!rows[0]) return res.status(404).json({ message: 'User not found.' });

    const match = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!match) return res.status(401).json({ message: 'Current password is incorrect.' });

    const hash = await bcrypt.hash(new_password, 12);
    await pool.query('UPDATE app_users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, req.user.id]);
    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── Dashboard Summary ─────────────────────────────────────────────────────────

// ── Dashboard range helper ────────────────────────────────────────────────────
// Converts ?range= query param to a SQL interval and a bucket label format.
// Supported: 1d, 1w, 1m, 3m, 6m, 1y
function getRangeConfig(range) {
  switch (range) {
    case '1d': return { interval: '1 day',    trunc: 'hour',  fmt: 'HH24:00',              label: 'Last 24 Hours' };
    case '1w': return { interval: '7 days',   trunc: 'day',   fmt: 'Mon DD',               label: 'Last 7 Days' };
    case '3m': return { interval: '3 months', trunc: 'week',  fmt: 'Mon DD',               label: 'Last 3 Months' };
    case '6m': return { interval: '6 months', trunc: 'month', fmt: 'Mon YYYY',             label: 'Last 6 Months' };
    case '1y': return { interval: '1 year',   trunc: 'month', fmt: 'Mon YYYY',             label: 'Last 12 Months' };
    default:   return { interval: '1 month',  trunc: 'day',   fmt: 'Mon DD',               label: 'Last 30 Days' };
  }
}

// ── GET /dashboard/summary ────────────────────────────────────────────────────
// Live module counts + summary stats from real operational tables.
router.get('/dashboard/summary', async (req, res) => {
  try {
    const { branchId } = await getBranchContext(req);
    const bw  = branchId != null ? `AND branch_id = ${branchId}` : '';
    const bwW = branchId != null ? `WHERE branch_id = ${branchId}` : '';

    const counts = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM orders            ${bwW})                           AS orders_count,
        (SELECT COUNT(*) FROM deliveries        ${bwW})                           AS deliveries_count,
        (SELECT COUNT(*) FROM shipments         ${bwW})                           AS shipments_count,
        (SELECT COUNT(*) FROM material_requests ${bwW})                           AS material_requests_count,
        (SELECT COUNT(*) FROM disbursements     ${bwW})                           AS disbursements_count,
        (SELECT COUNT(*) FROM transactions      ${bwW})                           AS transactions_count,
        (SELECT COUNT(*) FROM invoices          ${bwW})                           AS invoices_count,

        -- Financial totals
        (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='income'  ${bw}) AS total_income,
        (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='expense' ${bw}) AS total_expense,
        (SELECT COALESCE(SUM(total),0)  FROM invoices WHERE status='paid'      ${bw}) AS total_paid_invoices,
        (SELECT COALESCE(SUM(total),0)  FROM invoices WHERE status='unpaid'    ${bw}) AS total_unpaid_invoices,
        (SELECT COALESCE(SUM(amount),0) FROM disbursements WHERE status='disbursed' ${bw}) AS total_disbursed,

        -- Pending counts
        (SELECT COUNT(*) FROM material_requests WHERE status='pending' ${bw}) AS pending_material_requests,
        (SELECT COUNT(*) FROM disbursements     WHERE status='pending' ${bw}) AS pending_disbursements,
        (SELECT COUNT(*) FROM invoices          WHERE status='unpaid'  ${bw}) AS unpaid_invoices,
        (SELECT COUNT(*) FROM orders            WHERE status='processing' ${bw}) AS processing_orders
    `);

    const c = counts.rows[0];

    // Build module cards dynamically from live counts
    const moduleCards = [
      { path: '/accounting',         label: 'Transactions',      icon: 'DollarSign',   color: 'bg-blue-500',   count: Number(c.transactions_count),      sub: `Income: Php ${Number(c.total_income).toLocaleString()}` },
      { path: '/logistics/incoming', label: 'Incoming',          icon: 'PackageSearch',color: 'bg-violet-500', count: Number(c.orders_count) + Number(c.deliveries_count), sub: `${c.processing_orders} processing` },
      { path: '/logistics/outgoing', label: 'Outgoing',          icon: 'Truck',        color: 'bg-cyan-500',   count: Number(c.shipments_count),          sub: 'Total shipments' },
      { path: '/material-request',   label: 'Material Requests', icon: 'ClipboardList',color: 'bg-amber-500',  count: Number(c.material_requests_count),  sub: `${c.pending_material_requests} pending` },
      { path: '/disbursement',       label: 'Disbursements',     icon: 'Wallet',       color: 'bg-teal-500',   count: Number(c.disbursements_count),      sub: `${c.pending_disbursements} pending` },
      { path: '/billing',            label: 'Invoices',          icon: 'Receipt',      color: 'bg-rose-500',   count: Number(c.invoices_count),           sub: `${c.unpaid_invoices} unpaid` },
    ];

    return res.json({ moduleCards, moduleCounts: c });
  } catch (err) {
    console.error('Dashboard summary error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── GET /dashboard/revenue?range=&branch_id= ─────────────────────────────────
// Live revenue vs expense chart data from the transactions table.
// Admin: no branch_id → all branches; branch_id=X → that branch.
// Accounting: same as admin (all-branches default unless branch_id is passed).
// Staff: always scoped to their assigned branch via getBranchContext.
router.get('/dashboard/revenue', async (req, res) => {
  try {
    const isAccounting = req.user.role === 'accounting';
    const { branchId } = await getBranchContext(req);
    // Accounting with no explicit branch_id → all branches (same as admin)
    const effectiveBranchId = (isAccounting && !req.query.branch_id) ? null : branchId;
    const bw = effectiveBranchId != null ? `AND branch_id = ${effectiveBranchId}` : '';
    const { interval, trunc, fmt } = getRangeConfig(req.query.range);

    const { rows } = await pool.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('${trunc}', date), '${fmt}') AS period,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS revenue,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
      FROM transactions
      WHERE date >= NOW() - INTERVAL '${interval}' ${bw}
      GROUP BY DATE_TRUNC('${trunc}', date)
      ORDER BY DATE_TRUNC('${trunc}', date)
    `);

    return res.json(rows.map(r => ({
      month:   r.period,
      revenue: Number(r.revenue),
      expense: Number(r.expense),
    })));
  } catch (err) {
    console.error('Revenue chart error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── GET /dashboard/logistics?range=&branch_id= ───────────────────────────────
// Live logistics volume — matches the same data sources as the Logistics pages:
//   Incoming = orders (from vendors) + deliveries (supplier deliveries)  [LogisticsIncoming]
//   Outgoing = shipments (branch-originated outgoing)                    [LogisticsOutgoing]
// Admin: no branch_id → all branches. Accounting: same. Staff: their branch.
router.get('/dashboard/logistics', async (req, res) => {
  try {
    const isAccounting = req.user.role === 'accounting';
    const { branchId } = await getBranchContext(req);
    // Accounting with no explicit branch_id → all branches (same as admin)
    const effectiveBranchId = (isAccounting && !req.query.branch_id) ? null : branchId;
    const bw = effectiveBranchId != null ? `AND branch_id = ${effectiveBranchId}` : '';
    const { interval, trunc, fmt } = getRangeConfig(req.query.range);

    const [incomingRows, outgoingRows] = await Promise.all([
      // Incoming: orders + deliveries (UNION ALL — same tables as LogisticsIncoming)
      pool.query(`
        SELECT
          TO_CHAR(DATE_TRUNC('${trunc}', event_date), '${fmt}') AS period,
          DATE_TRUNC('${trunc}', event_date) AS period_ts,
          COUNT(*) AS cnt
        FROM (
          SELECT order_date AS event_date FROM orders
          WHERE order_date >= NOW() - INTERVAL '${interval}' ${bw}
          UNION ALL
          SELECT COALESCE(eta, NOW()::date) AS event_date FROM deliveries
          WHERE COALESCE(eta, NOW()::date) >= NOW() - INTERVAL '${interval}' ${bw}
        ) inc
        GROUP BY DATE_TRUNC('${trunc}', event_date)
        ORDER BY period_ts
      `),
      // Outgoing: shipments (same source as LogisticsOutgoing)
      // COALESCE adds NOW()::date fallback so records without dates still appear
      pool.query(`
        SELECT
          TO_CHAR(DATE_TRUNC('${trunc}', COALESCE(scheduled_date, delivered_date, NOW()::date)), '${fmt}') AS period,
          DATE_TRUNC('${trunc}', COALESCE(scheduled_date, delivered_date, NOW()::date)) AS period_ts,
          COUNT(*) AS cnt
        FROM shipments
        WHERE COALESCE(scheduled_date, delivered_date, NOW()::date) >= NOW() - INTERVAL '${interval}' ${bw}
        GROUP BY DATE_TRUNC('${trunc}', COALESCE(scheduled_date, delivered_date, NOW()::date))
        ORDER BY period_ts
      `),
    ]);

    // Merge into unified period buckets, sorted chronologically
    const periodMap = {};
    incomingRows.rows.forEach(r => {
      periodMap[r.period] = { week: r.period, incoming: Number(r.cnt), outgoing: 0, _ts: r.period_ts };
    });
    outgoingRows.rows.forEach(r => {
      if (periodMap[r.period]) periodMap[r.period].outgoing = Number(r.cnt);
      else periodMap[r.period] = { week: r.period, incoming: 0, outgoing: Number(r.cnt), _ts: r.period_ts };
    });
    const summary = Object.values(periodMap)
      .sort((a, b) => new Date(a._ts) - new Date(b._ts))
      .map(({ _ts, ...rest }) => rest);

    return res.json({ summary });
  } catch (err) {
    console.error('Logistics chart error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── GET /dashboard/alerts ─────────────────────────────────────────────────────
router.get('/dashboard/alerts', async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM alerts ORDER BY id`);
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── GET /dashboard/recent-activities ─────────────────────────────────────────
// Live recent activities pulled from all operational tables.
// Admin: unfiltered (or filtered to the selected branch if ?branch_id is passed).
// Staff: always restricted to their own assigned branch; returns empty if unassigned.
router.get('/dashboard/recent-activities', async (req, res) => {
  try {
    const { branchId, isAdmin } = await getBranchContext(req);

    let bw;
    if (isAdmin && branchId == null) {
      bw = '';                               // admin, no branch selected → all activities
    } else if (branchId != null) {
      bw = `AND branch_id = ${branchId}`;   // admin with filter selected, or any staff
    } else {
      return res.json([]);                   // non-admin with no branch assigned → show nothing
    }

    const { rows } = await pool.query(`
      SELECT * FROM (
        SELECT id, 'Transaction' AS type, ref, description, status,
               TO_CHAR(date, 'Mon DD, HH24:MI') AS time, date AS sort_ts
        FROM transactions WHERE 1=1 ${bw}
        UNION ALL
        SELECT id, 'Order' AS type, ref, items AS description, status,
               TO_CHAR(order_date, 'Mon DD') AS time, order_date AS sort_ts
        FROM orders WHERE 1=1 ${bw}
        UNION ALL
        SELECT id, 'Shipment' AS type, ref, items AS description, status,
               TO_CHAR(COALESCE(scheduled_date, NOW()::date), 'Mon DD') AS time,
               COALESCE(scheduled_date, NOW()::date) AS sort_ts
        FROM shipments WHERE 1=1 ${bw}
        UNION ALL
        SELECT id, 'Invoice' AS type, ref, client AS description, status,
               TO_CHAR(issue_date, 'Mon DD') AS time, issue_date AS sort_ts
        FROM invoices WHERE 1=1 ${bw}
        UNION ALL
        SELECT id, 'Material Request' AS type, ref, dept AS description, status,
               TO_CHAR(date_requested, 'Mon DD') AS time, date_requested AS sort_ts
        FROM material_requests WHERE 1=1 ${bw}
        UNION ALL
        SELECT id, 'Disbursement' AS type, ref, purpose AS description, status,
               TO_CHAR(date_requested, 'Mon DD') AS time, date_requested AS sort_ts
        FROM disbursements WHERE 1=1 ${bw}
      ) combined
      ORDER BY sort_ts DESC NULLS LAST
      LIMIT 15
    `);

    return res.json(rows);
  } catch (err) {
    console.error('Recent activities error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── Edit Requests (approval workflow) ────────────────────────────────────────

router.get('/edit-requests', async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    let query, params;
    if (isAdmin) {
      query = `SELECT er.*, u.username AS requester_username
               FROM edit_requests er
               JOIN app_users u ON er.requested_by = u.id
               ORDER BY er.created_at DESC`;
      params = [];
    } else {
      query = `SELECT er.*, u.username AS requester_username
               FROM edit_requests er
               JOIN app_users u ON er.requested_by = u.id
               WHERE er.requested_by = $1
               ORDER BY er.created_at DESC`;
      params = [req.user.id];
    }
    const { rows } = await pool.query(query, params);
    return res.json(rows);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.post('/edit-requests', validate(editRequestCreateSchema, 'body'), async (req, res) => {
  const { table_name, record_id, proposed_data, original_data } = req.body;

  if (isNoOpEditRequest(table_name, proposed_data, original_data)) {
    return res.status(400).json({
      code: 'NO_CHANGES',
      message: 'No changes detected — nothing to submit.',
    });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO edit_requests (table_name, record_id, requested_by, requester_name, proposed_data, original_data)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [table_name, record_id, req.user.id, req.user.username, JSON.stringify(proposed_data), JSON.stringify(original_data)]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// Admin: approve or reject an edit request
router.put('/edit-requests/:id', requireAdmin, validate(idParamSchema, 'params'), async (req, res) => {
  const { id } = req.params;
  const { action } = req.body; // 'approve' | 'reject'
  if (!['approve','reject'].includes(action)) return res.status(400).json({ message: 'Action must be approve or reject.' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query('SELECT * FROM edit_requests WHERE id = $1', [id]);
    if (!rows[0]) return res.status(404).json({ message: 'Edit request not found.' });
    const er = rows[0];

    if (er.status !== 'pending') return res.status(409).json({ message: 'Request already reviewed.' });

    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    await client.query(
      `UPDATE edit_requests SET status=$1, reviewed_by=$2, reviewed_at=NOW() WHERE id=$3`,
      [newStatus, req.user.id, id]
    );

    if (action === 'approve') {
      const dataSchema = editRequestDataSchemas[er.table_name];
      if (dataSchema) {
        // Defense-in-depth: re-validate the stored proposed_data against the
        // same per-table allowlist used at submission, immediately before it
        // becomes a SET clause. Covers any future path that could populate
        // edit_requests without going through POST /edit-requests.
        const result = dataSchema.safeParse(er.proposed_data);
        if (!result.success) {
          throw new Error(`Stored proposed_data for edit request ${id} failed re-validation: ${result.error.message}`);
        }
        const proposed = result.data;
        const keys = Object.keys(proposed);
        const setParts = keys.map((k, i) => `${k} = $${i + 1}`);
        const vals = keys.map(k => (proposed[k] === '' ? null : proposed[k]));

        // Stamped by the approving admin (req.user.id), not the original
        // requester — the approver is who's actually applying the write.
        // Only some tables have these columns (see TABLES_WITH_UPDATE_AUDIT_COLUMNS).
        if (TABLES_WITH_UPDATE_AUDIT_COLUMNS.has(er.table_name)) {
          setParts.push('updated_at = NOW()', `updated_by_user_id = $${keys.length + 1}`);
          vals.push(req.user.id);
        }

        await client.query(
          `UPDATE ${er.table_name} SET ${setParts.join(', ')} WHERE id = $${vals.length + 1}`,
          [...vals, er.record_id]
        );
      }
    }

    await client.query('COMMIT');
    return res.json({ message: `Edit request ${newStatus}.` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    return res.status(500).json({ message: 'Internal server error.' });
  } finally {
    client.release();
  }
});

// ── Logistics Status Log ──────────────────────────────────────────────────────

router.get('/logistics-status-log/:table/:id', async (req, res) => {
  try {
    const { table, id } = req.params;
    const { rows } = await pool.query(
      `SELECT * FROM logistics_status_log WHERE table_name = $1 AND record_id = $2 ORDER BY processed_at DESC`,
      [table, id]
    );
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/logistics-status-log', validate(statusLogCreateSchema, 'body'), async (req, res) => {
  const { table_name, record_id, status } = req.body;
  const autoStatuses = ['finished', 'processed', 'delivered', 'completed'];
  if (!autoStatuses.some(s => status?.toLowerCase().includes(s)))
    return res.status(400).json({ message: 'Status log only recorded for terminal statuses.' });

  try {
    const { rows } = await pool.query(
      `INSERT INTO logistics_status_log (table_name, record_id, status, processed_by, processed_name)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [table_name, record_id, status, req.user.id, req.user.username]
    );
    return res.status(201).json(rows[0]);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Material Requests ─────────────────────────────────────────────────────────

router.get('/material-requests', async (req, res) => {
  try {
    const { branchId, isAdmin } = await getBranchContext(req);
    let bw;
    if (isAdmin) {
      bw = branchId != null ? `WHERE mr.branch_id = ${branchId}` : '';
    } else {
      bw = branchId != null
        ? `WHERE mr.branch_id = ${branchId} AND mr.created_by_user_id = ${req.user.id}`
        : `WHERE mr.created_by_user_id = ${req.user.id}`;
    }
    const { rows: requests } = await pool.query(
      `SELECT mr.*, u.username AS creator_username
       FROM material_requests mr
       LEFT JOIN app_users u ON mr.created_by_user_id = u.id
       ${bw} ORDER BY date_requested DESC`
    );
    const ids = requests.map(r => r.id);
    const { rows: items } = ids.length
      ? await pool.query(`SELECT * FROM material_request_items WHERE request_id = ANY($1) ORDER BY request_id`, [ids])
      : { rows: [] };
    const itemsByRequestId = new Map();
    for (const item of items) {
      if (!itemsByRequestId.has(item.request_id)) itemsByRequestId.set(item.request_id, []);
      itemsByRequestId.get(item.request_id).push(item);
    }
    return res.json(requests.map(r => ({ ...r, items: itemsByRequestId.get(r.id) || [] })));
  } catch (err) { console.error(err); return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/material-requests', validate(materialRequestCreateSchema, 'body'), async (req, res) => {
  const { ref, requested_by, dept, total_est, estimated_cost, date_requested, date_needed, status, approved_by, priority,
          request_type, from_branch, to_branch, from_branch_label, to_branch_label, note,
          payment_mode, payment_details, terms_accepted,
          project_id, project_title, project_location,
          items = [] } = req.body;

  const branchContext = await getBranchContext(req);
  const branchError = blockMultiBranchWrite(branchContext, req.query.branch_id);
  if (branchError) return res.status(400).json({ message: branchError });
  const { branchId } = branchContext;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO material_requests
         (ref, requested_by, dept, total_est, estimated_cost, date_requested, date_needed,
          status, approved_by, priority, request_type,
          from_branch, to_branch, from_branch_label, to_branch_label, note,
          created_by_user_id, branch_id, payment_mode, payment_details, terms_accepted,
          project_id, project_title, project_location)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24) RETURNING *`,
      [ref.trim(), requested_by.trim(), (dept || 'General').trim(), total_est || null, estimated_cost || null, date_requested,
       date_needed || null, status || 'pending', approved_by || null, priority || 'normal',
       request_type || null, from_branch || null, to_branch || null,
       from_branch_label || null, to_branch_label || null, note || null,
       req.user.id, branchId,
       payment_mode || null, payment_details || null, terms_accepted || false,
       project_id || null, project_title || null, project_location || null]
    );
    const newId = rows[0].id;
    if (items.length) {
      const values = [];
      const params = [];
      items.forEach((item, i) => {
        const base = i * 4;
        values.push(`($${base + 1},$${base + 2},$${base + 3},$${base + 4})`);
        params.push(newId, item.name, item.qty, item.unit);
      });
      await client.query(`INSERT INTO material_request_items (request_id, name, qty, unit) VALUES ${values.join(',')}`, params);
    }
    await client.query('COMMIT');
    const { rows: itemRows } = await pool.query(`SELECT * FROM material_request_items WHERE request_id = $1`, [newId]);
    logAudit(pool, {
      action: 'create', category: 'material_request',
      entity_type: 'material_requests', entity_id: newId,
      description: `Created material request ${ref.trim()} (${request_type || 'standard'})`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { ref: ref.trim(), status: status || 'pending', request_type: request_type || null },
    });
    return res.status(201).json({ ...rows[0], items: itemRows });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') return res.status(409).json({ message: 'Reference number already exists.' });
    console.error(err); return res.status(500).json({ message: 'Internal server error.' });
  } finally { client.release(); }
});

// ── Shared: execute stock inventory movement within a DB transaction ──────────
// Deducts from source branch, adds to destination branch.
// Throws if any item has insufficient stock.
async function executeStockTransfer(client, items, from_branch, to_branch, userId) {
  for (const item of items) {
    const { rows: updated } = await client.query(
      `UPDATE stocks SET qty = qty - $1, updated_at = NOW(), last_modified_by_user_id = $4
       WHERE id = $2 AND branch_id = $3 AND qty >= $1
       RETURNING id, qty, min_qty, sku, name, category, unit, location`,
      [item.qty, item.stock_id, from_branch, userId]
    );
    if (!updated[0]) throw new Error(`Insufficient stock or item not found for "${item.name}".`);
    const src = updated[0];

    await client.query(
      `UPDATE stocks SET status = CASE
         WHEN qty = 0 THEN 'out of stock'
         WHEN min_qty IS NOT NULL AND qty <= min_qty THEN 'low'
         ELSE 'ok' END
       WHERE id = $1`,
      [src.id]
    );

    const { rows: dest } = await client.query(
      `UPDATE stocks SET qty = qty + $1, updated_at = NOW(), last_modified_by_user_id = $3
       WHERE branch_id = $2 AND LOWER(name) = LOWER($4)
       RETURNING id, qty, min_qty`,
      [item.qty, to_branch, userId, src.name]
    );
    if (dest[0]) {
      await client.query(
        `UPDATE stocks SET status = CASE
           WHEN qty = 0 THEN 'out of stock'
           WHEN min_qty IS NOT NULL AND qty <= min_qty THEN 'low'
           ELSE 'ok' END
         WHERE id = $1`,
        [dest[0].id]
      );
    } else {
      await client.query(
        `INSERT INTO stocks
           (sku, name, category, qty, unit, min_qty, location, status,
            branch_id, created_by_user_id, updated_at, last_modified_by_user_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'ok',$8,$9,NOW(),$9)`,
        [src.sku, src.name, src.category, item.qty, src.unit, src.min_qty, src.location, to_branch, userId]
      );
    }
  }
}

// POST /stocks/transfer — admin only: immediate stock transfer with qty deduction
router.post('/stocks/transfer', requireAdminOrAccounting, validate(stockTransferCreateSchema, 'body'), async (req, res) => {
  const { ref, requested_by, from_branch, to_branch, from_branch_label, to_branch_label, items, priority, note } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await executeStockTransfer(client, items, from_branch, to_branch, req.user.id);

    // Record as an approved material request — audit: admin is both creator and approver
    const today = new Date().toISOString().split('T')[0];
    const { rows: mr } = await client.query(
      `INSERT INTO material_requests
         (ref, requested_by, dept, date_requested, status, priority, request_type,
          from_branch, to_branch, from_branch_label, to_branch_label, note,
          created_by_user_id, branch_id, approved_by_user_id, approved_at)
       VALUES ($1,$2,'Stock Transfer',$3,'approved',$4,'stock',$5,$6,$7,$8,$9,$10,$5,$10,NOW()) RETURNING *`,
      [ref, requested_by, today, priority || 'normal', from_branch, to_branch,
       from_branch_label || String(from_branch), to_branch_label || String(to_branch),
       note || null, req.user.id]
    );
    const mrId = mr[0].id;
    for (const item of items) {
      await client.query(
        `INSERT INTO material_request_items (request_id, name, qty, unit) VALUES ($1,$2,$3,$4)`,
        [mrId, item.name, item.qty, item.unit]
      );
    }

    // Logistics outgoing: auto-create a shipment record for this transfer
    const itemsSummary = items.map(i => `${i.name} (x${i.qty})`).join(', ');
    const totalQty = items.reduce((s, i) => s + Number(i.qty), 0);
    await client.query(
      `INSERT INTO shipments (ref, client, items, qty, destination, status, created_by_user_id, branch_id, to_branch_id)
       VALUES ($1,$2,$3,$4,$5,'processing',$6,$7,$8)`,
      [ref, to_branch_label || String(to_branch), itemsSummary, totalQty,
       to_branch_label || String(to_branch), req.user.id, from_branch, to_branch]
    );

    await client.query('COMMIT');
    const { rows: itemRows } = await pool.query(`SELECT * FROM material_request_items WHERE request_id = $1`, [mrId]);
    logAudit(pool, {
      action: 'create', category: 'stock_transfer',
      entity_type: 'material_requests', entity_id: mrId,
      description: `Admin stock transfer ${ref}: ${from_branch_label || from_branch} → ${to_branch_label || to_branch}`,
      performed_by_user_id: req.user.id, branch_id: from_branch,
      metadata: { ref, from_branch, to_branch, from_branch_label, to_branch_label, items },
    });
    return res.status(201).json({ ...mr[0], items: itemRows });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Stock transfer error:', err);
    return res.status(500).json({ message: err.message || 'Internal server error.' });
  } finally {
    client.release();
  }
});

router.put('/material-requests/:id', requireAdmin, validate(idParamSchema, 'params'), validate(materialRequestUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { ref, requested_by, dept, total_est, estimated_cost, date_requested, date_needed, status, approved_by, priority } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE material_requests SET ref=$1,requested_by=$2,dept=$3,total_est=$4,estimated_cost=$5,date_requested=$6,date_needed=$7,status=$8,approved_by=$9,priority=$10
       WHERE id=$11 RETURNING *`,
      [ref, requested_by, dept, total_est || null, estimated_cost || null, date_requested, date_needed || null, status, approved_by || null, priority, id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    logAudit(pool, {
      action: 'update', category: 'material_request',
      entity_type: 'material_requests', entity_id: Number(id),
      description: `Updated material request ${ref} → status: ${status}`,
      performed_by_user_id: req.user.id, branch_id: rows[0].branch_id,
      metadata: { ref, status, priority },
    });
    return res.json(rows[0]);
  } catch (err) { console.error(err); return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Orders ────────────────────────────────────────────────────────────────────

router.get('/orders', async (req, res) => {
  try {
    const { branchId } = await getBranchContext(req);
    const bw = branchId != null ? `WHERE branch_id = ${branchId}` : '';
    const { rows } = await pool.query(
      `SELECT o.*, u.username AS creator_username FROM orders o LEFT JOIN app_users u ON o.created_by_user_id = u.id ${bw} ORDER BY order_date DESC, id DESC`
    );
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/orders', validate(orderCreateSchema, 'body'), async (req, res) => {
  const { ref, platform, vendor, items, qty, unit, total_cost, order_date, est_delivery, status, tracking, branch_id } = req.body;

  const { branchId, error: branchError } = await resolveWriteBranchId(req, branch_id);
  if (branchError) return res.status(400).json({ message: branchError });
  try {
    const { rows } = await pool.query(
      `INSERT INTO orders (ref,platform,vendor,items,qty,unit,total_cost,order_date,est_delivery,status,tracking,created_by_user_id,branch_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [ref, platform||null, vendor||null, items, qty, unit||null, total_cost, order_date, est_delivery||null, status||'processing', tracking||null, req.user.id, branchId]
    );
    logAudit(pool, {
      action: 'create', category: 'order',
      entity_type: 'orders', entity_id: rows[0].id,
      description: `Created order ${ref}`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { ref, status: status || 'processing', total_cost },
    });
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Reference number already exists.' });
    console.error(err); return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.put('/orders/:id', requireAdmin, validate(idParamSchema, 'params'), validate(orderUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { ref, platform, vendor, items, qty, unit, total_cost, order_date, est_delivery, status, tracking } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE orders SET ref=$1,platform=$2,vendor=$3,items=$4,qty=$5,unit=$6,total_cost=$7,order_date=$8,est_delivery=$9,status=$10,tracking=$11 WHERE id=$12 RETURNING *`,
      [ref, platform||null, vendor||null, items, qty, unit||null, total_cost, order_date, est_delivery||null, status, tracking||null, id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    logAudit(pool, {
      action: 'update', category: 'order',
      entity_type: 'orders', entity_id: Number(id),
      description: `Updated order ${ref} → status: ${status}`,
      performed_by_user_id: req.user.id, branch_id: rows[0].branch_id,
      metadata: { ref, status },
    });
    return res.json(rows[0]);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Deliveries ────────────────────────────────────────────────────────────────

router.get('/deliveries', async (req, res) => {
  try {
    const { branchId } = await getBranchContext(req);
    const bw = branchId != null ? `WHERE branch_id = ${branchId}` : '';
    const { rows } = await pool.query(
      `SELECT d.*, u.username AS creator_username, uu.username AS updated_by_username
       FROM deliveries d
       LEFT JOIN app_users u  ON d.created_by_user_id = u.id
       LEFT JOIN app_users uu ON d.updated_by_user_id = uu.id
       ${bw} ORDER BY id DESC`
    );
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/deliveries', validate(deliveryCreateSchema, 'body'), async (req, res) => {
  const { ref, vendor, items, qty, eta, courier, status, branch_id } = req.body;
  const { branchId, error: branchError } = await resolveWriteBranchId(req, branch_id);
  if (branchError) return res.status(400).json({ message: branchError });
  try {
    const { rows } = await pool.query(
      `INSERT INTO deliveries (ref,vendor,items,qty,eta,courier,status,created_by_user_id,branch_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [ref, vendor||null, items, qty||null, eta||null, courier||null, status||'pending', req.user.id, branchId]
    );
    logAudit(pool, {
      action: 'create', category: 'delivery',
      entity_type: 'deliveries', entity_id: rows[0].id,
      description: `Created delivery ${ref}`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { ref, status: status || 'pending' },
    });
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Reference number already exists.' });
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.put('/deliveries/:id', requireAdmin, validate(idParamSchema, 'params'), validate(deliveryUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { ref, vendor, items, qty, eta, courier, status } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE deliveries SET ref=$1,vendor=$2,items=$3,qty=$4,eta=$5,courier=$6,status=$7,updated_at=NOW(),updated_by_user_id=$9 WHERE id=$8 RETURNING *`,
      [ref, vendor||null, items, qty||null, eta||null, courier||null, status, id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    logAudit(pool, {
      action: 'update', category: 'delivery',
      entity_type: 'deliveries', entity_id: Number(id),
      description: `Updated delivery ${ref} → status: ${status}`,
      performed_by_user_id: req.user.id, branch_id: rows[0].branch_id,
      metadata: { ref, status },
    });
    return res.json(rows[0]);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Shipments ─────────────────────────────────────────────────────────────────

router.get('/shipments', async (req, res) => {
  try {
    const { branchId, isAdmin, branchIds } = await getBranchContext(req);
    const view = req.query.view; // 'outgoing' | 'incoming' | undefined
    const userId = parseInt(req.user.id, 10); // ensure integer for safe SQL interpolation

    let bw = '';
    if (branchId != null) {
      if (view === 'outgoing') {
        if (isAdmin) {
          // Admin: all outgoing from this branch
          bw = `WHERE s.branch_id = ${branchId}`;
        } else {
          // Staff: all shipments they personally created/initiated.
          // Do NOT add branch_id here — the shipment's branch_id comes from d.from_branch
          // (JSONB, set at form submission) while branchId here comes from user_branches
          // (resolved at query time). These diverge when from_branch != user's branch row,
          // making approved transfers invisible. created_by_user_id is the reliable link.
          bw = `WHERE s.created_by_user_id = ${userId}`;
        }
      } else if (view === 'incoming') {
        if (isAdmin) {
          // Admin: all in-transit or delivered shipments to this branch
          bw = `WHERE s.to_branch_id = ${branchId} AND s.status IN ('on shipping', 'delivered')`;
        } else {
          // v4.9 fix: for staff, ALWAYS use the first branch from user_branches directly,
          // ignoring req.query.branch_id. branchParam() in the frontend reads
          // localStorage.active_branch_id, which is written by the admin BranchSelector.
          // A stale value there causes getBranchContext to resolve a wrong branch for
          // multi-branch staff (branchIds.length > 1 triggers the query-param path).
          // For incoming, staff must always see shipments destined to their DB-assigned branch.
          const staffBranchId = branchIds[0] ?? null;

          console.log(
            `[GET /shipments incoming staff diag]` +
            ` req.user.id=${req.user.id}` +
            ` req.query.branch_id=${req.query.branch_id}` +
            ` getBranchContext_branchId=${branchId}` +
            ` user_branches[0]=${staffBranchId}` +
            ` all_user_branchIds=${JSON.stringify(branchIds)}` +
            ` userId=${userId}`
          );

          if (staffBranchId == null) {
            console.log(`[GET /shipments incoming staff diag] no branch assigned — returning []`);
            return res.json([]);
          }

          // Also log what shipments exist for this branch so we can compare to_branch_id
          pool.query(
            `SELECT id, to_branch_id, status, received_by_user_id FROM shipments WHERE to_branch_id = $1`,
            [staffBranchId]
          ).then(({ rows: diagRows }) => {
            console.log(
              `[GET /shipments incoming staff diag] shipments with to_branch_id=${staffBranchId}:`,
              JSON.stringify(diagRows)
            );
          }).catch(() => {});

          // Branch-transfer leg: staff sees shipments destined to their branch.
          // Project-deployment leg: staff sees project shipments where their user id
          //   appears in projects.employees JSONB array as {id: N, ...} objects.
          //   Uses text extraction (emp->>'id') so it works whether the id was stored
          //   as a JSON number or a JSON string (both convert to text for comparison).
          bw = `WHERE (
                  (s.to_branch_id = ${staffBranchId}
                   AND s.status IN ('on shipping', 'delivered')
                   AND (s.received_by_user_id IS NULL OR s.received_by_user_id = ${userId}))
                  OR
                  (s.project_id IS NOT NULL
                   AND s.status IN ('processing', 'on shipping', 'delivered')
                   AND (s.received_by_user_id IS NULL OR s.received_by_user_id = ${userId})
                   AND EXISTS (
                     SELECT 1 FROM projects p, jsonb_array_elements(p.employees) AS emp
                     WHERE p.id = s.project_id
                     AND (emp->>'id')::text = '${userId}'
                   ))
                )`;

          // Diagnostic: show ALL project-linked shipments with match result for this user
          pool.query(
            `SELECT s.id, s.ref, s.project_id, s.status,
                    p.employees AS project_employees,
                    EXISTS (
                      SELECT 1 FROM jsonb_array_elements(p.employees) AS emp
                      WHERE (emp->>'id')::text = $1::text
                    ) AS is_assigned_employee
             FROM shipments s
             JOIN projects p ON p.id = s.project_id
             WHERE s.project_id IS NOT NULL`,
            [String(userId)]
          ).then(({ rows: projRows }) => {
            console.log(
              `[project incoming] userId=${userId} — project shipments found: ${projRows.length}`
            );
            projRows.forEach(r => {
              console.log(
                `[project incoming] shipment id=${r.id} ref=${r.ref} project_id=${r.project_id}` +
                ` status=${r.status} employees=${JSON.stringify(r.project_employees)}` +
                ` is_assigned=${r.is_assigned_employee}`
              );
            });
          }).catch(projErr => {
            console.error(`[project incoming] diagnostic failed:`, projErr.message);
          });
        }
      } else {
        // Default: union (admin overview or unspecified)
        bw = `WHERE (s.branch_id = ${branchId} OR s.to_branch_id = ${branchId})`;
      }
    }

    const { rows } = await pool.query(
      `SELECT s.*, u.username AS creator_username, u.email AS creator_email,
              r.username AS received_by_username, r.email AS received_by_email,
              b.branch_name AS from_branch_name,
              tb.branch_name AS to_branch_name
       FROM shipments s
       LEFT JOIN app_users u  ON s.created_by_user_id = u.id
       LEFT JOIN app_users r  ON s.received_by_user_id = r.id
       LEFT JOIN branches  b  ON s.branch_id = b.id
       LEFT JOIN branches  tb ON s.to_branch_id = tb.id
       ${bw} ORDER BY s.id DESC`
    );
    console.log(`[GET /shipments] view=${view} branchId=${branchId} userId=${userId} isAdmin=${isAdmin} WHERE="${bw}" rows=${rows.length}`);
    return res.json(rows);
  } catch (err) {
    console.error('GET /shipments error:', err.message);
    return res.status(500).json({ message: err.message || 'Internal server error.' });
  }
});

router.get('/shipments/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.*, u.username AS creator_username, u.email AS creator_email,
              r.username AS received_by_username, r.email AS received_by_email,
              b.branch_name AS from_branch_name,
              tb.branch_name AS to_branch_name
       FROM shipments s
       LEFT JOIN app_users u  ON s.created_by_user_id = u.id
       LEFT JOIN app_users r  ON s.received_by_user_id = r.id
       LEFT JOIN branches  b  ON s.branch_id = b.id
       LEFT JOIN branches  tb ON s.to_branch_id = tb.id
       WHERE s.id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Shipment not found.' });
    return res.json(rows[0]);
  } catch (err) {
    console.error('GET /shipments/:id error:', err.message);
    return res.status(500).json({ message: err.message || 'Internal server error.' });
  }
});

router.post('/shipments', validate(shipmentCreateSchema, 'body'), async (req, res) => {
  const { ref, client, items, qty, destination, carrier, weight, scheduled_date, delivered_date, status, tracking, driver, vehicle, value, to_branch_id, project_id } = req.body;
  const branchContext = await getBranchContext(req);
  const branchError = blockMultiBranchWrite(branchContext, req.query.branch_id);
  if (branchError) return res.status(400).json({ message: branchError });
  const { branchId } = branchContext;
  try {
    const { rows } = await pool.query(
      `INSERT INTO shipments (ref,client,items,qty,destination,carrier,weight,scheduled_date,delivered_date,status,tracking,driver,vehicle,value,created_by_user_id,branch_id,to_branch_id,project_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
      [ref, client, items, qty||null, destination||null, carrier||null, weight||null,
       scheduled_date||null, delivered_date||null,
       status||'processing', tracking||null, driver||null, vehicle||null, value||null, req.user.id, branchId,
       to_branch_id||null,
       project_id||null]
    );
    logAudit(pool, {
      action: 'create', category: 'shipment',
      entity_type: 'shipments', entity_id: rows[0].id,
      description: `Created shipment ${ref} → ${destination || 'unknown'}`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { ref, status: status || 'processing', destination: destination || null },
    });
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Reference number already exists.' });
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.put('/shipments/:id', requireAdmin, validate(idParamSchema, 'params'), validate(shipmentUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { ref, client, items, qty, destination, carrier, weight, scheduled_date, delivered_date, status, tracking, driver, vehicle, value,
          ship_type, lalamove_link, bus_company, bus_number, shipping_number, conductor_phone,
          received_by_user_id, to_branch_id } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE shipments SET ref=$1,client=$2,items=$3,qty=$4,destination=$5,carrier=$6,weight=$7,scheduled_date=$8,delivered_date=$9,status=$10,tracking=$11,driver=$12,vehicle=$13,value=$14,
       ship_type=$15,lalamove_link=$16,bus_company=$17,bus_number=$18,shipping_number=$19,conductor_phone=$20,
       received_by_user_id=$21::integer,
       received_at = CASE WHEN $21::integer IS NOT NULL AND received_at IS NULL THEN NOW() ELSE received_at END,
       to_branch_id = COALESCE($23::integer, to_branch_id)
       WHERE id=$22 RETURNING *`,
      [ref, client, items, qty||null, destination||null, carrier||null, weight||null,
       scheduled_date||null, delivered_date||null,
       status, tracking||null, driver||null, vehicle||null, value||null,
       ship_type||null, lalamove_link||null, bus_company||null, bus_number||null, shipping_number||null, conductor_phone||null,
       received_by_user_id||null, id,
       to_branch_id||null]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    // Re-fetch with all JOINs so caller gets enriched row (receiver name, from_branch_name).
    // Falls back to the bare UPDATE result if the enrichment query fails (e.g. migration not yet run).
    try {
      const { rows: enriched } = await pool.query(
        `SELECT s.*, u.username AS creator_username, u.email AS creator_email,
                r.username AS received_by_username, r.email AS received_by_email,
                b.branch_name AS from_branch_name,
                tb.branch_name AS to_branch_name
         FROM shipments s
         LEFT JOIN app_users u  ON s.created_by_user_id = u.id
         LEFT JOIN app_users r  ON s.received_by_user_id = r.id
         LEFT JOIN branches  b  ON s.branch_id = b.id
         LEFT JOIN branches  tb ON s.to_branch_id = tb.id
         WHERE s.id = $1`,
        [rows[0].id]
      );
      const finalRow = enriched[0] || rows[0];
      logAudit(pool, {
        action: received_by_user_id ? 'update' : 'update', category: 'shipment',
        entity_type: 'shipments', entity_id: Number(id),
        description: received_by_user_id
          ? `Received shipment ${ref} (received by user id=${received_by_user_id})`
          : `Updated shipment ${ref} → status: ${status}`,
        performed_by_user_id: req.user.id, branch_id: finalRow.branch_id,
        metadata: { ref, status, received_by_user_id: received_by_user_id || null },
      });

      // Notify destination-branch users when a shipment goes "on shipping"
      if (status === 'on shipping' && finalRow.to_branch_id) {
        notifyBranchUsers(pool, finalRow.to_branch_id, {
          title: 'Shipment En Route',
          message: `Shipment ${ref} is now on its way to your branch.`,
          category: 'shipment',
          entity_type: 'shipments',
          entity_id: Number(id),
        });
      }
      // Notify the shipment creator when it is received for the first time
      if (received_by_user_id && finalRow.created_by_user_id && finalRow.received_at) {
        createNotification(pool, {
          user_id: finalRow.created_by_user_id,
          title: 'Shipment Received',
          message: `Your shipment ${ref} has been received at the destination.`,
          category: 'shipment',
          entity_type: 'shipments',
          entity_id: Number(id),
        });
      }

      return res.json(finalRow);
    } catch (_) {
      logAudit(pool, {
        action: 'update', category: 'shipment',
        entity_type: 'shipments', entity_id: Number(id),
        description: `Updated shipment ${ref} → status: ${status}`,
        performed_by_user_id: req.user.id,
        metadata: { ref, status },
      });
      return res.json(rows[0]);
    }
  } catch (err) {
    console.error('PUT /shipments/:id error:', err.message);
    return res.status(500).json({ message: err.message || 'Internal server error.' });
  }
});

// ── Disbursements ─────────────────────────────────────────────────────────────

router.get('/disbursements', async (req, res) => {
  try {
    const isAccounting = req.user.role === 'accounting';
    const { branchId } = await getBranchContext(req);
    // Accounting sees all branches (no filter); admin branchId is null when no branch selected; staff filtered by their branch
    const bw = (!isAccounting && branchId != null) ? `WHERE d.branch_id = ${branchId}` : '';
    const { rows } = await pool.query(
      `SELECT d.*, TO_CHAR(d.date_requested, 'YYYY-MM-DD') AS date_requested,
              u.username AS creator_username,
              b.branch_name
       FROM disbursements d
       LEFT JOIN app_users u ON d.created_by_user_id = u.id
       LEFT JOIN branches b ON d.branch_id = b.id
       ${bw}
       ORDER BY d.date_requested DESC`
    );
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/disbursements', requireAdmin, validate(disbursementCreateSchema, 'body'), async (req, res) => {
  const { ref, requested_by, dept, purpose, amount, date_requested, date_disbursed, status, category, account } = req.body;
  const { branchId } = await getBranchContext(req);
  try {
    const { rows } = await pool.query(
      `INSERT INTO disbursements (ref,requested_by,dept,purpose,amount,date_requested,date_disbursed,status,category,account,created_by_user_id,branch_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [ref, requested_by, dept, purpose, amount, date_requested,
       date_disbursed||null, status||'pending', category, account||null, req.user.id, branchId]
    );
    logAudit(pool, {
      action: 'create', category: 'disbursement',
      entity_type: 'disbursements', entity_id: rows[0].id,
      description: `Created disbursement ${ref} — ${purpose}`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { ref, amount, status: status || 'pending', category },
    });
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Reference number already exists.' });
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.put('/disbursements/:id', requireAccounting, validate(idParamSchema, 'params'), validate(disbursementUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { ref, requested_by, dept, purpose, amount, date_requested, date_disbursed, status, category, account } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE disbursements SET ref=$1,requested_by=$2,dept=$3,purpose=$4,amount=$5,date_requested=$6,date_disbursed=$7,status=$8,category=$9,account=$10 WHERE id=$11 RETURNING *`,
      [ref, requested_by, dept, purpose, amount, date_requested, date_disbursed||null, status, category, account||null, id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    // When funds are disbursed, advance the linked fund-request material_request to 'approved'
    if (status === 'disbursed' && ref) {
      await pool.query(
        `UPDATE material_requests SET status='approved'
         WHERE ref=$1 AND request_type='fund' AND status='waiting for disbursement'`,
        [ref]
      );
    }
    logAudit(pool, {
      action: status === 'disbursed' ? 'approve' : 'update', category: 'disbursement',
      entity_type: 'disbursements', entity_id: Number(id),
      description: status === 'disbursed'
        ? `Disbursed funds for ${ref} — Php ${amount.toLocaleString()}`
        : `Updated disbursement ${ref} → status: ${status}`,
      performed_by_user_id: req.user.id, branch_id: rows[0].branch_id,
      metadata: { ref, amount, status },
    });

    // Notify the disbursement creator when funds are disbursed
    if (status === 'disbursed' && rows[0].created_by_user_id) {
      createNotification(pool, {
        user_id: rows[0].created_by_user_id,
        title: 'Funds Disbursed',
        message: `Your disbursement request${ref ? ` (ref: ${ref})` : ''} has been processed and funds have been released.`,
        category: 'disbursement',
        entity_type: 'disbursements',
        entity_id: Number(id),
      });
    }

    return res.json(rows[0]);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Transactions ──────────────────────────────────────────────────────────────

router.get('/transactions', async (req, res) => {
  try {
    const { branchId } = await getBranchContext(req);
    const bw = branchId != null ? `WHERE branch_id = ${branchId}` : '';
    const { rows } = await pool.query(
      `SELECT t.*, u.username AS creator_username FROM transactions t LEFT JOIN app_users u ON t.created_by_user_id = u.id ${bw} ORDER BY date DESC`
    );
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/transactions', validate(transactionCreateSchema, 'body'), async (req, res) => {
  const { ref, date, description, category, type, amount, status } = req.body;
  const branchContext = await getBranchContext(req);
  const branchError = blockMultiBranchWrite(branchContext, req.query.branch_id);
  if (branchError) return res.status(400).json({ message: branchError });
  const { branchId } = branchContext;
  try {
    const { rows } = await pool.query(
      `INSERT INTO transactions (ref,date,description,category,type,amount,status,created_by_user_id,branch_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [ref, date, description, category, type, amount, status||'completed', req.user.id, branchId]
    );
    logAudit(pool, {
      action: 'create', category: 'transaction',
      entity_type: 'transactions', entity_id: rows[0].id,
      description: `Created ${type} transaction ${ref} — Php ${amount.toLocaleString()}`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { ref, type, amount, category },
    });
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'Reference number already exists.' });
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.put('/transactions/:id', requireAdmin, validate(idParamSchema, 'params'), validate(transactionUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { ref, date, description, category, type, amount, status } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE transactions SET ref=$1,date=$2,description=$3,category=$4,type=$5,amount=$6,status=$7 WHERE id=$8 RETURNING *`,
      [ref, date, description, category, type, amount, status, id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    logAudit(pool, {
      action: 'update', category: 'transaction',
      entity_type: 'transactions', entity_id: Number(id),
      description: `Updated transaction ${ref} → status: ${status}`,
      performed_by_user_id: req.user.id, branch_id: rows[0].branch_id,
      metadata: { ref, type, amount, status },
    });
    return res.json(rows[0]);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Invoices ──────────────────────────────────────────────────────────────────

router.get('/invoices', async (req, res) => {
  try {
    const { branchId } = await getBranchContext(req);
    const bw = branchId != null ? `WHERE branch_id = ${branchId}` : '';
    const { rows: invoices } = await pool.query(
      `SELECT i.*, u.username AS creator_username FROM invoices i LEFT JOIN app_users u ON i.created_by_user_id = u.id ${bw} ORDER BY issue_date DESC`
    );
    const ids = invoices.map(inv => inv.id);
    const { rows: items } = ids.length
      ? await pool.query(`SELECT * FROM invoice_items WHERE invoice_id = ANY($1) ORDER BY invoice_id`, [ids])
      : { rows: [] };
    const itemsByInvoiceId = new Map();
    for (const item of items) {
      if (!itemsByInvoiceId.has(item.invoice_id)) itemsByInvoiceId.set(item.invoice_id, []);
      itemsByInvoiceId.get(item.invoice_id).push(item);
    }
    return res.json(invoices.map(inv => ({ ...inv, items: itemsByInvoiceId.get(inv.id) || [] })));
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/invoices', validate(invoiceCreateSchema, 'body'), async (req, res) => {
  const { ref, client, address, subtotal, tax, total, issue_date, due_date, paid_date, status, payment_method, items } = req.body;
  const branchContext = await getBranchContext(req);
  const branchError = blockMultiBranchWrite(branchContext, req.query.branch_id);
  if (branchError) return res.status(400).json({ message: branchError });
  const { branchId } = branchContext;

  const dbClient = await pool.connect();
  try {
    await dbClient.query('BEGIN');
    const { rows } = await dbClient.query(
      `INSERT INTO invoices (ref,client,address,subtotal,tax,total,issue_date,due_date,paid_date,status,payment_method,created_by_user_id,branch_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [ref, client, address, subtotal, tax, total,
       issue_date, due_date, paid_date||null, status||'unpaid', payment_method||null, req.user.id, branchId]
    );
    const newId = rows[0].id;
    if (items.length) {
      const values = [];
      const params = [];
      items.forEach((item, i) => {
        const base = i * 5;
        values.push(`($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5})`);
        params.push(newId, item.description, item.quantity, item.unit_price, item.total);
      });
      await dbClient.query(`INSERT INTO invoice_items (invoice_id,description,quantity,unit_price,total) VALUES ${values.join(',')}`, params);
    }
    await dbClient.query('COMMIT');
    const { rows: itemRows } = await pool.query(`SELECT * FROM invoice_items WHERE invoice_id = $1`, [newId]);
    logAudit(pool, {
      action: 'create', category: 'invoice',
      entity_type: 'invoices', entity_id: newId,
      description: `Created invoice ${ref} for ${client} — Php ${total.toLocaleString()}`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { ref, client, total, status: status || 'unpaid' },
    });
    return res.status(201).json({ ...rows[0], items: itemRows });
  } catch (err) {
    await dbClient.query('ROLLBACK');
    if (err.code === '23505') return res.status(409).json({ message: 'Reference number already exists.' });
    console.error(err); return res.status(500).json({ message: 'Internal server error.' });
  } finally { dbClient.release(); }
});

router.put('/invoices/:id', requireAdmin, validate(idParamSchema, 'params'), validate(invoiceUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { ref, client, address, subtotal, tax, total, issue_date, due_date, paid_date, status, payment_method } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE invoices SET ref=$1,client=$2,address=$3,subtotal=$4,tax=$5,total=$6,issue_date=$7,due_date=$8,paid_date=$9,status=$10,payment_method=$11 WHERE id=$12 RETURNING *`,
      [ref, client, address, subtotal, tax, total, issue_date, due_date, paid_date||null, status, payment_method||null, id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Record not found.' });
    logAudit(pool, {
      action: 'update', category: 'invoice',
      entity_type: 'invoices', entity_id: Number(id),
      description: `Updated invoice ${ref} → status: ${status}`,
      performed_by_user_id: req.user.id, branch_id: rows[0].branch_id,
      metadata: { ref, status, total },
    });
    return res.json(rows[0]);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Stocks (Warehouse) ────────────────────────────────────────────────────────

// GET /stocks — all authenticated users, filtered by active branch.
// When an explicit ?branch_id is provided (e.g. from the stock-transfer picker),
// use it directly so non-admin users can browse stocks on any branch.
// getBranchContext ignores this param for single-branch users, causing stale results.
//
// No explicit ?branch_id, multi-branch non-admin (staff/accounting with 2+
// user_branches rows): read scoping covers every assigned branch, not one.
// getBranchContext's own branchId field is write-attribution's "which single
// branch does a new record belong to" answer (correctly a single value there,
// per getBranchDesignation()/BranchDesignationSelector on the client) — reusing
// it here for reads silently narrowed multi-branch accounts to whichever
// assigned branch has the lowest id. Using branchIds (the full assigned set,
// already returned by getBranchContext) instead, only for this one query.
router.get('/stocks', async (req, res) => {
  try {
    const explicitBranch = parseInt(req.query.branch_id, 10);
    let bw = '';
    let params = [];
    if (explicitBranch) {
      bw = 'WHERE s.branch_id = $1';
      params = [explicitBranch];
    } else {
      const { branchId, isAdmin, branchIds } = await getBranchContext(req);
      if (!isAdmin && branchIds.length > 1) {
        bw = 'WHERE s.branch_id = ANY($1)';
        params = [branchIds];
      } else if (branchId != null) {
        bw = 'WHERE s.branch_id = $1';
        params = [branchId];
      }
      // else: admin with no branch_id (sees everything, unchanged), or a
      // non-admin with zero assigned branches (pre-existing edge case,
      // unchanged) — both already fall through to no filter.
    }
    const { rows } = await pool.query(
      `SELECT s.*,
              b.branch_name,
              cu.username AS created_by_username,
              CASE
                WHEN mu.username IS NOT NULL AND mu.email IS NOT NULL
                  THEN mu.username || ' (' || mu.email || ')'
                WHEN mu.username IS NOT NULL
                  THEN mu.username
                ELSE NULL
              END AS last_modified_by_display
       FROM stocks s
       LEFT JOIN branches b   ON s.branch_id                = b.id
       LEFT JOIN app_users cu ON s.created_by_user_id       = cu.id
       LEFT JOIN app_users mu ON s.last_modified_by_user_id = mu.id
       ${bw}
       ORDER BY s.name`,
      params
    );
    return res.json(rows);
  } catch (err) {
    console.error('Fetch stocks error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// POST /stocks — admin only
router.post('/stocks', requireAdminOrAccounting, validate(stockCreateSchema, 'body'), async (req, res) => {
  const { sku, name, category, qty, unit, min_qty, location, last_updated } = req.body;

  const { branchId } = await getBranchContext(req);
  try {
    const { rows: inserted } = await pool.query(
      `INSERT INTO stocks
         (sku, name, category, qty, unit, min_qty, location, last_updated,
          branch_id, created_by_user_id, updated_at, last_modified_by_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW(),$10) RETURNING id`,
      [
        sku.trim(), name.trim(), category || null, Number(qty),
        unit || null, min_qty != null ? Number(min_qty) : null,
        location || null,
        last_updated && isValidDate(last_updated) ? last_updated : null,
        branchId, req.user.id,
      ]
    );
    // Re-fetch with the same enriched shape as GET /stocks so the frontend
    // row is complete (branch_name, last_modified_by_display, updated_at).
    const { rows } = await pool.query(
      `SELECT s.*,
              b.branch_name,
              cu.username AS created_by_username,
              CASE
                WHEN mu.username IS NOT NULL AND mu.email IS NOT NULL
                  THEN mu.username || ' (' || mu.email || ')'
                WHEN mu.username IS NOT NULL THEN mu.username
                ELSE NULL
              END AS last_modified_by_display
       FROM stocks s
       LEFT JOIN branches b   ON s.branch_id                = b.id
       LEFT JOIN app_users cu ON s.created_by_user_id       = cu.id
       LEFT JOIN app_users mu ON s.last_modified_by_user_id = mu.id
       WHERE s.id = $1`,
      [inserted[0].id]
    );
    logAudit(pool, {
      action: 'create', category: 'stock',
      entity_type: 'stocks', entity_id: rows[0].id,
      description: `Added stock item "${name.trim()}" (SKU: ${sku.trim()}) qty=${Number(qty)}`,
      performed_by_user_id: req.user.id, branch_id: branchId,
      metadata: { sku: sku.trim(), name: name.trim(), qty: Number(qty), category: category || null },
    });
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'SKU already exists.' });
    console.error('Create stock error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// PUT /stocks/:id — admin only
router.put('/stocks/:id', requireAdminOrAccounting, validate(idParamSchema, 'params'), validate(stockUpdateSchema, 'body'), async (req, res) => {
  const { id } = req.params;
  const { sku, name, category, qty, unit, min_qty, location, last_updated } = req.body;

  try {
    const { rows } = await pool.query(
      `UPDATE stocks
       SET sku=$1, name=$2, category=$3, qty=$4, unit=$5, min_qty=$6, location=$7, last_updated=$8,
           updated_at=NOW(), last_modified_by_user_id=$9
       WHERE id=$10 RETURNING *`,
      [
        sku.trim(), name.trim(), category || null, Number(qty),
        unit || null, min_qty != null ? Number(min_qty) : null,
        location || null,
        last_updated && isValidDate(last_updated) ? last_updated : null,
        req.user.id, id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Stock item not found.' });
    logAudit(pool, {
      action: 'update', category: 'stock',
      entity_type: 'stocks', entity_id: Number(id),
      description: `Updated stock item "${name.trim()}" (SKU: ${sku.trim()}) qty=${Number(qty)}`,
      performed_by_user_id: req.user.id, branch_id: rows[0].branch_id,
      metadata: { sku: sku.trim(), name: name.trim(), qty: Number(qty) },
    });
    return res.json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ message: 'SKU already exists.' });
    console.error('Update stock error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// DELETE /stocks/:id — admin only
router.delete('/stocks/:id', requireAdminOrAccounting, validate(idParamSchema, 'params'), async (req, res) => {
  const { id } = req.params;
  try {
    const { rowCount } = await pool.query(`DELETE FROM stocks WHERE id = $1`, [id]);
    if (rowCount === 0) return res.status(404).json({ message: 'Stock item not found.' });
    return res.json({ message: 'Stock item deleted.' });
  } catch (err) {
    console.error('Delete stock error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── Branches (for branch selector) ───────────────────────────────────────────

router.get('/my-branches', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT b.id, b.branch_name, b.branch_code, b.city
       FROM user_branches ub JOIN branches b ON ub.branch_id = b.id
       WHERE ub.user_id = $1 AND b.is_active = true ORDER BY b.branch_name`,
      [req.user.id]
    );
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// All authenticated users can fetch all branches (employees need it for branch switcher)
router.get('/all-branches', async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT id, branch_name, branch_code, city FROM branches WHERE is_active=true ORDER BY branch_name`);
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Incoming Requests (admin approval queue) ──────────────────────────────────
// GET  /incoming-requests       — admin sees all; employee sees own
// POST /incoming-requests       — employee submits a new request (status = pending)
// PUT  /incoming-requests/:id   — admin approves or rejects

// Admin + accounting only — staff has no legitimate UI path to this page
// (fetchIncomingRequests() is only ever called from IncomingRequest.jsx,
// itself gated to admin/accounting) and no use case even for their own
// submissions, which already show up correctly-scoped in the underlying
// resource's own list (e.g. GET /material-requests). Explicit 403 here
// instead of an implicit "everyone else sees only their own" fallback,
// matching every other role-restricted page in this file rather than being
// the one exception that fails open for any future role.
router.get('/incoming-requests', requireAdminOrAccounting, async (req, res) => {
  try {
    let rows;
    // Admin: everything, unconditionally — no branch concept applies to admin.
    if (req.user.role === 'admin') {
      const result = await pool.query(`
        SELECT ir.*, u.username AS submitted_by, b.branch_name
        FROM incoming_requests ir
        LEFT JOIN app_users u ON ir.submitted_by_user_id = u.id
        LEFT JOIN branches b ON ir.branch_id = b.id
        ORDER BY
          CASE WHEN ir.status = 'pending' THEN 0 ELSE 1 END,
          ir.created_at DESC
      `);
      rows = result.rows;
    } else {
      // accounting — requireAdminOrAccounting guarantees no other role
      // reaches here. Scoped to this account's actual user_branches
      // assignments, not a blanket "same as admin" grant — a single-branch
      // accounting account was previously seeing every branch's requests,
      // not just their own.
      const { branchIds } = await getBranchContext(req);
      const result = await pool.query(`
        SELECT ir.*, u.username AS submitted_by, b.branch_name
        FROM incoming_requests ir
        LEFT JOIN app_users u ON ir.submitted_by_user_id = u.id
        LEFT JOIN branches b ON ir.branch_id = b.id
        WHERE ir.branch_id = ANY($1)
        ORDER BY
          CASE WHEN ir.status = 'pending' THEN 0 ELSE 1 END,
          ir.created_at DESC
      `, [branchIds]);
      rows = result.rows;
    }
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/incoming-requests', validateIncomingRequestModule, async (req, res) => {
  try {
    const { module, ref, request_data } = req.body;
    if (!module || !request_data) {
      return res.status(400).json({ message: 'module and request_data are required.' });
    }
    const { branchId } = await getBranchContext(req);
    const { rows } = await pool.query(
      `INSERT INTO incoming_requests (module, ref, request_data, branch_id, submitted_by_user_id, status)
       VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
      [module, ref || null, JSON.stringify(request_data), branchId, req.user.id]
    );

    // Notify all admins when a fund request is submitted for approval
    if (module === 'fund_request') {
      notifyAdmins(pool, {
        title: 'New Fund Request Pending',
        message: `A fund request${ref ? ` (ref: ${ref})` : ''} has been submitted and requires approval.`,
        category: 'approval',
        entity_type: 'incoming_requests',
        entity_id: rows[0].id,
      });
    }

    return res.status(201).json(rows[0]);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

router.put('/incoming-requests/:id', requireAdminOrAccounting, validate(idParamSchema, 'params'), async (req, res) => {
  try {
    const { action, note } = req.body;
    if (!['approved', 'rejected'].includes(action)) {
      return res.status(400).json({ message: 'action must be "approved" or "rejected".' });
    }

    const { rows: existing } = await pool.query(
      `SELECT * FROM incoming_requests WHERE id = $1`, [req.params.id]
    );
    if (!existing.length) return res.status(404).json({ message: 'Request not found.' });
    if (existing[0].status !== 'pending') {
      return res.status(409).json({ message: 'Request has already been reviewed.' });
    }

    let updatedRow;

    if (action === 'rejected') {
      // No module-specific writes for a rejection — a plain status update is
      // sufficient and needs no transaction.
      const { rows } = await pool.query(
        `UPDATE incoming_requests
         SET status = $1, review_note = $2, reviewed_by_user_id = $3, reviewed_at = NOW()
         WHERE id = $4 RETURNING *`,
        [action, note || null, req.user.id, req.params.id]
      );
      updatedRow = rows[0];
    } else {
      // action === 'approved' — the status update and the module-specific
      // business write must succeed or fail together. Previously the status
      // update ran on a separate, already-committed pool.query() before this
      // block, so a failure in the module INSERT (caught below) still left
      // the request marked 'approved' with a 200 response, even though the
      // actual business data was rolled back — reporting success on a write
      // that never happened. Moving the status update onto the same
      // transaction client fixes that: if anything below throws, ROLLBACK
      // undoes the status change too, and the client gets an error instead
      // of a false "approved".
      let d          = existing[0].request_data;
      const mod      = existing[0].module;
      const branchId = existing[0].branch_id;
      const userId   = existing[0].submitted_by_user_id;

      // Defense-in-depth: re-validate the stored request_data against the
      // same per-module schema used at submission, before touching the DB
      // for this approval at all. Same reasoning as edit-requests — rows
      // can land in this table without going through POST /incoming-requests
      // (this session's own testing did exactly that, via direct SQL
      // inserts). Modules without a schema yet are skipped here too,
      // matching POST /incoming-requests' same incremental-rollout behavior.
      const moduleSchema = incomingRequestModuleSchemas[mod];
      if (moduleSchema) {
        const result = moduleSchema.safeParse(d);
        if (!result.success) {
          return res.status(500).json({
            message: 'Approval failed while applying the change — the request has not been approved.',
          });
        }
        d = result.data;
      }

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        const { rows } = await client.query(
          `UPDATE incoming_requests
           SET status = $1, review_note = $2, reviewed_by_user_id = $3, reviewed_at = NOW()
           WHERE id = $4 RETURNING *`,
          [action, note || null, req.user.id, req.params.id]
        );
        updatedRow = rows[0];

        if (mod === 'material_requests') {
          const { rows: mr } = await client.query(
            `INSERT INTO material_requests
               (ref, requested_by, dept, total_est, estimated_cost, date_requested, date_needed,
                status, approved_by, priority, created_by_user_id, branch_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
            [d.ref, d.requested_by, d.dept, d.total_est||null, d.estimated_cost||null,
             d.date_requested, d.date_needed||null, d.status||'pending',
             d.approved_by||null, d.priority||'normal', userId, branchId]
          );
          const newId = mr[0].id;
          const items = Array.isArray(d.items) ? d.items : [];
          for (const item of items) {
            await client.query(
              `INSERT INTO material_request_items (request_id, name, qty, unit) VALUES ($1,$2,$3,$4)`,
              [newId, item.name, item.qty, item.unit || 'pcs']
            );
          }

        } else if (mod === 'orders') {
          await client.query(
            `INSERT INTO orders
               (ref, platform, vendor, items, qty, unit, total_cost, order_date,
                est_delivery, status, tracking, created_by_user_id, branch_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
            [d.ref, d.platform||null, d.vendor||null, d.items, Number(d.qty)||0,
             d.unit||null, Number(d.total_cost)||0, d.order_date,
             d.est_delivery||null, d.status||'processing', d.tracking||null, userId, branchId]
          );

        } else if (mod === 'deliveries') {
          await client.query(
            `INSERT INTO deliveries
               (ref, vendor, items, qty, eta, courier, status, created_by_user_id, branch_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [d.ref, d.vendor||null, d.items, d.qty||null,
             d.eta||null, d.courier||null, d.status||'pending', userId, branchId]
          );

        } else if (mod === 'shipments') {
          await client.query(
            `INSERT INTO shipments
               (ref, client, items, qty, destination, carrier, weight, scheduled_date,
                delivered_date, status, tracking, driver, vehicle, value, created_by_user_id, branch_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
            [d.ref, d.client||null, d.items, d.qty||null, d.destination||null,
             d.carrier||null, d.weight||null, d.scheduled_date||null,
             d.delivered_date||null, d.status||'scheduled', d.tracking||null,
             d.driver||null, d.vehicle||null, d.value||null, userId, branchId]
          );

        } else if (mod === 'disbursements') {
          await client.query(
            `INSERT INTO disbursements
               (ref, requested_by, dept, purpose, amount, date_requested, date_disbursed,
                status, category, account, created_by_user_id, branch_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
            [d.ref, d.requested_by, d.dept, d.purpose, Number(d.amount)||0,
             d.date_requested, d.date_disbursed||null, d.status||'pending',
             d.category, d.account||null, userId, branchId]
          );

        } else if (mod === 'transactions') {
          await client.query(
            `INSERT INTO transactions
               (ref, date, description, category, type, amount, status, created_by_user_id, branch_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [d.ref, d.date, d.description, d.category, d.type,
             Number(d.amount)||0, d.status||'completed', userId, branchId]
          );

        } else if (mod === 'channel_discussion') {
          // On approval: flip the discussion's status to 'approved'.
          // The discussion row was already created (status='pending') when the
          // employee submitted the request; we just update it here.
          await client.query(
            `UPDATE channel_discussions
             SET    status              = 'approved',
                    approved_by_user_id = $1,
                    approved_at         = NOW()
             WHERE  id = $2`,
            [req.user.id, d.discussion_id]
          );

        } else if (mod === 'invoices') {
          const { rows: inv } = await client.query(
            `INSERT INTO invoices
               (ref, client, address, subtotal, tax, total, issue_date, due_date,
                paid_date, status, payment_method, created_by_user_id, branch_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
            [d.ref, d.client, d.address, Number(d.subtotal)||0, Number(d.tax)||0,
             Number(d.total)||0, d.issue_date, d.due_date,
             d.paid_date||null, d.status||'unpaid', d.payment_method||null, userId, branchId]
          );
          const invId = inv[0].id;
          const invItems = Array.isArray(d.items) ? d.items : [];
          for (const item of invItems) {
            await client.query(
              `INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, total)
               VALUES ($1,$2,$3,$4,$5)`,
              [invId, item.description, Number(item.quantity)||0,
               Number(item.unit_price)||0, Number(item.total)||0]
            );
          }

        } else if (mod === 'fund_request') {
          // Approval: advance material_request to 'waiting for disbursement' and create disbursement
          const fundItems = Array.isArray(d.items) ? d.items : [];

          // Resolve the pre-created MR id.
          // Primary: from request_data.material_request_id (new flow).
          // Fallback: look up by ref in case JSONB was returned as string or field was absent.
          let existingMrId = d.material_request_id ? Number(d.material_request_id) : null;
          if (!existingMrId) {
            const { rows: found } = await client.query(
              `SELECT id FROM material_requests
               WHERE ref=$1 AND request_type='fund' AND status='pending approval' LIMIT 1`,
              [d.ref]
            );
            if (found[0]) existingMrId = found[0].id;
          }

          if (existingMrId) {
            // Pre-created MR exists — update status and stamp audit fields
            await client.query(
              `UPDATE material_requests
               SET status='waiting for disbursement', approved_by_user_id=$1, approved_at=NOW(), incoming_request_id=$2
               WHERE id=$3`,
              [req.user.id, existing[0].id, existingMrId]
            );
          } else {
            // Truly legacy: no pre-created MR — insert one now
            const { rows: mr } = await client.query(
              `INSERT INTO material_requests
                 (ref, requested_by, dept, total_est, estimated_cost, date_requested, date_needed,
                  status, priority, request_type, created_by_user_id, branch_id,
                  approved_by_user_id, approved_at, incoming_request_id)
               VALUES ($1,$2,$3,$4,$5,$6,$7,'waiting for disbursement',$8,'fund',$9,$10,$11,NOW(),$12) RETURNING *`,
              [d.ref, d.requested_by, d.dept, d.total_est||null, d.estimated_cost||null,
               d.date_requested, d.date_needed||null, d.priority||'normal', userId, branchId,
               req.user.id, existing[0].id]
            );
            for (const item of fundItems) {
              await client.query(
                `INSERT INTO material_request_items (request_id, name, qty, unit) VALUES ($1,$2,$3,$4)`,
                [mr[0].id, item.name, item.qty, item.unit || 'pcs']
              );
            }
          }
          // Build disbursement purpose from item list
          const purpose = fundItems.length
            ? fundItems.map(i => `${i.name} (x${i.qty})`).join(', ')
            : (d.purpose || 'Fund request');
          const amount = Number(d.estimated_cost) || 0;
          await client.query(
            `INSERT INTO disbursements
               (ref, requested_by, dept, purpose, amount, date_requested, status,
                category, created_by_user_id, branch_id,
                approved_by_user_id, approved_at, incoming_request_id)
             VALUES ($1,$2,$3,$4,$5,$6,'pending','Procurement',$7,$8,$9,NOW(),$10)`,
            [d.ref, d.requested_by, d.dept, purpose, amount,
             d.date_requested || new Date().toISOString().split('T')[0], userId, branchId,
             req.user.id, existing[0].id]
          );

        } else if (mod === 'deployment') {
          // Materials Deployment: create the outgoing shipment, then stamp the MR as approved.
          //
          // IMPORTANT — MR update is done via pool.query (separate connection, auto-commits
          // independently of this transaction). This prevents a column-mismatch or FK error on
          // material_requests from aborting the PostgreSQL transaction and rolling back the
          // shipment INSERT. Once the transaction is in an aborted state, every subsequent
          // client.query silently fails until ROLLBACK — so keeping the MR update on `client`
          // would block the critical shipment INSERT whenever the MR columns differ.
          const depItems = Array.isArray(d.items) ? d.items : [];
          console.log(`[deployment approval] module=deployment material_request_id=${d.material_request_id} requester_user_id=${userId} from_branch=${d.from_branch} project_id=${d.project_id ?? 'NOT SET'}`);

          // Create outgoing shipment inside the transaction (critical path)
          const depSummary = depItems.length
            ? depItems.map(i => `${i.name} (x${i.qty})`).join(', ')
            : d.ref;
          const depQty = depItems.reduce((s, i) => s + Number(i.qty), 0);
          const { rows: depShip } = await client.query(
            `INSERT INTO shipments (ref, client, items, qty, destination, status, created_by_user_id, branch_id, project_id)
             VALUES ($1,$2,$3,$4,$5,'processing',$6,$7,$8) RETURNING id`,
            [d.ref, d.project_title || 'Project Site', depSummary, depQty || null,
             d.project_location || '', userId, d.from_branch || null,
             d.project_id ? parseInt(d.project_id, 10) : null]
          );
          console.log(`[deployment approval] shipment created id=${depShip[0]?.id} project_id=${d.project_id ?? null} branch_id=${d.from_branch} created_by_user_id=${userId}`);

          // Stamp the pre-created MR as approved — separate connection, fire-and-forget.
          // Runs after the shipment INSERT so an MR update failure never blocks the shipment.
          if (d.material_request_id) {
            pool.query(
              `UPDATE material_requests
               SET status='approved', approved_by_user_id=$1, approved_at=NOW(), incoming_request_id=$2
               WHERE id=$3`,
              [req.user.id, existing[0].id, d.material_request_id]
            ).catch(err => console.error('[deployment approval] MR stamp failed (non-fatal):', err.message));
          }

        } else if (mod === 'stock_transfer') {
          // Approval: execute the stock movement, stamp audit fields, create logistics record
          const transferItems = Array.isArray(d.items) ? d.items : [];
          const fromBranch = Number(d.from_branch);
          const toBranch   = Number(d.to_branch);
          await executeStockTransfer(client, transferItems, fromBranch, toBranch, userId);
          // Update the pre-existing pending material_request with approval audit fields
          if (d.material_request_id) {
            await client.query(
              `UPDATE material_requests
               SET status = 'approved', approved_by_user_id = $1, approved_at = NOW(),
                   incoming_request_id = $2
               WHERE id = $3`,
              [req.user.id, existing[0].id, d.material_request_id]
            );
          }
          // Logistics outgoing: auto-create a shipment record for this approved transfer
          const transferItemsSummary = transferItems.map(i => `${i.name} (x${i.qty})`).join(', ');
          const transferTotalQty = transferItems.reduce((s, i) => s + Number(i.qty), 0);
          await client.query(
            `INSERT INTO shipments (ref, client, items, qty, destination, status, created_by_user_id, branch_id, to_branch_id)
             VALUES ($1,$2,$3,$4,$5,'processing',$6,$7,$8)`,
            [d.ref, d.to_branch_label || String(toBranch), transferItemsSummary, transferTotalQty,
             d.to_branch_label || String(toBranch), userId, fromBranch, toBranch]
          );
        }

        await client.query('COMMIT');
      } catch (insertErr) {
        await client.query('ROLLBACK');
        console.error('Approval insert failed:', insertErr.message);
        // The status update above was on this same transaction, so ROLLBACK
        // already undid it too — the request is still 'pending' in the DB.
        // Report the failure instead of falling through to the success path.
        return res.status(500).json({
          message: 'Approval failed while applying the change — the request has not been approved.',
        });
      } finally {
        client.release();
      }
    }

    logAudit(pool, {
      action: action === 'approved' ? 'approve' : 'reject', category: 'incoming_request',
      entity_type: 'incoming_requests', entity_id: Number(req.params.id),
      description: `${action === 'approved' ? 'Approved' : 'Rejected'} incoming request: ${existing[0].module} (ref: ${existing[0].ref || 'n/a'})`,
      performed_by_user_id: req.user.id, branch_id: existing[0].branch_id,
      metadata: { module: existing[0].module, ref: existing[0].ref, action, note: note || null },
    });

    // Notify accounting users when a fund request is approved (disbursement is now pending)
    if (action === 'approved' && existing[0].module === 'fund_request') {
      notifyAccounting(pool, {
        title: 'New Disbursement Request Pending',
        message: `A fund request${existing[0].ref ? ` (ref: ${existing[0].ref})` : ''} has been approved and is now pending disbursement.`,
        category: 'disbursement',
        entity_type: 'incoming_requests',
        entity_id: Number(req.params.id),
      });
    }

    // Notify the submitter of approval or rejection
    createNotification(pool, {
      user_id: existing[0].submitted_by_user_id,
      title: action === 'approved' ? 'Request Approved' : 'Request Rejected',
      message: action === 'approved'
        ? `Your ${existing[0].module.replace(/_/g, ' ')} request${existing[0].ref ? ` (ref: ${existing[0].ref})` : ''} has been approved.`
        : `Your ${existing[0].module.replace(/_/g, ' ')} request${existing[0].ref ? ` (ref: ${existing[0].ref})` : ''} was rejected.${note ? ` Note: ${note}` : ''}`,
      category: 'approval',
      entity_type: 'incoming_requests',
      entity_id: Number(req.params.id),
    });

    return res.json(updatedRow);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});


// ── Branch Users (admin only — used by Project modal employee picker) ─────────
router.get('/branch-users', requireAdmin, async (req, res) => {
  const branchId = parseInt(req.query.branch_id, 10);
  if (!branchId) return res.status(400).json({ message: 'branch_id is required.' });
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.email, r.role_name AS role
       FROM app_users u
       JOIN user_branches ub ON u.id = ub.user_id
       JOIN roles r ON u.role_id = r.id
       WHERE ub.branch_id = $1 AND u.is_active = true
       ORDER BY u.username`,
      [branchId]
    );
    return res.json(rows);
  } catch (err) { return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Projects ──────────────────────────────────────────────────────────────────

router.get('/projects', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, u.username AS created_by_username
       FROM projects p
       LEFT JOIN app_users u ON p.created_by_user_id = u.id
       ORDER BY p.created_at DESC`
    );
    return res.json(rows);
  } catch (err) { console.error(err); return res.status(500).json({ message: 'Internal server error.' }); }
});

router.post('/projects', requireAdmin, validate(projectCreateSchema, 'body'), async (req, res) => {
  try {
    const { title, location, client, status, description, start_date, end_date, employees, materials } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO projects (title, location, client, status, description, start_date, end_date, employees, materials, created_by_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [title.trim(), location.trim(), client||null, status||'active', description||null,
       start_date||null, end_date||null,
       employees ? (typeof employees === 'string' ? employees : JSON.stringify(employees)) : '[]',
       materials ? (typeof materials === 'string' ? materials : JSON.stringify(materials)) : '[]',
       req.user.id]
    );
    logAudit(pool, {
      action: 'create', category: 'project',
      entity_type: 'projects', entity_id: rows[0].id,
      description: `Created project "${title.trim()}" at ${location.trim()}`,
      performed_by_user_id: req.user.id,
      metadata: { title: title.trim(), location: location.trim(), status: status || 'active' },
    });
    return res.status(201).json(rows[0]);
  } catch (err) { console.error(err); return res.status(500).json({ message: 'Internal server error.' }); }
});

router.put('/projects/:id', requireAdmin, validate(idParamSchema, 'params'), validate(projectUpdateSchema, 'body'), async (req, res) => {
  try {
    const { title, location, client, status, description, start_date, end_date, employees, materials } = req.body;
    const { rows } = await pool.query(
      `UPDATE projects SET title=$1, location=$2, client=$3, status=$4, description=$5,
       start_date=$6, end_date=$7, employees=$8, materials=$9, updated_at=NOW()
       WHERE id=$10 RETURNING *`,
      [title, location, client||null, status||'active', description||null,
       start_date||null, end_date||null,
       employees ? (typeof employees === 'string' ? employees : JSON.stringify(employees)) : '[]',
       materials ? (typeof materials === 'string' ? materials : JSON.stringify(materials)) : '[]',
       req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Project not found.' });
    logAudit(pool, {
      action: 'update', category: 'project',
      entity_type: 'projects', entity_id: Number(req.params.id),
      description: `Updated project "${title}" → status: ${status || 'active'}`,
      performed_by_user_id: req.user.id,
      metadata: { title, location, status: status || 'active' },
    });
    return res.json(rows[0]);
  } catch (err) { console.error(err); return res.status(500).json({ message: 'Internal server error.' }); }
});

router.delete('/projects/:id', requireAdmin, validate(idParamSchema, 'params'), async (req, res) => {
  try {
    const { rows } = await pool.query(`DELETE FROM projects WHERE id=$1 RETURNING id`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Project not found.' });
    return res.json({ message: 'Project deleted.' });
  } catch (err) { console.error(err); return res.status(500).json({ message: 'Internal server error.' }); }
});

// ── Audit Logs (read-only, admin + accounting only) ───────────────────────────

router.get('/audit-logs', async (req, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'accounting') {
    return res.status(403).json({ message: 'Access denied.' });
  }
  try {
    const { category, date_from, date_to, limit = 100, offset = 0 } = req.query;

    const conditions = [];
    const params = [];

    if (category && category !== 'all') {
      params.push(category);
      conditions.push(`al.category = $${params.length}`);
    }
    if (date_from) {
      params.push(date_from);
      conditions.push(`al.created_at >= $${params.length}::date`);
    }
    if (date_to) {
      params.push(date_to);
      conditions.push(`al.created_at < ($${params.length}::date + interval '1 day')`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    params.push(Math.min(Number(limit) || 100, 200));
    const limitClause = `LIMIT $${params.length}`;
    params.push(Number(offset) || 0);
    const offsetClause = `OFFSET $${params.length}`;

    const { rows } = await pool.query(
      `SELECT al.*,
              u.username  AS performed_by_username,
              u.email     AS performed_by_email,
              b.branch_name
       FROM audit_logs al
       LEFT JOIN app_users u ON al.performed_by_user_id = u.id
       LEFT JOIN branches  b ON al.branch_id = b.id
       ${where}
       ORDER BY al.created_at DESC
       ${limitClause} ${offsetClause}`,
      params
    );
    return res.json(rows);
  } catch (err) {
    console.error('GET /audit-logs error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── Notifications ─────────────────────────────────────────────────────────────
// GET  /notifications        — fetch current user's notifications (newest first)
//                              ?limit=5 for bell preview; no limit = all for Alerts module
// PATCH /notifications/read  — mark all unread as read (bell clear)
// PATCH /notifications/:id/read — mark a single notification as read

router.get('/notifications', async (req, res) => {
  try {
    const limit = req.query.limit ? Math.min(Number(req.query.limit), 200) : null;
    const { rows } = await pool.query(
      `SELECT * FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       ${limit ? `LIMIT ${limit}` : ''}`,
      [req.user.id]
    );
    return res.json(rows);
  } catch (err) {
    console.error('GET /notifications error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.patch('/notifications/read', async (req, res) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false`,
      [req.user.id]
    );
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('PATCH /notifications/read error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});

router.patch('/notifications/:id/read', validate(idParamSchema, 'params'), async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (rowCount === 0) return res.status(404).json({ message: 'Notification not found.' });
    return res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    console.error('PATCH /notifications/:id/read error:', err);
    return res.status(500).json({ message: 'Internal server error.' });
  }
});


// ── Schema migrations (idempotent — run at startup) ───────────────────────────
pool.query(`ALTER TABLE shipments ADD COLUMN IF NOT EXISTS project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL`)
  .then(() => console.log('[migrate] shipments.project_id: OK'))
  .catch(err => console.error('[migrate] shipments.project_id failed:', err.message));

export default router;
