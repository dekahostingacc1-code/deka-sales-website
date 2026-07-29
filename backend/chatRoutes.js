/**
 * chatRoutes.js
 * REST endpoints for the chat feature.
 *
 * Mounted at /api/chat in server.js.
 * Every route requires a valid JWT (enforced by the router-level requireAuth call).
 *
 * These REST endpoints complement the Socket.IO real-time layer (chatSocket.js).
 * Clients should use Socket.IO for sending/receiving messages in real time;
 * these endpoints exist for:
 *   - Loading initial data (conversation list, message history)
 *   - Environments where WebSockets are unavailable (REST fallback for sending)
 *   - Server-side read-receipt management
 *
 * Routes
 * ──────
 *   GET   /api/chat/conversations              List conversations for current user
 *   POST  /api/chat/conversations              Start (or return existing) conversation
 *   GET   /api/chat/conversations/:id/messages Paginated message history
 *   POST  /api/chat/conversations/:id/messages Send a message (REST fallback)
 *   PATCH /api/chat/conversations/:id/read     Mark all unread messages as read
 */

import { Router } from 'express';
import { pool } from './db.js';
import { requireAuth } from './authMiddleware.js';
import { doubleCsrfProtection } from './csrfProtection.js';
import { validate } from './middleware/validate.js';
import { idParamSchema } from './schemas/common.js';
import { startConversationSchema, sendMessageSchema } from './schemas/chatSchemas.js';

const router = Router();

// Apply authentication to every route in this file.
// Any request without a valid auth cookie gets a 401 before reaching a handler.
router.use(requireAuth);
router.use(doubleCsrfProtection);

// ── GET /api/chat/conversations ────────────────────────────────────────────────
// Returns every conversation the current user belongs to.
// Includes: the other participant's info, a last-message preview, and an
// unread count so the frontend can render badges without extra requests.
router.get('/conversations', async (req, res) => {
  const userId = req.user.id;

  const { rows } = await pool.query(
    `SELECT
       c.id                          AS conversation_id,
       c.created_at,
       c.updated_at,

       -- The other participant (not the requesting user)
       u.id                          AS other_user_id,
       u.username                    AS other_username,
       u.email                       AS other_email,

       -- Most recent message preview (LATERAL join = one extra row per conversation)
       lm.content                    AS last_message,
       lm.created_at                 AS last_message_at,
       lm.sender_id                  AS last_message_sender_id,

       -- How many messages from the other person are still unread
       (
         SELECT COUNT(*)
         FROM   chat_messages m2
         WHERE  m2.conversation_id = c.id
           AND  m2.sender_id       <> $1
           AND  m2.is_read         = false
       )                             AS unread_count

     FROM chat_conversations c

     -- cp  = the row that proves the current user is in this conversation
     JOIN chat_conversation_participants cp
       ON cp.conversation_id = c.id AND cp.user_id = $1

     -- cp2 = the other participant's row
     JOIN chat_conversation_participants cp2
       ON cp2.conversation_id = c.id AND cp2.user_id <> $1

     JOIN app_users u ON u.id = cp2.user_id

     -- LATERAL fetches only the newest message without a subquery for every row
     LEFT JOIN LATERAL (
       SELECT content, created_at, sender_id
       FROM   chat_messages
       WHERE  conversation_id = c.id
       ORDER  BY created_at DESC
       LIMIT  1
     ) lm ON true

     ORDER BY COALESCE(lm.created_at, c.created_at) DESC`,
    [userId]
  );

  res.json(rows);
});

// ── POST /api/chat/conversations ───────────────────────────────────────────────
// Creates a new conversation between the current user and recipient_id.
// If a conversation already exists between the two users, returns it instead
// (idempotent — safe to call multiple times without creating duplicates).
//
// Body: { recipient_id: number }
router.post('/conversations', validate(startConversationSchema, 'body'), async (req, res) => {
  const senderId = req.user.id;
  const recipientId = parseInt(req.body.recipient_id, 10);

  if (!req.body.recipient_id || isNaN(recipientId)) {
    return res.status(400).json({ message: 'recipient_id is required and must be a number.' });
  }
  if (recipientId === senderId) {
    return res.status(400).json({ message: 'Cannot start a conversation with yourself.' });
  }

  // Confirm the recipient is a real, active user
  const { rows: userCheck } = await pool.query(
    'SELECT id FROM app_users WHERE id = $1 AND is_active = true',
    [recipientId]
  );
  if (!userCheck.length) {
    return res.status(404).json({ message: 'Recipient user not found or is inactive.' });
  }

  // Check for an existing conversation between these two users
  const { rows: existing } = await pool.query(
    `SELECT c.id
     FROM   chat_conversations c
     JOIN   chat_conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = $1
     JOIN   chat_conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = $2`,
    [senderId, recipientId]
  );

  if (existing.length) {
    // Return the existing conversation so the client can open it
    return res.status(200).json({ conversation_id: existing[0].id, existing: true });
  }

  // No existing conversation — create one inside a transaction so the
  // conversation row and both participant rows are always committed together.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: conv } = await client.query(
      'INSERT INTO chat_conversations DEFAULT VALUES RETURNING id, created_at'
    );
    const conversationId = conv[0].id;

    // Insert both participants in one statement
    await client.query(
      `INSERT INTO chat_conversation_participants (conversation_id, user_id)
       VALUES ($1, $2), ($1, $3)`,
      [conversationId, senderId, recipientId]
    );

    await client.query('COMMIT');
    res.status(201).json({ conversation_id: conversationId, existing: false });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err; // Let Express error handler surface a 500
  } finally {
    client.release();
  }
});

