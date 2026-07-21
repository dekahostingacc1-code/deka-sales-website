import { z } from 'zod';
import { dateStringSchema, optionalDateStringSchema } from './common.js';
import { deliveryCreateSchema } from './deliveriesSchemas.js';
import { orderCreateSchema } from './ordersSchemas.js';
import { transactionCreateSchema } from './transactionsSchemas.js';
import { disbursementCreateSchema } from './disbursementsSchemas.js';
import { invoiceCreateSchema } from './invoicesSchemas.js';

// request_data shape per module, for PUT /incoming-requests/:id's approval
// fan-out (dashboardRoutes.js). Unlike edit-requests, these module branches
// use fixed column lists per INSERT/UPDATE — no dynamic SQL identifier
// construction here (confirmed: plain if/else chain, no ${key}-style
// interpolation) — so there's no injection motivation for .strict() key
// rejection. Unknown/extra keys are silently stripped (default Zod
// behavior), matching orders/deliveries/etc.'s schemas, not edit-requests'
// .strict() convention.
//
// Validated at BOTH points, same as edit-requests: POST /incoming-requests
// (submission) and PUT /incoming-requests/:id (approval, defense-in-depth).
// Reasoning: incoming_requests rows have been hand-inserted directly via SQL
// during this session's own testing — a real, demonstrated way data can
// land in this table without going through POST /incoming-requests. Any
// future path that does the same (bulk import, migration, etc.) gets the
// same protection without needing to remember to re-add it.

// channel_discussion — created by POST /channels/:id/discussions when a
// non-admin submits an all-chat discussion for approval. The approval
// handler only reads discussion_id (used in
// `UPDATE channel_discussions ... WHERE id = $2`) — channel_id/title are
// always present in a real submission but never read back by the approval
// write itself, so they're validated for shape if present but not required.
const channelDiscussionModuleSchema = z.object({
  discussion_id: z.coerce.number({ error: 'discussion_id is required.' }).int().positive('discussion_id must be a valid positive number.'),
  channel_id: z.coerce.number().int().positive().optional(),
  title: z.string().trim().optional(),
});

// deliveries — reuses deliveryCreateSchema directly rather than re-deriving
// the same ref/items-required, qty-as-string, etc. rules a third time
// (POST /deliveries and edit-requests' deliveriesEditData already encode
// two of the three contexts this shape shows up in). Only branch_id is
// omitted — that field doesn't apply here: branchId for this INSERT comes
// from existing[0].branch_id (the original submitter's branch, resolved at
// POST /incoming-requests time), never from request_data itself.
const deliveriesModuleSchema = deliveryCreateSchema.omit({ branch_id: true });

// stock_transfer — approval calls executeStockTransfer(), which throws
// `Insufficient stock or item not found` when an item's stock_id doesn't
// match a real row (the bogus-stock_id-999999 scenario). This schema closes
// the *shape* gap upfront (missing/malformed fields get a clean 400 before
// ever reaching the DB) — it does NOT and cannot close the *existence* gap
// (a syntactically valid but nonexistent stock_id still reaches
// executeStockTransfer and throws there, correctly, now atomically-safe
// per the earlier fix). Shape validation and existence validation are
// different concerns; this only does the former. `unit` is validated for
// shape if present but not required — confirmed executeStockTransfer's
// approval branch never reads item.unit (unlike POST /stocks/transfer's own
// separate material_request_items insert, a different code path).
// Exported: identical shape needed by POST /stocks/transfer (see
// stockTransferSchemas.js) — both paths call the same executeStockTransfer(),
// so item-level requirements never diverge, only the outer envelope does.
export const stockTransferItemSchema = z.object({
  stock_id: z.coerce.number({ error: 'stock_id is required.' }).int().positive('stock_id must be a valid positive number.'),
  qty: z.coerce.number({ error: 'Valid quantity is required.' }).positive('Valid quantity is required.'),
  name: z.string({ error: 'Item name is required.' }).trim().min(1, 'Item name is required.'),
  unit: z.string().trim().optional(),
});

const stockTransferModuleSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  from_branch: z.coerce.number({ error: 'Source branch is required.' }).int().positive('Source branch is required.'),
  to_branch: z.coerce.number({ error: 'Destination branch is required.' }).int().positive('Destination branch is required.'),
  to_branch_label: z.string().trim().optional(),
  material_request_id: z.coerce.number().int().positive().optional(),
  items: z.array(stockTransferItemSchema).min(1, 'At least one item is required.'),
});

