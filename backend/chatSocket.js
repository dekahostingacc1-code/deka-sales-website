/**
 * chatSocket.js
 * Socket.IO event handlers for real-time chat.
 *
 * Usage — called once from server.js after io is created:
 *   import { registerChatSocket } from './chatSocket.js';
 *   registerChatSocket(io);
 *
 * ── Authentication ────────────────────────────────────────────────────────────
 * The JWT lives in an httpOnly cookie set by POST /api/auth/login — the client
 * just needs to connect with credentials enabled so the browser attaches it:
 *   const socket = io('http://localhost:4000', { withCredentials: true });
 *
 * The Socket.IO middleware reads and verifies that cookie using the same
 * JWT_SECRET as the REST API. Connections without a valid token are rejected
 * before the `connection` event fires.
 *
 * ── Room naming ───────────────────────────────────────────────────────────────
 * Each conversation gets its own room: `conversation_<id>`
 * Users join only the rooms for conversations they are participants of.
 * Participation is re-verified against the database on every join_conversation
 * event — not just at connection time — so there is no way to listen in on
 * a conversation by guessing a room name.
 *
 * ── Events (client → server) ─────────────────────────────────────────────────
 *   join_conversation   { conversation_id }          Subscribe to a conversation room
 *   send_message        { conversation_id, content } Persist + broadcast a message
 *   typing              { conversation_id }          Notify others that user is typing
 *   stop_typing         { conversation_id }          Cancel the typing indicator
 *   mark_read           { conversation_id }          Mark incoming messages as read
 *
 * ── Events (server → client) ─────────────────────────────────────────────────
 *   new_message         { id, conversation_id, sender_id, sender_username,
 *                         content, is_read, created_at }
 *   user_typing         { conversation_id, user_id, username }
 *   user_stop_typing    { conversation_id, user_id }
 *   messages_read       { conversation_id, read_by_user_id }
 *   chat_error          { message }                  Sent only to the socket that caused it
 */

import jwt from 'jsonwebtoken';
import { parseCookie } from 'cookie';
import { pool } from './db.js';
import { AUTH_COOKIE_NAME } from './cookieOptions.js';

