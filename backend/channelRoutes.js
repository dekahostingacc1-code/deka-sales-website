/**
 * channelRoutes.js
 * REST endpoints for the channel + discussion feature.
 *
 * Mounted at /api/channels in server.js.
 * All routes require a valid JWT (router-level requireAuth).
 *
 * ── Channel membership (derived, no explicit membership table) ────────────────
 *   - Branch channel  → users who have that branch in user_branches
 *   - All-chat channel → every active user
 *   - Admin           → access to all channels
 *
 * ── Discussion approval ───────────────────────────────────────────────────────
 *   - Branch channel discussion   → auto-approved immediately
 *   - All-chat by admin           → auto-approved immediately
 *   - All-chat by non-admin       → status = 'pending'
 *                                   submitted to incoming_requests for admin review
 *                                   admin approves via existing /incoming-requests workflow
 *                                   approval handler in dashboardRoutes sets status = 'approved'
 *
 * ── Routes ───────────────────────────────────────────────────────────────────
 *   GET  /api/channels                                       List channels user belongs to
 *   GET  /api/channels/:id/discussions                       List approved discussions
 *   POST /api/channels/:id/discussions                       Create a discussion
 *   GET  /api/channels/:id/discussions/:did/messages         Get discussion messages
 *   POST /api/channels/:id/discussions/:did/messages         Post a message to discussion
 */

import { Router } from 'express';
import { pool } from './db.js';
import { requireAuth } from './authMiddleware.js';
import { doubleCsrfProtection } from './csrfProtection.js';
import { validate } from './middleware/validate.js';
import { idParamSchema } from "./schemas/common.js";
import { channelDiscussionParamsSchema, discussionCreateSchema, discussionMessageSchema, discussionReadSchema } from './schemas/channelSchemas.js';

const router = Router();
router.use(requireAuth);
router.use(doubleCsrfProtection);

// ── Membership helper ──────────────────────────────────────────────────────────
// Returns true if the user can access the given channel.
// Admins bypass the check entirely. All-chat is open to everyone.
// Branch channels require a user_branches row for the channel's branch.
async function canAccessChannel(userId, isAdmin, channelId) {
  if (isAdmin) return true;
  const { rows } = await pool.query(
    `SELECT 1 FROM channels c
     WHERE  c.id = $1
       AND  (
         c.channel_type = 'all'
         OR EXISTS (
           SELECT 1 FROM user_branches ub
           WHERE  ub.user_id   = $2
             AND  ub.branch_id = c.branch_id
         )
       )`,
    [channelId, userId]
  );
  return rows.length > 0;
}