// orders/transactions/disbursements/invoices — same reasoning as deliveries:
// reuse each resource's real CreateSchema rather than re-deriving the same
// rules a third time. This also applies the resolved tighten-not-zero
// decision automatically for the four fields that had it (orders.qty/
// total_cost, transactions.amount, disbursements.amount, invoices.subtotal/
// total) — those schemas already reject missing/invalid values instead of
// silently defaulting to 0, so reuse inherits that behavior for free rather
// than needing it re-implemented here.
//
// Only orders has a branch_id field to omit (same reason as deliveries:
// branchId for this INSERT comes from existing[0].branch_id, never from
// request_data). transactions/disbursements/invoices never had branch_id
// added to their schemas, so they're reused as-is with no omit.
//
// invoices in particular is reused with zero modification, which means two
// things come along automatically, both correct here: the
// paid_date-required-when-status='paid' rule, and items.min(1) — this
// module's approval loop currently accepts an empty items array silently
// (would create an invoice with zero items), the same "silently allows a
// degenerate case" pattern as the amount=0 issue, closed the same way.
const ordersModuleSchema = orderCreateSchema.omit({ branch_id: true });
const transactionsModuleSchema = transactionCreateSchema;
const disbursementsModuleSchema = disbursementCreateSchema;
const invoicesModuleSchema = invoiceCreateSchema;

// material_requests - approval INSERT uses a narrower column set than
// POST /material-requests (13 request-type/branch/project/payment fields
// are create-only, never read here) - and unlike orders/deliveries/etc.,
// there's no existing schema to reuse/compose from either: POST
// /material-requests is itself still on manual checks, the same
// un-migrated state shipments was in before today. Scoped fresh to 
// exactly what this branch's INSERT reads.

const materialRequestItemSchema = z.object({
   name: z.string({ error: 'Item name is required.' }).trim().min(1, 'Item name is required.'),
   qty: z.coerce.number({ error: 'Valid quantity is required.' }).int().positive('Valid quantity is required.'),
   unit: z.string().trim().optional(),
});

const materialRequestModuleSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  requested_by: z.string({ error: 'Requested by is required.' }).trim().min(1, 'Requested by is required.'),
  // No route-level fallback here (unlike POST /material-requests, which
  // defaults a missing dept to 'General') - required, converting what
  // would otherwise reach the DB as a bare undefined into a clean 400.
  dept: z.string({ error: 'Department is required.' }).trim().min(1, 'Department is required.'),
  // material_requests.total_est is character varying - plain string, not coerced
  total_est: z.string().trim().optional().nullable(),
  // material_requests.estimated_cost is numeric - coerced, no extra
  // nonnegative()/positive() constraint added since the route has never
  // validated this value at all (plain ||null); adding one now would be a
  // new business rule, not a shape match to current behavior.
  estimated_cost: z.coerce.number().optional().nullable(),
  date_requested: dateStringSchema,
  date_needed: optionalDateStringSchema.optional(),
  status: z.string().trim().optional(),
  approved_by: z.string().trim().optional().nullable(),
  priority: z.string().trim().optional(),
  // Array.isArray(d.items) ? d.items ' [] in the route already treats a 
  // missing/non-array value as an empty list rather than an error -
  // matched here as optional, not required-with-min(1) like
  // stock_transfer/invoices' items
  items: z.array(materialRequestItemSchema).optional(),
});

export const incomingRequestModuleSchemas = {
  channel_discussion: channelDiscussionModuleSchema,
  deliveries: deliveriesModuleSchema,
  stock_transfer: stockTransferModuleSchema,
  orders: ordersModuleSchema,
  transactions: transactionsModuleSchema,
  disbursements: disbursementsModuleSchema,
  invoices: invoicesModuleSchema,
  material_requests: materialRequestModuleSchema,
  // shipments, fund_request, deployment: not built yet —
  // deliberately absent, not present-with-a-placeholder. Both call sites
  // below treat an absent entry as "skip validation, pass through" so this
  // migration can land incrementally without breaking the 4 pending modules.
};

// Middleware for POST /incoming-requests: validates req.body.request_data
// against the schema for req.body.module, if one exists yet. A module with
// no schema built (still being migrated) passes through unvalidated —
// matching today's behavior exactly for those 4, rather than rejecting a
// legitimate submission because its module hasn't been covered yet. Same
// response shape as the generic validate() middleware, but this can't reuse
// validate() directly since the correct schema depends on a runtime field
// (module), not one fixed at route-registration time.
export function validateIncomingRequestModule(req, res, next) {
  const { module, request_data } = req.body;
  const schema = incomingRequestModuleSchemas[module];
  if (!schema) return next();

  const result = schema.safeParse(request_data);
  if (!result.success) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: result.error.flatten().fieldErrors,
    });
  }
  req.body.request_data = result.data;
  next();
}
