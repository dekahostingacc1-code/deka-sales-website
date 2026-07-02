/**
 * chatService.js
 * Socket.IO connection manager and real-time chat helper for the system frontend.
 *
 * ── Design: module singleton ──────────────────────────────────────────────────
 * A single `socket` variable is held at module scope. This means every component
 * that imports from this file shares the exact same connection — there is never
 * more than one WebSocket open to the server regardless of how many components
 * or pages are mounted simultaneously.
 *
 * ── Lifecycle ─────────────────────────────────────────────────────────────────
 *   Login  → connectSocket()     (called from Login.jsx right after a successful login)
 *   Logout → disconnectSocket()  (called from Layout.jsx before the auth cookie is cleared)
 *
 * connectSocket() is intentionally NOT called on module import. The httpOnly
 * auth cookie must already be set when it is called, so it must run after a
 * successful login response.
 *
 * ── Socket URL ────────────────────────────────────────────────────────────────
 * Derived from VITE_API_URL by stripping the /api path segment.
 *   VITE_API_URL=http://localhost:4000/api  →  SOCKET_URL=http://localhost:4000
 * Socket.IO always connects to the server root, not to /api.
 *
 * ── Event listener pattern ────────────────────────────────────────────────────
 * Every on*() function returns a cleanup function so React useEffect hooks can
 * deregister listeners without leaking memory or triggering stale callbacks:
 *
 *   useEffect(() => {
 *     const off = onNewMessage((msg) => setMessages(prev => [...prev, msg]));
 *     return off; // called on unmount
 *   }, []);
 *
 * ── Emitter functions ─────────────────────────────────────────────────────────
 * joinConversation(), sendMessage(), emitTyping(), etc. are thin wrappers around
 * socket.emit(). They guard against calling emit when disconnected and log a
 * warning instead of throwing so UI components stay stable during reconnection.
 */

import { io } from 'socket.io-client';

// Derive the WebSocket server root from the existing VITE_API_URL env var.
// Strips the trailing /api segment so Socket.IO connects to the correct origin.
const SOCKET_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api')
  .replace(/\/api\/?$/, '');

// Module-level singleton — null until connectSocket() is called.
let socket = null;

// ── Internal helpers ──────────────────────────────────────────────────────────

/**
 * _guardEmit — returns true if the socket is ready to emit.
 * Logs a warning (not an error) when the socket is not connected so UI components
 * gracefully handle brief disconnects without crashing.
 */
function _guardEmit(fnName) {
  if (socket?.connected) return true;
  console.warn(`[Chat] ${fnName}() called but socket is not connected — skipped.`);
  return false;
}

/**
 * _on — registers a listener on the current socket and returns a cleanup function.
 * Returns a no-op cleanup if the socket does not exist yet so callers do not need
 * to null-check the return value.
 */
function _on(event, callback) {
  if (!socket) {
    console.warn(`[Chat] on('${event}') called before socket is initialized.`);
    return () => {};
  }
  socket.on(event, callback);
  // Arrow function captures both socket ref and callback for exact removal.
  // socket?.off uses optional chaining in case disconnect() nulled it first.
  return () => socket?.off(event, callback);
}

// ── Connection management ─────────────────────────────────────────────────────

/**
 * connectSocket — creates the Socket.IO connection and attaches base lifecycle
 * listeners. Must be called after a successful login (so the httpOnly auth
 * cookie is set).
 *
 * Safe to call multiple times — returns the existing socket if already connected.
 *
 * @returns {Socket} The socket instance. If the auth cookie is missing/expired,
 * the server rejects the handshake and a `connect_error` event fires instead.
 */
