import { z } from 'zod';
import { dateStringSchema, optionalDateStringSchema } from './common.js';

const invoiceItemSchema = z.object({
  description: z.string({ error: 'Item description is required.' }).trim().min(1, 'Item description is required.'),
  quantity: z.coerce.number({ error: 'Valid item quantity is required.' }).positive('Valid item quantity is required.'),
  unit_price: z.coerce.number({ error: 'Valid item unit price is required.' }).nonnegative('Valid item unit price is required.'),
  total: z.coerce.number({ error: 'Valid item total is required.' }).nonnegative('Valid item total is required.'),
});

const invoiceBaseSchema = z.object({
  ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
  client: z.string({ error: 'Client is required.' }).trim().min(1, 'Client is required.'),
  address: z.string({ error: 'Address is required.' }).trim().min(1, 'Address is required.'),
  subtotal: z.coerce.number({ error: 'Valid subtotal is required.' }).positive('Valid subtotal is required.'),
  // Was `!tax` (rejects the number 0, same quirk as orders' qty=0) — tax=0 is
  // a legitimate value (tax-exempt invoices), so nonnegative() not positive().
  tax: z.coerce.number({ error: 'Valid tax is required.' }).nonnegative('Valid tax is required.'),
  total: z.coerce.number({ error: 'Valid total is required.' }).positive('Valid total is required.'),
  issue_date: dateStringSchema,
  due_date: dateStringSchema,
  paid_date: optionalDateStringSchema.optional(),
  status: z.string().trim().optional(),
  payment_method: z.string().trim().optional().nullable(),
  items: z.array(invoiceItemSchema).min(1, 'At least one invoice item is required.'),
});

// Reachable via direct API on both create and update (the UI only ever sends
// status: 'unpaid' at creation, but that's a frontend default, not a server
// guarantee) — same reasoning as the edit-requests fix: validate what's
// reachable, not just what today's UI happens to construct.
function requirePaidDateWhenPaid(data) {
  return !(data.status === 'paid' && data.paid_date == null);
}
const paidDateRefineOptions = {
  message: 'Paid date is required when status is "paid".',
  path: ['paid_date'],
};

export const invoiceCreateSchema = invoiceBaseSchema.refine(requirePaidDateWhenPaid, paidDateRefineOptions);

// PUT never touches invoice_items (confirmed: its SQL SET clause doesn't
// reference the items table) — omit rather than alias, since the shape
// genuinely differs by exactly that one key, everything else matches.
export const invoiceUpdateSchema = invoiceBaseSchema.omit({ items: true }).refine(requirePaidDateWhenPaid, paidDateRefineOptions);
