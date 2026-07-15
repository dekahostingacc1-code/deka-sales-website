import { z } from 'zod';
import { optionalDateStringSchema } from './common.js';

export const deliveryCreateSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  vendor: z.string().trim().optional().nullable(),
  items: z.string({ error: 'Items description is required.' }).trim().min(1, 'Items description is required.'),
  // deliveries.qty is character varying, not integer (unlike orders.qty) —
  // kept as a plain string, not coerced to a number.
  qty: z.string().trim().optional().nullable(),
  eta: optionalDateStringSchema.optional(),
  courier: z.string().trim().optional().nullable(),
  status: z.string().trim().optional(),
  // Shape-only check, same reasoning as orders' branch_id — required-for-
  // admins/ignored-for-non-admins is enforced by resolveWriteBranchId, not here.
  branch_id: z.coerce.number().int().positive().optional(),
});

// Not .partial(): PUT /deliveries/:id does a full-column SQL SET, same field
// set as create (confirmed against the route directly).
export const deliveryUpdateSchema = deliveryCreateSchema;
