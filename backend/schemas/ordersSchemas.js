import { z } from 'zod';
import { dateStringSchema } from './common.js';

export const orderCreateSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  platform: z.string().trim().optional().nullable(),
  vendor: z.string().trim().optional().nullable(),
  items: z.string({ error: 'Items description is required.' }).trim().min(1, 'Items description is required.'),
  qty: z.coerce.number({ error: 'Valid quantity is required.' }).positive('Valid quantity is required.'),
  unit: z.string().trim().optional().nullable(),
  total_cost: z.coerce.number({ error: 'Valid total cost is required.' }).positive('Valid total cost is required.'),
  order_date: dateStringSchema,
  est_delivery: z.string().trim().optional().nullable(),
  status: z.string().trim().optional(),
  tracking: z.string().trim().optional().nullable(),
});

// Not .partial(): the PUT handler does a full-column SQL SET, so it already
// assumes the caller sends the complete object, same as create.
export const orderUpdateSchema = orderCreateSchema;
