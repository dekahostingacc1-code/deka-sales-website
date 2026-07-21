import { z } from 'zod';
import { optionalDateStringSchema } from './common.js';

export const shipmentCreateSchema = z.object({
    ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
    client: z.string({ error: 'Client is required.' }).trim().min(1, 'Client is required.'),
    items: z.string({ error: 'Items description is required.' }).trim().min(1,'Items description is required.'),
    // shipments.qty is character varying, not integer - kept as a plain
    // string, not coerced to a number (same reasoning as deliveries.qty).
    qty: z.string().trim().optional().nullable(),
    destination: z.string().trim().optional().nullable(),
    carrier: z.string().trim().optional().nullable(),
    weight: z.string().trim().optional().nullable(),
    scheduled_date: optionalDateStringSchema.optional(),
    delivered_date: optionalDateStringSchema.optional(),
    status: z.string().trim().optional(),
    tracking: z.string().trim().optional().nullable(),
    driver: z.string().trim().optional().nullable(),
    vehicle: z.string().trim().optional().nullable(),
    value: z.string().trim().optional().nullable(),
    to_branch_id: z.coerce.number().int().positive().optional(),
    project_id: z.coerce.number().int().positive().optional(),
});
// PUT /shipments/:id touches a different column set than POST: no
// project_id (immutable after creation, same treatment as orders.branch_id),
// but six-shipping method fields plus received_by_user_id that only apply
// post-creation. Not an alias of shipmentCreateSchema - first resource in 
// this rollout when Create and Update genuinely diverge in shape.

export const shipmentUpdateSchema = z.object({
    ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
    client: z.string({ error: 'Client is required.' }).trim().min(1, 'Client is required.'),
    items: z.string({ error: 'Items description is required.' }).trim().min(1, 'Items description is required.'),
    qty: z.string().trim().optional().nullable(),
    destination: z.string().trim().optional().nullable(),
    carrier: z.string().trim().optional().nullable(),
    weight: z.string().trim().optional().nullable(),
    scheduled_date: optionalDateStringSchema.optional(),
    delivered_date: optionalDateStringSchema.optional(),
    
    // Unlike create (which defaults to 'processing' in the route), the
    // UPDATE SQL writes status with no fallback - required here so a missing
    // value fails cleanly with 400 instead of reaching the DB as null.

    status: z.string({ error: 'Status is required.' }).trim().min(1, 'Status is required.'),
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
    received_by_user_id: z.coerce.number().int().positive().optional(),
    to_branch_id: z.coerce.number().int().positive().optional(),
});