// Returns all user IDs who share at least one conversation with the given user.
// Used to determine which clients to notify on connect / disconnect.
async function getPartnerIds(userId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT cp2.user_id AS partner_id
     FROM   chat_conversation_participants cp1
     JOIN   chat_conversation_participants cp2
       ON   cp2.conversation_id = cp1.conversation_id
      AND   cp2.user_id <> $1
     WHERE  cp1.user_id = $1`,
    [userId]
  );
  return rows.map((r) => r.partner_id);
}

export function registerChatSocket(io) {

  // userId (number) → Set<socketId (string)>
  // Tracks every open socket per user so multi-tab sessions are handled correctly:
  // the user is only considered offline when their last socket disconnects.
  const onlineUsers = new Map();

  // ── Authentication Middleware ────────────────────────────────────────────────
  // Runs synchronously before the `connection` event for every new socket.
  // Rejects the connection outright if the token is missing or invalid —
  // the client will receive a connect_error event with the reason.
  //
  // The JWT lives in the httpOnly auth cookie, not in socket.handshake.auth —
  // the browser attaches it automatically to the handshake request as long as
  // the client connects with `withCredentials: true`. Socket.IO doesn't parse
  // cookies itself, so we parse the raw Cookie header here.
  io.use((socket, next) => {
    const cookies = parseCookie(socket.handshake.headers.cookie || '');
    const token = cookies[AUTH_COOKIE_NAME];

    if (!token) {
      return next(new Error('Authentication required. No auth cookie present on the socket handshake.'));
    }

    try {
      // Re-use the same secret as the REST JWT middleware so tokens are interchangeable
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded; // { id, username, role, ... }
      next();
    } catch {
      next(new Error('Invalid or expired token.'));
    }
  });

  // ── Connection Handler ───────────────────────────────────────────────────────
  io.on('connection', async (socket) => {
    const { id: userId, username } = socket.user;
    console.log(`[Chat] Connected  — ${username} (userId=${userId}, socketId=${socket.id})`);

    // ── Online presence ──────────────────────────────────────────────────────
    // Each user joins a personal room so partners can reach all their open tabs
    // with a single io.to(`user_${id}`) call.
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);
    socket.join(`user_${userId}`);

    try {
      const partnerIds = await getPartnerIds(userId);
      // Notify existing partners that this user came online
      partnerIds.forEach((pid) => io.to(`user_${pid}`).emit('user_online', { user_id: userId }));
      // Tell this socket which of its partners are already online
      socket.emit('online_users', { user_ids: partnerIds.filter((pid) => onlineUsers.has(pid)) });
    } catch (err) {
      console.error('[Chat] Failed to broadcast online status on connect:', err);
    }

    // ── join_conversation ──────────────────────────────────────────────────────
    // The client must call this before it can receive or send messages for a
    // specific conversation. We verify DB participation on every call so the
    // room name alone is never a sufficient access credential.
    socket.on('join_conversation', async ({ conversation_id }) => {
      if (!conversation_id) {
        return socket.emit('chat_error', { message: 'join_conversation requires conversation_id.' });
      }

      try {
        const { rows } = await pool.query(
          `SELECT 1 FROM chat_conversation_participants
           WHERE conversation_id = $1 AND user_id = $2`,
          [conversation_id, userId]
        );

        if (!rows.length) {
          return socket.emit('chat_error', {
            message: 'Access denied — you are not a participant in this conversation.',
          });
        }

        const room = `conversation_${conversation_id}`;
        socket.join(room);
        console.log(`[Chat] ${username} joined ${room}`);
      } catch (err) {
        console.error('[Chat] join_conversation error:', err);
        socket.emit('chat_error', { message: 'Failed to join conversation.' });
      }
    });

    // ── send_message ───────────────────────────────────────────────────────────
    // 1. Re-verify the sender is still a participant (defence-in-depth).
    // 2. Persist the message to the database.
    // 3. Update the conversation's updated_at so list ordering stays fresh.
    // 4. Broadcast the full message object to everyone in the room,
    //    including the sender (so all of the sender's open tabs/devices receive it).
    socket.on('send_message', async ({ conversation_id, content }) => {
      if (!conversation_id || !content?.trim()) {
        return socket.emit('chat_error', {
          message: 'send_message requires conversation_id and non-empty content.',
        });
      }

      try {
        // Participant guard
        const { rows: access } = await pool.query(
          `SELECT 1 FROM chat_conversation_participants
           WHERE conversation_id = $1 AND user_id = $2`,
          [conversation_id, userId]
        );
        if (!access.length) {
          return socket.emit('chat_error', {
            message: 'Access denied — you are not a participant in this conversation.',
          });
        }

        // Persist
        const { rows } = await pool.query(
          `INSERT INTO chat_messages (conversation_id, sender_id, content)
           VALUES ($1, $2, $3)
           RETURNING id, conversation_id, sender_id, content, is_read, seen_at, created_at`,
          [conversation_id, userId, content.trim()]
        );
        const message = rows[0];

        // Bump updated_at on the conversation so list re-sorts correctly
        await pool.query(
          'UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1',
          [conversation_id]
        );

        // Broadcast — io.to() includes the sender; socket.to() would exclude them
        io.to(`conversation_${conversation_id}`).emit('new_message', {
          ...message,
          sender_username: username,
        });
      } catch (err) {
        console.error('[Chat] send_message error:', err);
        socket.emit('chat_error', { message: 'Failed to send message.' });
      }
    });

    // ── typing ─────────────────────────────────────────────────────────────────
    // Lightweight — no DB write. Forwarded only to others in the room (not back
    // to the sender) so the sender's own UI does not need to filter it out.
    socket.on('typing', ({ conversation_id }) => {
      if (!conversation_id) return;
      socket.to(`conversation_${conversation_id}`).emit('user_typing', {
        conversation_id,
        user_id: userId,
        username,
      });
    });

    // ── stop_typing ────────────────────────────────────────────────────────────
    socket.on('stop_typing', ({ conversation_id }) => {
      if (!conversation_id) return;
      socket.to(`conversation_${conversation_id}`).emit('user_stop_typing', {
        conversation_id,
        user_id: userId,
      });
    });

    // ── mark_seen ─────────────────────────────────────────────────────────────
    // Sets seen_at on every unseen message from the other user in a conversation.
    // Emits messages_seen to the room (excluding this socket) so the sender's UI
    // can show a "Seen" receipt in real time.
    socket.on('mark_seen', async ({ conversation_id }) => {
      if (!conversation_id) return;
      try {
        const { rows } = await pool.query(
          `UPDATE chat_messages
           SET    seen_at = NOW()
           WHERE  conversation_id = $1
             AND  sender_id       <> $2
             AND  seen_at         IS NULL
           RETURNING seen_at`,
          [conversation_id, userId]
        );
        if (!rows.length) return; // nothing was unseen
        socket.to(`conversation_${conversation_id}`).emit('messages_seen', {
          conversation_id,
          seen_at: rows[0].seen_at,
        });
      } catch (err) {
        console.error('[Chat] mark_seen error:', err);
      }
    });

    // ── mark_read ──────────────────────────────────────────────────────────────
    // Updates is_read in the DB for all unread messages from the other user,
    // then notifies the room so the sender's UI can update its read receipts.
    socket.on('mark_read', async ({ conversation_id }) => {
      if (!conversation_id) return;

      try {
        await pool.query(
          `UPDATE chat_messages
           SET    is_read = true
           WHERE  conversation_id = $1
             AND  sender_id       <> $2
             AND  is_read         = false`,
          [conversation_id, userId]
        );

        // Notify everyone else in the room (e.g. sender sees a "read" tick)
        socket.to(`conversation_${conversation_id}`).emit('messages_read', {
          conversation_id,
          read_by_user_id: userId,
        });
      } catch (err) {
        console.error('[Chat] mark_read error:', err);
      }
    });

    // ── disconnect ─────────────────────────────────────────────────────────────
    // Socket.IO automatically removes the socket from all rooms on disconnect.
    // If this was the user's last socket, broadcast offline to their partners.
    socket.on('disconnect', async (reason) => {
      console.log(`[Chat] Disconnected — ${username} (userId=${userId}, reason=${reason})`);

      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          try {
            const partnerIds = await getPartnerIds(userId);
            partnerIds.forEach((pid) => io.to(`user_${pid}`).emit('user_offline', { user_id: userId }));
          } catch (err) {
            console.error('[Chat] Failed to broadcast offline status on disconnect:', err);
          }
        }
      }
    });
  });
}
