import { z } from 'zod';
import { optionalDateStringSchema } from './common.js';

const stockBaseSchema = z.object({
    sku: z.string({ error: 'SKU is required.' }).trim().min(1, 'SKU is required.'),
    name: z.string({ error: 'Item name is required.' }).trim().min(1, 'Item name is required.'),
    category: z.string().trim().optional().nullable(),
    // DB column is `integer NOT NULL` - the  existing manual check
    // (isNan(Number(qty))) accepts decimals like "5.5", which only the
    // frontend's number-input step="1" (default) currently blocks. Still
    // reachable via a direct API call, so .int() closes that gap here
    // rather than just re-encoding the looser existing check. qty=0 is a
    // legitimate value (UI treats it as "out of stock", not an error), so
    // nonnegative() not positive().
    qty: z.coerce.number({ error: 'Valid quantity is required.' }).int('Quantity must be a whole number.').nonnegative('Valid quantity is required.'),
    unit: z.string().trim().optional().nullable(),
    // Same integer reasoning as qty - DB column is also `integer`, but
    // nullable, so optional/nullable here instead of required.
    min_qty: z.coerce.number().int('Minimum quantity must be a whole number.').nonnegative().optional().nullable(),
    location: z.string().trim().optional().nullable(),
    // DB column is `date`, nullable - optionalDateStringSchema also 
    // normalizes '' (what an empty HTML date input sends) to null.
    last_updated: optionalDateStringSchema.optional(),
});

// POST and PUT read and require the exact same fields - confirmed by
// reading both handlers directy, no Create/Update divergence found,
// same as orders.
export const stockCreateSchema = stockBaseSchema;
export const stockUpdateSchema = stockBaseSchema;

