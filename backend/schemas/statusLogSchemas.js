import { z } from 'zod';

// Defense-in-depth, not a fix for an active exploit - confirmed via direct
// trace that table_name/record_id are purely parameterized (never
// interpolated) , record_id has no FK constraint tying it to a real
// orders/deliveries/shipments row, and rendering (StatusLogBadge.jsx) is
// plain auto-escaped JSX. The allowlist jsut matches teh  API's accepted
// shape to what the frontend already only ever sends, and to the
// migration's own documented intent (migrations.sql:31 = "'orders',
// 'deliveries','shipments'").

export const statusLogCreateSchema = z.object({
    table_name: z.enum(['orders', 'deliveries', 'shipments'], {error: 'Invalid table name.'}),
    record_id: z.coerce.number({ error: 'record_id is required.' }).int().positive('record_id must be a valid positive number.'),
    status: z.string({ error: 'Status is required.' }).trim().min(1, 'Status is required.'),
});