// ── GET /api/chat/conversations/:id/messages ───────────────────────────────────
// Returns message history for a conversation, newest-first by default,
// returned reversed to chronological order so the frontend can render top-to-bottom.
//
// Supports cursor-based pagination via the `before` query param (message id).
// This avoids the offset skew problem when new messages arrive mid-session.
//
// Query params:
//   limit  (default 50, max 100) — how many messages to return
//   before (message id)          — return messages older than this id
router.get('/conversations/:id/messages', async (req, res) => {
  const userId         = req.user.id;
  const conversationId = parseInt(req.params.id, 10);
  const limit          = Math.min(parseInt(req.query.limit, 10) || 50, 100);
  const before         = req.query.before ? parseInt(req.query.before, 10) : null;

  if (isNaN(conversationId)) {
    return res.status(400).json({ message: 'Invalid conversation id.' });
  }

  // Guard: only participants can read a conversation
  const { rows: access } = await pool.query(
    `SELECT 1 FROM chat_conversation_participants
     WHERE conversation_id = $1 AND user_id = $2`,
    [conversationId, userId]
  );
  if (!access.length) {
    return res.status(403).json({ message: 'Access denied to this conversation.' });
  }

  // Build query dynamically depending on whether a cursor was supplied
  const params = before
    ? [conversationId, limit, before]
    : [conversationId, limit];

  const { rows } = await pool.query(
    `SELECT
       m.id,
       m.conversation_id,
       m.sender_id,
       u.username  AS sender_username,
       m.content,
       m.is_read,
       m.seen_at,
       m.created_at
     FROM   chat_messages m
     JOIN   app_users u ON u.id = m.sender_id
     WHERE  m.conversation_id = $1
       ${before ? 'AND m.id < $3' : ''}
     ORDER  BY m.created_at DESC
     LIMIT  $2`,
    params
  );

  // Reverse so the oldest message in the batch comes first (chronological)
  res.json(rows.reverse());
});

// ── POST /api/chat/conversations/:id/messages ──────────────────────────────────
// REST fallback for sending a message.
// Prefer the Socket.IO `send_message` event for real-time delivery —
// this endpoint does NOT emit a socket event and should only be used
// when WebSocket is unavailable.
//
// Body: { content: string }
router.post('/conversations/:id/messages', validate(idParamSchema, 'params'), validate(sendMessageSchema, 'body'), async (req, res) => {
  const userId         = req.user.id;
  const conversationId = parseInt(req.params.id, 10);
  const content        = req.body.content?.trim();

  if (isNaN(conversationId)) {
    return res.status(400).json({ message: 'Invalid conversation id.' });
  }
  if (!content) {
    return res.status(400).json({ message: 'Message content cannot be empty.' });
  }

  // Guard: only participants can post to a conversation
  const { rows: access } = await pool.query(
    `SELECT 1 FROM chat_conversation_participants
     WHERE conversation_id = $1 AND user_id = $2`,
    [conversationId, userId]
  );
  if (!access.length) {
    return res.status(403).json({ message: 'Access denied to this conversation.' });
  }

  const { rows } = await pool.query(
    `INSERT INTO chat_messages (conversation_id, sender_id, content)
     VALUES ($1, $2, $3)
     RETURNING id, conversation_id, sender_id, content, is_read, created_at`,
    [conversationId, userId, content]
  );

  // Keep conversation updated_at fresh so list ordering stays correct
  await pool.query(
    'UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1',
    [conversationId]
  );

  res.status(201).json(rows[0]);
});

// ── PATCH /api/chat/conversations/:id/read ─────────────────────────────────────
// Marks every unread message from the OTHER user as read.
// Called when the current user opens or focuses a conversation.
// Returns the count of messages that were updated.
router.patch('/conversations/:id/read', validate(idParamSchema, 'params'), async (req, res) => {
  const userId         = req.user.id;
  const conversationId = parseInt(req.params.id, 10);

  if (isNaN(conversationId)) {
    return res.status(400).json({ message: 'Invalid conversation id.' });
  }

  // Guard: only participants can mark messages as read
  const { rows: access } = await pool.query(
    `SELECT 1 FROM chat_conversation_participants
     WHERE conversation_id = $1 AND user_id = $2`,
    [conversationId, userId]
  );
  if (!access.length) {
    return res.status(403).json({ message: 'Access denied to this conversation.' });
  }

  // Only mark messages sent by someone else — not the current user's own messages
  const { rowCount } = await pool.query(
    `UPDATE chat_messages
     SET    is_read = true
     WHERE  conversation_id = $1
       AND  sender_id       <> $2
       AND  is_read         = false`,
    [conversationId, userId]
  );

  res.json({ marked_read: rowCount });
});

// ── GET /api/chat/users ────────────────────────────────────────────────────────
// Returns all active users except the current user.
// Accessible to any authenticated user so the "New Chat" picker works for
// both admins and employees (unlike GET /api/users which is admin-only).
router.get('/users', async (req, res) => {
  const userId = req.user.id;
  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.email, r.role_name AS role
     FROM   app_users u
     JOIN   roles r ON r.id = u.role_id
     WHERE  u.is_active = true
       AND  u.id <> $1
     ORDER  BY u.username`,
    [userId]
  );
  res.json(rows);
});

export default router;
