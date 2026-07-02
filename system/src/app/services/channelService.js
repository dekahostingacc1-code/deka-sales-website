/**
 * channelService.js
 * Socket.IO helpers for group-discussion presence, typing, and read state.
 *
 * ── Design ────────────────────────────────────────────────────────────────────
 * Shares the single socket connection managed by chatService.js via getSocket().
 * No new WebSocket is opened — channel events ride the same connection as DMs.
 *
 * ── Usage pattern ─────────────────────────────────────────────────────────────
 * // In a React component (typically ThreadView):
 * useEffect(() => {
 *   joinDiscussion(discussion.id);
 *   const offPresence = onDiscPresence(({ users }) => setOnline(users));
 *   const offTyping   = onDiscTyping(({ user_id, username, typing }) => { ... });
 *   const offRead     = onDiscReadUpdate(({ reader_id, ... }) => { ... });
 *   return () => {
 *     leaveDiscussion(discussion.id);
 *     offPresence(); offTyping(); offRead();
 *   };
 * }, [discussion.id]);
 *
 * ── Events (client → server) ─────────────────────────────────────────────────
 *   disc:join          { discussion_id }
 *   disc:leave         { discussion_id }
 *   disc:typing_start  { discussion_id }
 *   disc:typing_stop   { discussion_id }
 *   disc:mark_read     { discussion_id, last_message_id }
 *
 * ── Events (server → client) ─────────────────────────────────────────────────
 *   disc:presence      { discussion_id, users: [{id, username}] }
 *   disc:typing        { discussion_id, user_id, username, typing: boolean }
 *   disc:read_update   { discussion_id, reader_id, reader_username, last_read_message_id }
 */

import { getSocket } from './chatService';

// ── Internal helpers ──────────────────────────────────────────────────────────

function _emit(fnName, event, payload) {
  const s = getSocket();
  if (s?.connected) {
    s.emit(event, payload);
  } else {
    console.warn(`[Channel] ${fnName}() — socket not connected, skipped.`);
  }
}

function _on(event, callback) {
  const s = getSocket();
  if (!s) {
    console.warn(`[Channel] on('${event}') called before socket is initialized.`);
    return () => {};
  }
  s.on(event, callback);
  return () => s?.off(event, callback);
}

// ── Emitters ──────────────────────────────────────────────────────────────────

/**
 * joinDiscussion — subscribe this socket to a discussion room.
 * The server verifies channel access before admitting the socket.
 * Call when the user opens a discussion thread.
 */
export function joinDiscussion(discussionId) {
  _emit('joinDiscussion', 'disc:join', { discussion_id: discussionId });
}

/**
 * leaveDiscussion — leave the discussion room.
 * Call on component unmount so presence clears promptly.
 */
export function leaveDiscussion(discussionId) {
  _emit('leaveDiscussion', 'disc:leave', { discussion_id: discussionId });
}

/**
 * emitDiscTypingStart — tell others in the discussion that the user is typing.
 * No DB write; forwarded only to other room members.
 */
export function emitDiscTypingStart(discussionId) {
  _emit('emitDiscTypingStart', 'disc:typing_start', { discussion_id: discussionId });
}

/**
 * emitDiscTypingStop — cancel the typing indicator.
 * Call on blur, send, or after a debounce timeout.
 */
export function emitDiscTypingStop(discussionId) {
  _emit('emitDiscTypingStop', 'disc:typing_stop', { discussion_id: discussionId });
}

/**
 * emitDiscMarkRead — persist the furthest message the user has read.
 * The server upserts discussion_read_states and broadcasts disc:read_update to others.
 *
 * @param {number} discussionId
 * @param {number} lastMessageId  — id of the latest message the user has seen
 */
export function emitDiscMarkRead(discussionId, lastMessageId) {
  _emit('emitDiscMarkRead', 'disc:mark_read', {
    discussion_id: discussionId,
    last_message_id: lastMessageId,
  });
}

/**
 * sendDiscMessage — send a message to a discussion room via socket.
 * The server persists the message and broadcasts disc:new_message to all room members
 * including the sender, so the message appears in real time for everyone.
 *
 * @param {number}   discussionId
 * @param {string}   content
 * @param {Function} onError  — called with an error string on delivery failure
 */
export function sendDiscMessage(discussionId, content, onError) {
  const s = getSocket();
  if (!s?.connected) {
    console.warn('[Channel] sendDiscMessage() — socket not connected, skipped.');
    onError?.('Not connected.');
    return;
  }
  s.emit('disc:send_message', { discussion_id: discussionId, content }, (ack) => {
    if (ack?.error) onError?.(ack.error);
  });
}

// ── Listeners ─────────────────────────────────────────────────────────────────
// Each function returns a cleanup () => void for React useEffect hooks.

/**
 * onDiscPresence — fires when anyone joins or leaves the discussion room.
 * Payload: { discussion_id: number, users: Array<{ id: number, username: string }> }
 * The users array is the complete current set — replace, don't merge.
 */
export function onDiscPresence(callback) {
  return _on('disc:presence', callback);
}

/**
 * onDiscTyping — fires when another user starts or stops typing.
 * Payload: { discussion_id: number, user_id: number, username: string, typing: boolean }
 * typing=true → add to indicator; typing=false → remove.
 * Auto-clear on the client after 4s in case the stop event is missed.
 */
export function onDiscTyping(callback) {
  return _on('disc:typing', callback);
}

/**
 * onDiscReadUpdate — fires when another user marks the discussion as read.
 * Payload: { discussion_id: number, reader_id: number, reader_username: string,
 *            last_read_message_id: number }
 * Use this to update "Seen by" names in real time.
 */
export function onDiscReadUpdate(callback) {
  return _on('disc:read_update', callback);
}

/**
 * onDiscNewMessage — fires when a new message is broadcast to the discussion room.
 * Payload: { id, discussion_id, sender_id, sender_username, content, created_at }
 * Fires for ALL room members including the sender — append to messages state directly.
 */
export function onDiscNewMessage(callback) {
  return _on('disc:new_message', callback);
}
