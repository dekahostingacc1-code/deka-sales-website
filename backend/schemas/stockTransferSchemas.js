import { z } from 'zod';
import { stockTransferItemSchema } from './incomingRequestSchemas.js';

// POST /stocks/transfer — the admin-immediate-execute path, distinct from
// the incoming-requests stock_transfer module (which only ever UPDATEs a
// pre-existing material_requests row via material_request_id). This route
// always INSERTs a brand-new material_requests row directly, so it needs
// requested_by/priority/note/from_branch_label — fields the incoming-
// requests module schema doesn't have because its approval branch never
// creates a fresh row. material_request_id is correspondingly omitted here
// — this route never references one.
export const stockTransferCreateSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  requested_by: z.string({ error: 'Requested by is required.' }).trim().min(1, 'Requested by is required.'),
  from_branch: z.coerce.number({ error: 'Source branch is required.' }).int().positive('Source branch is required.'),
  to_branch: z.coerce.number({ error: 'Destination branch is required.' }).int().positive('Destination branch is required.'),
  from_branch_label: z.string().trim().optional(),
  to_branch_label: z.string().trim().optional(),
  priority: z.string().trim().optional(),
  note: z.string().trim().optional().nullable(),
  // Same item shape as the incoming-requests module — both call the
  // identical executeStockTransfer(), so requirements can't diverge here.
  items: z.array(stockTransferItemSchema).min(1, 'At least one item is required.'),
});