export function connectSocket() {
  // Already connected — reuse the existing socket.
  if (socket?.connected) {
    console.log('[Chat] connectSocket() called — socket already connected, reusing.');
    return socket;
  }

  socket = io(SOCKET_URL, {
    // The auth cookie is httpOnly, so it can't be read here and passed in the
    // handshake payload — withCredentials makes the browser attach it automatically.
    // Verified server-side by the Socket.IO middleware in chatSocket.js.
    withCredentials: true,

    // Skip HTTP long-polling and open a WebSocket immediately.
    // This avoids an extra round-trip and is safe since we control both ends.
    transports: ['websocket'],

    // Automatically attempt to reconnect on unexpected drops.
    reconnection: true,
    reconnectionAttempts: 5,    // give up after 5 attempts
    reconnectionDelay: 2000,    // wait 2s between attempts
    reconnectionDelayMax: 10000,
  });

  // ── Base lifecycle listeners (attached once at connect time) ───────────────
  // These run for the lifetime of the socket. Component-level listeners are
  // registered separately via the on*() helpers below and cleaned up on unmount.

  socket.on('connect', () => {
    console.log(`[Chat] Connected — socketId=${socket.id}`);
  });

  socket.on('disconnect', (reason) => {
    // 'io server disconnect' means the server explicitly closed the connection
    // (e.g. invalid token). Don't auto-reconnect in that case.
    console.log(`[Chat] Disconnected — reason=${reason}`);
  });

  socket.on('connect_error', (err) => {
    // Fires when the server rejects the connection (e.g. JWT expired or missing).
    // The error message comes from the next(new Error(...)) call in chatSocket.js.
    console.error(`[Chat] Connection error — ${err.message}`);
  });

  socket.on('reconnect', (attempt) => {
    console.log(`[Chat] Reconnected after ${attempt} attempt(s).`);
  });

  socket.on('reconnect_failed', () => {
    console.error('[Chat] Reconnection failed after maximum attempts.');
  });

  // Server-emitted error for invalid events (e.g. access denied on join_conversation).
  // Logged here as a base handler; components can add their own via onChatError().
  socket.on('chat_error', ({ message }) => {
    console.error(`[Chat] Server error — ${message}`);
  });

  return socket;
}

/**
 * disconnectSocket — cleanly closes the socket and nulls the module reference.
 * Call this on logout so the server releases the connection and room memberships.
 */
export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
    console.log('[Chat] Socket disconnected and cleared.');
  }
}

/**
 * getSocket — returns the current socket instance (or null if not connected).
 * Prefer the specific helper functions below over using getSocket() directly.
 */
export function getSocket() {
  return socket;
}

/**
 * isConnected — returns true if the socket exists and is currently connected.
 * Useful for conditional UI (e.g. showing a connection status indicator).
 */
export function isConnected() {
  return socket?.connected === true;
}

// ── Emitters (client → server) ────────────────────────────────────────────────

/**
 * joinConversation — subscribe this socket to a conversation room.
 * Must be called before send_message, typing, or mark_read events for that conversation.
 * The server re-verifies DB participation before admitting the socket to the room.
 *
 * @param {number} conversationId
 */
export function joinConversation(conversationId) {
  if (!_guardEmit('joinConversation')) return;
  socket.emit('join_conversation', { conversation_id: conversationId });
}

/**
 * sendMessage — emit a message to a conversation in real time.
 * The server persists the message and broadcasts new_message to all room members.
 * Prefer this over the REST POST endpoint for real-time delivery.
 *
 * @param {number} conversationId
 * @param {string} content
 */
export function sendMessage(conversationId, content) {
  if (!_guardEmit('sendMessage')) return;
  socket.emit('send_message', { conversation_id: conversationId, content });
}

/**
 * emitTyping — tell others in the conversation that the current user is typing.
 * The server forwards this only to other participants (not back to the sender).
 * No DB write occurs on the server for this event.
 *
 * @param {number} conversationId
 */
export function emitTyping(conversationId) {
  if (!_guardEmit('emitTyping')) return;
  socket.emit('typing', { conversation_id: conversationId });
}

