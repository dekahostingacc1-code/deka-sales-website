/**
 * channelSocket.js
 * Socket.IO handlers for group-discussion presence, typing, and read state.
 *
 * Registered separately from chatSocket.js so DM and channel logic stay isolated.
 * Call once from server.js after the io instance is created:
 *   import { registerChannelSocket } from './channelSocket.js';
 *   registerChannelSocket(io);
 *
 * The io.use() auth middleware is already installed by registerChatSocket (same io
 * instance), so socket.user is already populated when these handlers run.
 *
 * ── Room naming ───────────────────────────────────────────────────────────────
 *   disc:{discussionId}  — per-discussion room; users join when opening a thread
 *
 * ── Events (client → server) ─────────────────────────────────────────────────
 *   disc:join          { discussion_id }                     Subscribe to discussion room
 *   disc:leave         { discussion_id }                     Leave discussion room
 *   disc:typing_start  { discussion_id }                     User started typing
 *   disc:typing_stop   { discussion_id }                     User stopped typing
 *   disc:mark_read     { discussion_id, last_message_id }    Persist read-state + broadcast
 *
 * ── Events (server → client) ─────────────────────────────────────────────────
 *   disc:presence      { discussion_id, users: [{id, username}] }
 *   disc:typing        { discussion_id, user_id, username, typing: boolean }
 *   disc:read_update   { discussion_id, reader_id, reader_username, last_read_message_id }
 */

import { pool } from './db.js';

// In-memory presence: Map<discussionId, Map<userId, {userId, username, socketId}>>
// Reset on server restart (acceptable for a presence foundation).
const discPresence = new Map();

function getPresenceUsers(discussionId) {
  const room = discPresence.get(discussionId);
  if (!room) return [];
  return Array.from(room.values()).map(({ userId, username }) => ({ id: userId, username }));
}

function leaveDiscRoom(socket, did, io, userId) {
  socket.leave(`disc:${did}`);
  const room = discPresence.get(did);
  if (!room) return;
  room.delete(userId);
  if (room.size === 0) {
    discPresence.delete(did);
  } else {
    io.to(`disc:${did}`).emit('disc:presence', {
      discussion_id: did,
      users: getPresenceUsers(did),
    });
  }
}

