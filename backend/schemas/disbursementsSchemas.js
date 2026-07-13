import { z } from 'zod';
import { dateStringSchema, optionalDateStringSchema } from './common.js';

export const disbursementCreateSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  requested_by: z.string({ error: 'Requested by is required.' }).trim().min(1, 'Requested by is required.'),
  dept: z.string({ error: 'Department is required.' }).trim().min(1, 'Department is required.'),
  purpose: z.string({ error: 'Purpose is required.' }).trim().min(1, 'Purpose is required.'),
  amount: z.coerce.number({ error: 'Valid amount is required.' }).positive('Valid amount is required.'),
  date_requested: dateStringSchema,
  // Was silently nulled if malformed rather than rejected — tightening to
  // reject, same direction as the orders qty=0 fix, flagged for review.
  date_disbursed: optionalDateStringSchema.optional(),
  status: z.string().trim().optional(),
  category: z.string({ error: 'Category is required.' }).trim().min(1, 'Category is required.'),
  account: z.string().trim().optional().nullable(),
});

// Not .partial(): PUT does a full-column SQL SET, same field set as create.
export const disbursementUpdateSchema = disbursementCreateSchema;