/**
 * emitStopTyping — cancel the typing indicator.
 *
 * @param {number} conversationId
 */
export function emitStopTyping(conversationId) {
  if (!_guardEmit('emitStopTyping')) return;
  socket.emit('stop_typing', { conversation_id: conversationId });
}

/**
 * emitMarkRead — tell the server to mark all unread messages as read.
 * The server updates is_read in the DB and emits messages_read to the room.
 *
 * @param {number} conversationId
 */
export function emitMarkRead(conversationId) {
  if (!_guardEmit('emitMarkRead')) return;
  socket.emit('mark_read', { conversation_id: conversationId });
}

// ── Listeners (server → client) ───────────────────────────────────────────────
// Each function returns a cleanup () => void for use in React useEffect hooks.

/**
 * onNewMessage — fires whenever a new message is broadcast to a room.
 * Payload: { id, conversation_id, sender_id, sender_username, content, is_read, created_at }
 */
export function onNewMessage(callback) {
  return _on('new_message', callback);
}

/**
 * onConnect — fires each time the socket successfully connects (or reconnects).
 * Useful for re-joining conversation rooms after a reconnect.
 */
export function onConnect(callback) {
  return _on('connect', callback);
}

/**
 * onDisconnect — fires when the socket loses its connection.
 * Payload: reason (string) — e.g. 'transport close', 'io server disconnect'
 */
export function onDisconnect(callback) {
  return _on('disconnect', callback);
}

/**
 * onChatError — fires when the server rejects an event (access denied, bad payload, etc.).
 * Payload: { message: string }
 * Use this in components to surface error toasts or fallback UI.
 */
export function onChatError(callback) {
  return _on('chat_error', callback);
}

/**
 * onUserTyping — fires when another user in the conversation starts typing.
 * Payload: { conversation_id, user_id, username }
 */
export function onUserTyping(callback) {
  return _on('user_typing', callback);
}

/**
 * onUserStopTyping — fires when another user stops typing.
 * Payload: { conversation_id, user_id }
 */
export function onUserStopTyping(callback) {
  return _on('user_stop_typing', callback);
}

/**
 * onMessagesRead — fires when another user marks your messages as read.
 * Payload: { conversation_id, read_by_user_id }
 * Use this to update "read" tick marks on sent messages.
 */
export function onMessagesRead(callback) {
  return _on('messages_read', callback);
}

/**
 * onUserOnline — fires when a conversation partner connects.
 * Payload: { user_id: number }
 */
export function onUserOnline(callback) {
  return _on('user_online', callback);
}

/**
 * onUserOffline — fires when a conversation partner disconnects (last tab closed).
 * Payload: { user_id: number }
 */
export function onUserOffline(callback) {
  return _on('user_offline', callback);
}

/**
 * onOnlineUsers — fires once on connect with the IDs of partners already online.
 * Payload: { user_ids: number[] }
 */
export function onOnlineUsers(callback) {
  return _on('online_users', callback);
}

/**
 * emitMarkSeen — tell the server to stamp seen_at on messages sent TO the current
 * user in a conversation. Call when the user opens a conversation.
 *
 * @param {number} conversationId
 */
export function emitMarkSeen(conversationId) {
  if (!_guardEmit('emitMarkSeen')) return;
  socket.emit('mark_seen', { conversation_id: conversationId });
}

/**
 * onNotification — fires when the server pushes a new persistent notification
 * to this user's personal room (user_<id>).
 * Payload: full notification row { id, user_id, title, message, category,
 *          entity_type, entity_id, is_read, created_at }
 * Returns a cleanup function for use in useEffect.
 */
export function onNotification(callback) {
  return _on('notification:new', callback);
}

/**
 * onMessagesSeen — fires when the other user has seen your messages.
 * Payload: { conversation_id: number, seen_at: string (ISO timestamp) }
 */
export function onMessagesSeen(callback) {
  return _on('messages_seen', callback);
}