// ── GET /api/channels ──────────────────────────────────────────────────────────
// Returns every channel the current user belongs to, with a count of approved
// discussions for each so the frontend can render a summary without extra calls.
router.get('/', async (req, res) => {
  const userId  = req.user.id;
  const isAdmin = req.user.role === 'admin';
  try {
    const { rows } = await pool.query(
      `SELECT
         c.id,
         c.channel_type,
         c.branch_id,
         c.name,
         b.branch_name,
         (
           SELECT COUNT(*)
           FROM   channel_discussions cd
           WHERE  cd.channel_id = c.id
             AND  cd.status     = 'approved'
         ) AS discussion_count
       FROM  channels c
       LEFT  JOIN branches b ON b.id = c.branch_id
       WHERE $1::boolean                                 -- admin sees all
          OR c.channel_type = 'all'                     -- all-chat is public
          OR EXISTS (                                   -- branch channel membership
               SELECT 1 FROM user_branches ub
               WHERE  ub.user_id   = $2
                 AND  ub.branch_id = c.branch_id
             )
       ORDER BY c.channel_type DESC, c.name`,           // all-chat first, then alpha
      [isAdmin, userId]
    );
    res.json(rows);
  } catch (err) {
    console.error('[Channels] GET / error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── DELETE /api/channels/:id/discussions/:did ─────────────────────────────────
// Permanently deletes a discussion and all its messages (cascade handles cleanup).
// Admin only. Returns 404 if discussion doesn't belong to the given channel.
router.delete('/:id/discussions/:did', validate(channelDiscussionParamsSchema, 'params'), async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only.' });

  const channelId    = parseInt(req.params.id,  10);
  const discussionId = parseInt(req.params.did, 10);
  if (isNaN(channelId) || isNaN(discussionId)) {
    return res.status(400).json({ message: 'Invalid channel or discussion id.' });
  }

  try {
    const { rowCount } = await pool.query(
      'DELETE FROM channel_discussions WHERE id = $1 AND channel_id = $2',
      [discussionId, channelId]
    );
    if (!rowCount) return res.status(404).json({ message: 'Discussion not found.' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[Channels] DELETE discussion error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── GET /api/channels/:id/discussions ─────────────────────────────────────────
// Returns all approved discussions in a channel, newest-updated first.
// Includes a message count so the frontend can render a thread size indicator.
router.get('/:id/discussions', async (req, res) => {
  const userId     = req.user.id;
  const isAdmin    = req.user.role === 'admin';
  const channelId  = parseInt(req.params.id, 10);
  if (isNaN(channelId)) return res.status(400).json({ message: 'Invalid channel id.' });

  const access = await canAccessChannel(userId, isAdmin, channelId);
  if (!access) return res.status(403).json({ message: 'Access denied.' });

  try {
    const { rows } = await pool.query(
      `SELECT
         cd.id,
         cd.channel_id,
         cd.title,
         cd.status,
         cd.created_at,
         cd.updated_at,
         u.id       AS created_by_user_id,
         u.username AS created_by_username,
         (
           SELECT COUNT(*)
           FROM   channel_messages cm
           WHERE  cm.discussion_id = cd.id
         ) AS message_count
       FROM  channel_discussions cd
       JOIN  app_users u ON u.id = cd.created_by_user_id
       WHERE cd.channel_id = $1
         AND cd.status     = 'approved'
       ORDER BY cd.updated_at DESC`,
      [channelId]
    );
    res.json(rows);
  } catch (err) {
    console.error('[Channels] GET discussions error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── POST /api/channels/:id/discussions ────────────────────────────────────────
// Creates a discussion thread inside a channel.
//   - Branch channel  → auto-approved immediately, no admin action required.
//   - All-chat, admin → auto-approved immediately.
//   - All-chat, non-admin → status = 'pending'; a row is also inserted into
//     incoming_requests so the admin approval queue picks it up automatically.
router.post('/:id/discussions', validate(idParamSchema, 'params'), validate(discussionCreateSchema, 'body'), async (req, res) => {
  const userId     = req.user.id;
  const isAdmin    = req.user.role === 'admin';
  const channelId  = parseInt(req.params.id, 10);
  const title      = req.body.title?.trim();

  if (isNaN(channelId)) return res.status(400).json({ message: 'Invalid channel id.' });
  if (!title)           return res.status(400).json({ message: 'Title is required.' });

  const access = await canAccessChannel(userId, isAdmin, channelId);
  if (!access) return res.status(403).json({ message: 'Access denied.' });

  try {
    const { rows: chanRows } = await pool.query(
      'SELECT id, channel_type FROM channels WHERE id = $1',
      [channelId]
    );
    if (!chanRows.length) return res.status(404).json({ message: 'Channel not found.' });

    const { channel_type } = chanRows[0];
    const autoApprove = channel_type === 'branch' || isAdmin;
    const status      = autoApprove ? 'approved' : 'pending';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `INSERT INTO channel_discussions
           (channel_id, created_by_user_id, title, status, approved_by_user_id, approved_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          channelId, userId, title, status,
          autoApprove ? userId : null,
          autoApprove ? new Date() : null,
        ]
      );
      const discussion = rows[0];

      // Non-admin all-chat: submit to the existing incoming_requests approval queue.
      // The admin reviews it via the Incoming Requests page; on approval the
      // dashboardRoutes handler sets channel_discussions.status = 'approved'.
      if (!autoApprove) {
        await client.query(
          `INSERT INTO incoming_requests
             (module, ref, request_data, branch_id, submitted_by_user_id, status)
           VALUES ('channel_discussion', $1, $2::jsonb, NULL, $3, 'pending')`,
          [
            `DISC-${discussion.id}`,
            JSON.stringify({ discussion_id: discussion.id, channel_id: channelId, title }),
            userId,
          ]
        );
      }

      await client.query('COMMIT');
      res.status(201).json({ ...discussion, pending_approval: !autoApprove });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('[Channels] POST discussion error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── GET /api/channels/:id/discussions/:did/messages ───────────────────────────
// Returns all messages in a discussion thread, oldest first.
// The discussion must be approved before messages can be read.
router.get('/:id/discussions/:did/messages', async (req, res) => {
  const userId       = req.user.id;
  const isAdmin      = req.user.role === 'admin';
  const channelId    = parseInt(req.params.id,  10);
  const discussionId = parseInt(req.params.did, 10);

  if (isNaN(channelId) || isNaN(discussionId)) {
    return res.status(400).json({ message: 'Invalid channel or discussion id.' });
  }

  const access = await canAccessChannel(userId, isAdmin, channelId);
  if (!access) return res.status(403).json({ message: 'Access denied.' });

  const { rows: disc } = await pool.query(
    `SELECT 1 FROM channel_discussions
     WHERE id = $1 AND channel_id = $2 AND status = 'approved'`,
    [discussionId, channelId]
  );
  if (!disc.length) {
    return res.status(404).json({ message: 'Discussion not found or not yet approved.' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT
         cm.id,
         cm.discussion_id,
         cm.sender_id,
         u.username AS sender_username,
         cm.content,
         cm.created_at
       FROM  channel_messages cm
       JOIN  app_users u ON u.id = cm.sender_id
       WHERE cm.discussion_id = $1
       ORDER BY cm.created_at ASC`,
      [discussionId]
    );
    res.json(rows);
  } catch (err) {
    console.error('[Channels] GET messages error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── POST /api/channels/:id/discussions/:did/messages ──────────────────────────
// Posts a message to an approved discussion thread.
// The discussion must already be approved; pending/rejected discussions block posting.
router.post('/:id/discussions/:did/messages', validate(channelDiscussionParamsSchema, 'params'), validate(discussionMessageSchema, 'body'), async (req, res) => {
  const userId       = req.user.id;
  const isAdmin      = req.user.role === 'admin';
  const channelId    = parseInt(req.params.id,  10);
  const discussionId = parseInt(req.params.did, 10);
  const content      = req.body.content?.trim();

  if (isNaN(channelId) || isNaN(discussionId)) {
    return res.status(400).json({ message: 'Invalid channel or discussion id.' });
  }
  if (!content) return res.status(400).json({ message: 'Content is required.' });

  const access = await canAccessChannel(userId, isAdmin, channelId);
  if (!access) return res.status(403).json({ message: 'Access denied.' });

  const { rows: disc } = await pool.query(
    `SELECT 1 FROM channel_discussions
     WHERE id = $1 AND channel_id = $2 AND status = 'approved'`,
    [discussionId, channelId]
  );
  if (!disc.length) {
    return res.status(404).json({ message: 'Discussion not found or not yet approved.' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO channel_messages (discussion_id, sender_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, discussion_id, sender_id, content, created_at`,
      [discussionId, userId, content]
    );

    // Bump updated_at so discussion lists re-sort to show most active threads first
    await pool.query(
      'UPDATE channel_discussions SET updated_at = NOW() WHERE id = $1',
      [discussionId]
    );

    res.status(201).json({ ...rows[0], sender_username: req.user.username });
  } catch (err) {
    console.error('[Channels] POST message error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── POST /api/channels/:id/discussions/:did/read ───────────────────────────────
// REST fallback for marking a discussion read when the socket is unavailable.
// The socket handler (disc:mark_read) is the primary path; this is a safety net.
router.post('/:id/discussions/:did/read', validate(channelDiscussionParamsSchema, 'params'), validate(discussionReadSchema, 'body'), async (req, res) => {
  const userId       = req.user.id;
  const isAdmin      = req.user.role === 'admin';
  const channelId    = parseInt(req.params.id,  10);
  const discussionId = parseInt(req.params.did, 10);
  const lastMessageId = parseInt(req.body.last_message_id, 10);

  if (isNaN(channelId) || isNaN(discussionId)) {
    return res.status(400).json({ message: 'Invalid channel or discussion id.' });
  }
  if (isNaN(lastMessageId)) {
    return res.status(400).json({ message: 'last_message_id must be a number.' });
  }

  const access = await canAccessChannel(userId, isAdmin, channelId);
  if (!access) return res.status(403).json({ message: 'Access denied.' });

  try {
    await pool.query(
      `INSERT INTO discussion_read_states
         (user_id, discussion_id, last_read_message_id, last_read_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (user_id, discussion_id) DO UPDATE
         SET last_read_message_id = GREATEST(
               COALESCE(discussion_read_states.last_read_message_id, 0),
               EXCLUDED.last_read_message_id
             ),
             last_read_at = NOW()`,
      [userId, discussionId, lastMessageId]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('[Channels] POST read error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// ── GET /api/channels/:id/discussions/:did/readers ────────────────────────────
// Returns the read-state list for a discussion plus the total channel member count,
// so the frontend can display "Seen by X / Y members".
router.get('/:id/discussions/:did/readers', async (req, res) => {
  const userId       = req.user.id;
  const isAdmin      = req.user.role === 'admin';
  const channelId    = parseInt(req.params.id,  10);
  const discussionId = parseInt(req.params.did, 10);

  if (isNaN(channelId) || isNaN(discussionId)) {
    return res.status(400).json({ message: 'Invalid channel or discussion id.' });
  }

  const access = await canAccessChannel(userId, isAdmin, channelId);
  if (!access) return res.status(403).json({ message: 'Access denied.' });

  try {
    // Channel info (needed for member_count calculation)
    const { rows: chanRows } = await pool.query(
      'SELECT channel_type, branch_id FROM channels WHERE id = $1',
      [channelId]
    );
    if (!chanRows.length) return res.status(404).json({ message: 'Channel not found.' });
    const { channel_type, branch_id } = chanRows[0];

    // Latest message id — used by the client to decide who "has seen" the thread
    const { rows: lastMsg } = await pool.query(
      'SELECT MAX(id) AS latest_id FROM channel_messages WHERE discussion_id = $1',
      [discussionId]
    );
    const latestMessageId = lastMsg[0]?.latest_id ?? null;

    // All readers with their last-read position
    const { rows: readers } = await pool.query(
      `SELECT drs.user_id,
              u.username,
              drs.last_read_message_id,
              drs.last_read_at
       FROM   discussion_read_states drs
       JOIN   app_users u ON u.id = drs.user_id
       WHERE  drs.discussion_id = $1
       ORDER  BY drs.last_read_at DESC`,
      [discussionId]
    );

    // Total channel members (for the "/ Y" denominator)
    let memberCount = 0;
    if (channel_type === 'all') {
      const { rows } = await pool.query(
        'SELECT COUNT(*) AS cnt FROM app_users WHERE is_active = true'
      );
      memberCount = parseInt(rows[0].cnt, 10);
    } else {
      const { rows } = await pool.query(
        'SELECT COUNT(*) AS cnt FROM user_branches WHERE branch_id = $1',
        [branch_id]
      );
      memberCount = parseInt(rows[0].cnt, 10);
    }

    res.json({ readers, latest_message_id: latestMessageId, member_count: memberCount });
  } catch (err) {
    console.error('[Channels] GET readers error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

export default router;
