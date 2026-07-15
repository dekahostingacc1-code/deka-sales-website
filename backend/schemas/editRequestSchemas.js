import { z } from 'zod';
import { dateStringSchema } from './common.js';

// Per-table allowlist of columns an edit request may propose changing.
// Column names end up interpolated as raw SQL identifiers when an approved
// request is applied (dashboardRoutes.js, PUT /edit-requests/:id) — $-style
// placeholders can only bind values, never identifiers, so this allowlist is
// the only thing standing between proposed_data's keys and the SET clause.
//
// Deliberately mirrors each resource's own PUT /<resource>/:id, never wider
// — even where POST accepts more (e.g. material_requests' project/payment
// fields are create-only, unreachable through any direct-edit path today).
// Always excluded: id, created_by_user_id, branch_id, and any
// approval/workflow-stamped column (approved_by_user_id, approved_at,
// incoming_request_id, received_by_user_id, received_at) — those belong to
// their own dedicated flows, never a generic field-level edit.
//
// .strict() (not .strip()): an unrecognized key must hard-reject the whole
// request, not be silently dropped while the rest proceeds.

function nonEmpty(schema) {
  return schema.refine(
    (obj) => Object.keys(obj).length > 0,
    { message: 'At least one field must be proposed.' }
  );
}

const ordersEditData = nonEmpty(z.object({
  ref: z.string().trim().min(1).optional(),
  platform: z.string().trim().optional().nullable(),
  vendor: z.string().trim().optional().nullable(),
  items: z.string().trim().min(1).optional(),
  qty: z.coerce.number().positive().optional(),
  unit: z.string().trim().optional().nullable(),
  total_cost: z.coerce.number().positive().optional(),
  order_date: dateStringSchema.optional(),
  est_delivery: z.string().trim().optional().nullable(),
  status: z.string().trim().min(1).optional().nullable(),
  tracking: z.string().trim().optional().nullable(),
}).strict());

const deliveriesEditData = nonEmpty(z.object({
  ref: z.string().trim().min(1).optional(),
  vendor: z.string().trim().optional().nullable(),
  items: z.string().trim().min(1).optional(),
  qty: z.string().trim().optional().nullable(),
  eta: dateStringSchema.optional().nullable(),
  courier: z.string().trim().optional().nullable(),
  status: z.string().trim().optional().nullable(),
}).strict());

const shipmentsEditData = nonEmpty(z.object({
  ref: z.string().trim().min(1).optional(),
  client: z.string().trim().optional().nullable(),
  items: z.string().trim().min(1).optional(),
  qty: z.string().trim().optional().nullable(),
  destination: z.string().trim().optional().nullable(),
  carrier: z.string().trim().optional().nullable(),
  weight: z.string().trim().optional().nullable(),
  scheduled_date: dateStringSchema.optional().nullable(),
  delivered_date: dateStringSchema.optional().nullable(),
  status: z.string().trim().optional().nullable(),
  tracking: z.string().trim().optional().nullable(),
  driver: z.string().trim().optional().nullable(),
  vehicle: z.string().trim().optional().nullable(),
  value: z.string().trim().optional().nullable(),
  ship_type: z.string().trim().optional().nullable(),
  lalamove_link: z.string().trim().optional().nullable(),
  bus_company: z.string().trim().optional().nullable(),
  bus_number: z.string().trim().optional().nullable(),
  shipping_number: z.string().trim().optional().nullable(),
  conductor_phone: z.string().trim().optional().nullable(),
  to_branch_id: z.coerce.number().int().positive().optional().nullable(),
}).strict());

const materialRequestsEditData = nonEmpty(z.object({
  ref: z.string().trim().min(1).optional(),
  requested_by: z.string().trim().optional().nullable(),
  dept: z.string().trim().optional().nullable(),
  total_est: z.string().trim().optional().nullable(),
  estimated_cost: z.coerce.number().optional().nullable(),
  date_requested: dateStringSchema.optional().nullable(),
  date_needed: dateStringSchema.optional().nullable(),
  status: z.string().trim().optional().nullable(),
  approved_by: z.string().trim().optional().nullable(),
  priority: z.string().trim().optional().nullable(),
}).strict());

const disbursementsEditData = nonEmpty(z.object({
  ref: z.string().trim().min(1).optional(),
  requested_by: z.string().trim().min(1).optional(),
  dept: z.string().trim().min(1).optional(),
  purpose: z.string().trim().min(1).optional(),
  amount: z.coerce.number().positive().optional(),
  date_requested: dateStringSchema.optional(),
  date_disbursed: dateStringSchema.optional().nullable(),
  status: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  account: z.string().trim().optional().nullable(),
}).strict());

