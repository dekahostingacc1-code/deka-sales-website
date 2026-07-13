import { z } from 'zod';
import { dateStringSchema } from './common.js';

export const transactionCreateSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  date: dateStringSchema,
  description: z.string({ error: 'Description is required.' }).trim().min(1, 'Description is required.'),
  category: z.string({ error: 'Category is required.' }).trim().min(1, 'Category is required.'),
  type: z.enum(['income', 'expense'], { error: 'Type must be income or expense.' }),
  amount: z.coerce.number({ error: 'Valid amount is required.' }).positive('Valid amount is required.'),
  status: z.string().trim().optional(),
});

// Not .partial(): PUT does a full-column SQL SET, same field set as create.
export const transactionUpdateSchema = transactionCreateSchema;
