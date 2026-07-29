import { z } from 'zod';

// Shape-only (positive integer) - whether this id belongs to a real,
// active user is checked in the route handler via a DB lookup (`SELECT ...
// WHERE id = $1 AND is_active = true`), same "shape, not existence"
// precedent used elsewhere (stock_transfer's stock_id, projects' role_id).
// The self-conversation check (recipient_id !== req.user.id) also stays
// in the handler - it depends on the authenticated user's own id, which
// this schema, validating req.body only, has no way to see.
export const startConversationSchema = z.object({
    recipient_id: z.coerce.number({ error: 'recipient_id is required and must be a number.' }).int().positive('recipient_id is required and must be a number.'),
});
// DB column is `text NOT NULL` - matches the route's own existing
// `!content` check.
export const sendMessageSchema = z.object({
    content: z.string({ error: 'Message content cannot be empty.'}).trim().min(1, 'Message content cannot be empty.'),
});