const transactionsEditData = nonEmpty(z.object({
  ref: z.string().trim().min(1).optional(),
  date: dateStringSchema.optional(),
  description: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  type: z.enum(['income', 'expense']).optional(),
  amount: z.coerce.number().positive().optional(),
  status: z.string().trim().min(1).optional(),
}).strict());

const invoicesEditData = nonEmpty(z.object({
  ref: z.string().trim().min(1).optional(),
  client: z.string().trim().min(1).optional(),
  address: z.string().trim().min(1).optional(),
  subtotal: z.coerce.number().positive().optional(),
  tax: z.coerce.number().optional(),
  total: z.coerce.number().positive().optional(),
  issue_date: dateStringSchema.optional(),
  due_date: dateStringSchema.optional(),
  paid_date: dateStringSchema.optional().nullable(),
  status: z.string().trim().min(1).optional(),
  payment_method: z.string().trim().optional().nullable(),
}).strict());

// table_name -> its proposed_data schema. Single source of truth, reused for
// both the discriminated union below (POST-time) and the approval-time
// re-validation (PUT-time) — no duplicated allowlist to drift out of sync.
export const editRequestDataSchemas = {
  orders: ordersEditData,
  deliveries: deliveriesEditData,
  shipments: shipmentsEditData,
  material_requests: materialRequestsEditData,
  disbursements: disbursementsEditData,
  transactions: transactionsEditData,
  invoices: invoicesEditData,
};

// Tables whose UPDATE should also stamp updated_at/updated_by_user_id on
// approval. Confirmed via information_schema — today only `deliveries` has
// these columns; the other 6 tables above don't, and unconditionally
// appending would throw a column-does-not-exist error approving any of them.
export const TABLES_WITH_UPDATE_AUDIT_COLUMNS = new Set(['deliveries']);

// True if proposed_data, once normalized through the same schema/coercion
// used to validate it, is identical to original_data for every key
// proposed_data actually contains. Used to reject no-op edit requests before
// they ever enter the approval queue.
//
// Compares against a *normalized* original_data, not the raw value the
// client sent — proposed_data has already been through schema coercion
// (e.g. "5000" -> 5000 for numeric fields like orders.qty or
// disbursements.amount). Comparing coerced proposed_data against raw
// original_data would treat every untouched numeric field as "changed" and
// let no-ops straight through undetected — the opposite of the intent here.
// Only proposed_data's keys are narrowed out of original_data and re-parsed
// (not all of original_data) so this never trips the per-table .strict()
// check on a key outside the diff — those keys are already known-valid,
// since proposed_data itself just passed validation with that exact set.
//
// If original_data can't be normalized (e.g. a pre-existing DB row doesn't
// satisfy today's schema — a value that predates a rule tightened later),
// the comparison is skipped and the request is treated as a real change
// rather than blocked. This check should never be the reason a legitimate
// edit gets rejected.
export function isNoOpEditRequest(tableName, proposedData, originalData) {
  const schema = editRequestDataSchemas[tableName];
  if (!schema) return false;

  const proposedKeys = Object.keys(proposedData);
  const narrowedOriginal = {};
  for (const key of proposedKeys) {
    if (key in originalData) narrowedOriginal[key] = originalData[key];
  }

  const result = schema.safeParse(narrowedOriginal);
  if (!result.success) return false;

  const normalizedOriginal = result.data;
  return proposedKeys.every((key) => proposedData[key] === normalizedOriginal[key]);
}

const originalDataSchema = z.record(z.string(), z.unknown()).refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'Original data is required.' }
);

const envelope = (tableName, dataSchema) => z.object({
  table_name: z.literal(tableName),
  record_id: z.coerce.number({ error: 'Record ID is required.' }).int().positive(),
  proposed_data: dataSchema,
  original_data: originalDataSchema,
}).strict();

export const editRequestCreateSchema = z.discriminatedUnion('table_name', [
  envelope('orders', ordersEditData),
  envelope('deliveries', deliveriesEditData),
  envelope('shipments', shipmentsEditData),
  envelope('material_requests', materialRequestsEditData),
  envelope('disbursements', disbursementsEditData),
  envelope('transactions', transactionsEditData),
  envelope('invoices', invoicesEditData),
]);
