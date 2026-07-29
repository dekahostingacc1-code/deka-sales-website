import { z } from 'zod';

// idParamSchema (common.js) only covers a single `id` field - these routes
// also have a discussion id (`did`) in the URL, so a dedicated params
// schema is needed for the 3 routes nested under /:id/discussions/:did/*.
export const channelDiscussionParamsSchema = z.object({
    id: z.coerce.number().int().positive('Invalid channel id.'),
    did: z.coerce.number().int().positive('Invalid discussion id.'),
});

// DB column is `varchar NOT NULL` - matches the route's own existing
// `!title` check, just enforced before the handler runs instead of inside it.
export const discussionCreateSchema = z.object({
    title: z.string({ error: 'Title is required.' }).trim().min(1, 'Title is required.'),
});
// DB column is `text NOT NULL` - same reasoning as title above.
export const discussionMessageSchema = z.object({
    content: z.string({ error: 'Content is required.' }).trim().min(1, 'Content is required.'),
});
// discussion_read_states.last_read_message_id is `integer`, nullable in the
// column, but the route always requires a value on this endpoint (it's the
// cursor the client is reporting having read up to) - required here even
// though the column itself allows null.
export const discussionReadSchema = z.object({
    last_message_id: z.coerce.number({ error: 'last_message_id must be a number.'}).int().positive('last_message_id must be a number.'),
});