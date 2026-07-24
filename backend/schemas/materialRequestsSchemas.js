import { z } from 'zod';
import { optionalDateStringSchema, dateStringSchema } from './common.js';

// material_requests - POST and PUT are genuinely different shapes, not an
// alias, confirmed by reading both handlers directly): PUT only ever
// touches 10 of POST's 23 fields (ref, requested_by, dept, toatl_est,
// estimated_cost, date_requested, date_needed, status, approved_by,
// priority) - request type, from branch/to_branch (+labels), note, the
// 3 payment fields, project_id/title/location, and items are POST only,
// create-time data PUT never reads or writes.
const materialRequestItemSchema = z.object ({
    name: z.string({ error: 'Item name is required.' }).trim().min(1, 'Item name is required.'),
    qty: z.coerce.number({ error: 'Valid quantity is required.' }).positive("Valid quantity is required."),
    unit: z.string().trim().optional(),
});
export const materialRequestCreateSchema = z.object({
    ref: z.string({ error: 'Reference number is required.' }).trim().min(1,'Reference number is required.'),
    requested_by: z.string({ error: 'Requested by is required.' }).trim().min(1, 'Requested by is required.'),
    date_requested: dateStringSchema,
    dept: z.string().trim().optional(),
    total_est: z.string().trim().optional().nullable(),
    estimated_cost: z.coerce.number().optional().nullable(),
    date_needed: optionalDateStringSchema.optional(),
    status: z.string().trim().optional(),
    approved_by: z.string().trim().optional().nullable(),
    priority: z.string().trim().optional(),
    request_type: z.string().trim().optional().nullable(),
    from_branch: z.coerce.number().int().positive().optional().nullable(),
    to_branch: z.coerce.number().int().positive().optional().nullable(),
    from_branch_label: z.string().trim().optional().nullable(),
    to_branch_label: z.string().trim().optional().nullable(),
    note: z.string().trim().optional().nullable(),
    payment_mode: z.string().trim().optional().nullable(),
    // JSONB, no fixed shape enforced by the route today - kept generic
    // rather than modeling gcash/bank sub-fields, matching current behavior.
    payment_details: z.record(z.string(), z.any()).optional().nullable(),
    terms_accepted: z.coerce.boolean().optional(),
    project_id: z.coerce.number().int().positive().optional().nullable(),
    project_title: z.string().trim().optional().nullable(),
    project_location: z.string().trim().optional().nullable(),
    items: z.array(materialRequestItemSchema).optional(),
});
// PUT - no manual validation exists in the route at all today; every one
// of these 10 fields is written with no fallback, so (matching the same
// "no fallback = required" rule used everywhere else in this rollout)
// all 10 are required here - including dept/status/priority, which POST
// treats as optional-with-a-default but PUT does not default at all
export const materialRequestUpdateSchema = z.object({
    ref: z.string({ error: 'Reference number is required.' }).trim().min(1, 'Reference number is required.'),
    requested_by: z.string({ error: 'Requested by is required.' }).trim().min(1,'Requested by is required.'),
    dept: z.string({ error: 'Department is required.' }).trim().min(1, 'Department is required.'),
    total_est: z.string().trim().optional().nullable(),
    estimated_cost: z.coerce.number().optional().nullable(),
    date_requested: dateStringSchema,
    date_needed: optionalDateStringSchema.optional(),
    status: z.string({ error: 'Status is required.' }).trim().min(1, 'Status is required.'),
    approved_by: z.string().trim().optional().nullable(),
    priority: z.string({ error: 'Priority is required.' }).trim().min(1, 'Priority is required.'),
});