export function registerChannelSocket(io) {
  io.on('connection', (socket) => {
    const { id: userId, username } = socket.user;
    // Track which discussion rooms this socket has joined so we can clean up on disconnect
    const joinedRooms = new Set();

    // ── disc:join ──────────────────────────────────────────────────────────
    socket.on('disc:join', async ({ discussion_id }) => {
      if (!discussion_id) return;
      const did = Number(discussion_id);

      // Verify channel access before admitting to the room
      try {
        const { rows } = await pool.query(
          `SELECT cd.id, c.channel_type, c.branch_id
           FROM   channel_discussions cd
           JOIN   channels c ON c.id = cd.channel_id
           WHERE  cd.id = $1 AND cd.status = 'approved'`,
          [did]
        );
        if (!rows.length) return;

        const { channel_type, branch_id } = rows[0];
        const isAdmin = socket.user.role === 'admin';

        if (!isAdmin && channel_type === 'branch') {
          const { rows: ub } = await pool.query(
            `SELECT 1 FROM user_branches WHERE user_id = $1 AND branch_id = $2`,
            [userId, branch_id]
          );
          if (!ub.length) return;
        }
      } catch (err) {
        console.error('[ChannelSocket] disc:join access check error:', err);
        return;
      }

      socket.join(`disc:${did}`);
      joinedRooms.add(did);

      if (!discPresence.has(did)) discPresence.set(did, new Map());
      discPresence.get(did).set(userId, { userId, username, socketId: socket.id });

      // Broadcast updated presence to everyone in the room (including the joiner)
      io.to(`disc:${did}`).emit('disc:presence', {
        discussion_id: did,
        users: getPresenceUsers(did),
      });
    });

    // ── disc:leave ─────────────────────────────────────────────────────────
    socket.on('disc:leave', ({ discussion_id }) => {
      if (!discussion_id) return;
      const did = Number(discussion_id);
      leaveDiscRoom(socket, did, io, userId);
      joinedRooms.delete(did);
    });

    // ── disc:typing_start ──────────────────────────────────────────────────
    socket.on('disc:typing_start', ({ discussion_id }) => {
      if (!discussion_id) return;
      socket.to(`disc:${discussion_id}`).emit('disc:typing', {
        discussion_id: Number(discussion_id),
        user_id: userId,
        username,
        typing: true,
      });
    });

    // ── disc:typing_stop ───────────────────────────────────────────────────
    socket.on('disc:typing_stop', ({ discussion_id }) => {
      if (!discussion_id) return;
      socket.to(`disc:${discussion_id}`).emit('disc:typing', {
        discussion_id: Number(discussion_id),
        user_id: userId,
        username,
        typing: false,
      });
    });

    // ── disc:send_message ──────────────────────────────────────────────────
    // Persists a new message and broadcasts disc:new_message to everyone in the
    // discussion room (io.to includes the sender so all tabs update immediately).
    // Uses a Socket.IO acknowledgment so the client can detect delivery failures.
    socket.on('disc:send_message', async ({ discussion_id, content }, ack) => {
      if (!discussion_id || !content?.trim()) {
        return ack?.({ error: 'discussion_id and content are required.' });
      }
      const did = Number(discussion_id);

      try {
        // Verify the discussion is approved and the user still has access
        const { rows } = await pool.query(
          `SELECT cd.id, c.channel_type, c.branch_id
           FROM   channel_discussions cd
           JOIN   channels c ON c.id = cd.channel_id
           WHERE  cd.id = $1 AND cd.status = 'approved'`,
          [did]
        );
        if (!rows.length) return ack?.({ error: 'Discussion not found or not approved.' });

        const { channel_type, branch_id } = rows[0];
        const isAdmin = socket.user.role === 'admin';
        if (!isAdmin && channel_type === 'branch') {
          const { rows: ub } = await pool.query(
            'SELECT 1 FROM user_branches WHERE user_id = $1 AND branch_id = $2',
            [userId, branch_id]
          );
          if (!ub.length) return ack?.({ error: 'Access denied.' });
        }

        // Persist message
        const { rows: msg } = await pool.query(
          `INSERT INTO channel_messages (discussion_id, sender_id, content)
           VALUES ($1, $2, $3)
           RETURNING id, discussion_id, sender_id, content, created_at`,
          [did, userId, content.trim()]
        );

        // Bump discussion updated_at so list ordering stays fresh
        await pool.query(
          'UPDATE channel_discussions SET updated_at = NOW() WHERE id = $1',
          [did]
        );

        // Broadcast to ALL sockets in the room, including the sender
        io.to(`disc:${did}`).emit('disc:new_message', {
          ...msg[0],
          sender_username: username,
        });

        ack?.({ ok: true });
      } catch (err) {
        console.error('[ChannelSocket] disc:send_message error:', err);
        ack?.({ error: 'Failed to send message.' });
      }
    });

    // ── disc:mark_read ─────────────────────────────────────────────────────
    // Upserts the read state for this user+discussion and broadcasts to others
    // in the room so their "seen by" counters update in real time.
    socket.on('disc:mark_read', async ({ discussion_id, last_message_id }) => {
      if (!discussion_id || !last_message_id) return;
      const did = Number(discussion_id);
      const mid = Number(last_message_id);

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
          [userId, did, mid]
        );

        // Notify others so their seen-by display refreshes live
        socket.to(`disc:${did}`).emit('disc:read_update', {
          discussion_id: did,
          reader_id: userId,
          reader_username: username,
          last_read_message_id: mid,
        });
      } catch (err) {
        console.error('[ChannelSocket] disc:mark_read error:', err);
      }
    });

    // ── disconnect ─────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      for (const did of joinedRooms) {
        leaveDiscRoom(socket, did, io, userId);
      }
      joinedRooms.clear();
    });
  });
}
