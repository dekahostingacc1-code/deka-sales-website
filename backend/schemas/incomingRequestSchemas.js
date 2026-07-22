import { z } from 'zod';
import { shipmentCreateSchema } from './shipmentsSchemas.js';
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

// shipments - reuses shipmentCreateSchema (built for POST /shipments in
// 6a2c81c) rather than re-deriving the same ref/items/clients rules a
// second time. Two adjustments from a straight reuse, confirmed against
// what this approval branch's INSERT actually reads:
// - to_branch_id omitted: not touched by this branch's INSERT at all
// (same reasoning as orders' branch_id).
// - client loosened to optional via .partial(): shipmentCreateSchema
// requires it (POST /shipments does too), but this approval branch reads
// it as 'd.client|null' - no fallback exists here for it to inherit, so
// requiring it would reject submissions this write path currently accepts.
// project_id is left in, unused by this branch too - accepted but ignored,
// not omitted, per the earlier decision to keep the composition minimal.

const shipmentsModuleSchema = shipmentCreateSchema.omit({ to_branch_id: true }).partial({ client: true });
// deployment - Materials Deployment: no POST route of its own (synthetic
// module, same as fund_request), and doesn't reuse shipmentCreateSchema
// despite also writing to shipments - the field mapping doesn't 
// correspond (items here is an array of {name, qty} used to build a
// summary string, not shipmentCreateSchema's single description string;
// client's column value comes from project_title, a different field
// entirely). Built fresh.
//
// ref required: raw pass-through with no fallback for its own column
// dashboardRoutes.js - `d.ref` is INSERT param #1, unconditionally, not
// just the depSummary fallback used when items is empty).
//
// item name/qty required: prevents the  silent-corruption case where a
// missing qty becomes Number(undefined) -> NaN, and since the branch sums
// items via .reduce(), one bad item poisons the running total for every
// item after it - the whole shipment's qty column then silently goes 
// null (`NaN || null`) instead of just that one item's share. Same
// "close degenerate cases via schema" precedent as invoices' items.min(1).
// No `unit` field - the deployment branch never reads item.unit at all.
//
// items array itself stays optional: Array.isArray(d.items) ? d.items : []
// in the route already treats missing/non-array as empty gracefully, same
// as material_requests.
//
// from_branch/project_id: shape-only (positive integer if present), not
// required - both already have safe `|| null` fallbacks in the route , so
// there's no current behavior to preserve by requiring them. Same 
// "shape not existence" split already documented for stock_transfer's 
// stock_id - a syntactically valid but nonexistent branch/project id
// still reaches the INSERT and fails there via FK constraint, correctly.
//
// project_title/project_location: optional - both have their own literal 
// fallbacks ('Project Site' / '') in the route.

const deploymentItemSchema = z.object({
  name: z.string({ error: 'Item name is required.' }).trim().min(1, 'Item name is required.'),
  qty: z.coerce.number({ error: 'Valid quantity is required.' }).positive('Valid quantity is required.')
});

const deploymentModuleSchema = z.object({
  ref: z.string({ error: 'Reference number  is required.'}).trim().min(1,'Reference number is required.'),
  items: z.array(deploymentItemSchema).optional(),
  material_request_id: z.coerce.number().int().positive().optional(),
  from_branch: z.coerce.number().int().positive().optional(),
  project_id: z.coerce.number().int().positive().optional(),
  project_title: z.string().trim().optional(),
  project_location: z.string().trim().optional(),
});

// fund_request - the hardest module: two DB-lookup-dependent write paths
// (update an existing pre_created MR vs. insert a "truly legacy" one),
// gated by whether material_request_id/ref resolves to a real pending row
// - something a static schema fundamentally can't see ahead of time, and
// no Zod construct (discriminated union or otherwise) cna express, since
// the branch condition is DB state, not payload shape. Resolved by tracing
// exactly which fields each branch touches:
// ref/requested_by/dept are required in BOTH branches (the disbursement
// insert that runs unconditionally after the if/else also uses them raw,
// with no fallback) - safe to require without any DB-state caveat.
// date_requested is the one genuine gap: required with no fallback only in 
// the legacy-insert branch, but has a fallback (`|| new Date()...`) in the 
// always-run disbursement insert - left optional here since a submission
// can't be known in advance to hit the branch that needs it. No bespoke
// runtime guard added for this either - the existing transaction/rollback
// already fails safely (ROLLBACK + a clean-ish 500) if that branch fires
// without a date, same as every other existence-gap in this file
// (stock_transfer's insufficient-stock error, an FK violation on a bogus
// to_branch_id, etc.) - adding a targeted pre-check would be the first 
// route handler change this whole rollout has needed, for an edge case
// the current frontend can't even produce (it always sends
// material_request_id).
// payment_mode/payment_details/terms_accepted/request_type/status are 
// present in what the frontend actually sends but never read by this 
// approval branch at all - deliberately not validated here.
const fundRequestItemSchema = z.object({
  name: z.string({ error: 'Item name is required.' }).trim().min(1, 'Item name is required.'),
  qty: z.coerce.number({ error: 'Valid quantity is required.' }).positive('Valid quantity is required.'),
  unit: z.string().trim().optional(),
});

const fundRequestModuleSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  requested_by: z.string({ error: 'Requested by is required.' }).trim().min(1, 'Requested by is required.'),
  dept: z.string({ error: 'Department is required.' }).trim().min(1, 'Department is required.'),
  material_request_id: z.coerce.number().int().positive().optional(),
  date_requested: optionalDateStringSchema.optional(),
  date_needed: optionalDateStringSchema.optional(),
  total_est: z.string().trim().optional().nullable(),
  estimated_cost: z.coerce.number().optional().nullable(),
  priority: z.string().trim().optional(),
  purpose: z.string().trim().optional(),
  items: z.array(fundRequestItemSchema).optional(),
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
  shipments: shipmentsModuleSchema,
  deployment: deploymentModuleSchema,
  fund_request: fundRequestModuleSchema,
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
