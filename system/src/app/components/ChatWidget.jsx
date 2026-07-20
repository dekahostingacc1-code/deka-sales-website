/**
 * ChatWidget.jsx
 * Floating real-time chat panel for the system (admin) frontend.
 *
 * Mounted once inside Layout.jsx — always visible to authenticated users
 * on every page without touching any individual page component.
 *
 * ── Layout ────────────────────────────────────────────────────────────────────
 *   Fixed toggle button (bottom-right)
 *   └── Fixed panel (above button)
 *       ├── Header: title + close
 *       ├── Conversation list  (left, fixed 220px)
 *       └── Message pane       (right, flex-1)
 *           ├── Messages scroll area
 *           ├── Typing indicator
 *           └── Input + send button
 *
 * ── Data flow ────────────────────────────────────────────────────────────────
 *   Mount                → socket listeners registered once (empty dep array)
 *   Panel open           → fetchConversations() via REST
 *   Conversation click   → fetchMessages() via REST + joinConversation() via socket
 *   new_message event    → append to messages (active conv) or bump unread count
 *   Send button / Enter  → sendMessage() via socket (server echoes back via new_message)
 *   Typing               → emitTyping / emitStopTyping with 1.5s debounce
 *   Unmount              → all socket listeners cleaned up
 *
 * ── Stale closure prevention ──────────────────────────────────────────────────
 *   Socket callbacks registered with an empty dep array would capture the initial
 *   value of `activeConvId`. Instead, `activeConvIdRef` is kept in sync via a
 *   separate useEffect so callbacks always read the current value without
 *   needing to be re-registered every time the conversation changes.
 */

import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import { MessageSquare, X, Send, Plus, ArrowLeft } from 'lucide-react';
import { DateSeparator } from './DateSeparator';
import { isSameLocalDay, getDateSeparatorLabel } from '../services/dateUtils';
import {
  joinConversation,
  sendMessage,
  emitTyping,
  emitStopTyping,
  emitMarkRead,
  emitMarkSeen,
  onNewMessage,
  onUserTyping,
  onUserStopTyping,
  onUserOnline,
  onUserOffline,
  onOnlineUsers,
  onMessagesSeen,
  getSocket,
} from '../services/chatService';
import { fetchConversations, fetchMessages, startConversation, fetchChatUsers } from '../services/apiService';

// ── Helpers ───────────────────────────────────────────────────────────────────

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
}

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ── Sub-components ────────────────────────────────────────────────────────────

/**
 * ConversationItem — one row in the conversation list.
 * Shows avatar initials, username, last message preview, and unread badge.
 */
function ConversationItem({ conv, isActive, isOnline, onSelect }) {
  const initials = (conv.other_username || '??').slice(0, 2).toUpperCase();
  const unread   = Number(conv.unread_count || 0);

  return (
    <li>
      <button
        onClick={() => onSelect(conv)}
        className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors
          ${isActive
            ? 'bg-orange-50 border-r-2 border-r-orange-500'
            : 'hover:bg-slate-50 border-r-2 border-r-transparent'
          }`}
      >
        {/* Avatar with online indicator */}
        <div className="relative flex-shrink-0">
          <div className="w-8 h-8 rounded-full bg-orange-500/15 flex items-center justify-center">
            <span className="text-orange-600 font-semibold" style={{ fontSize: '11px' }}>{initials}</span>
          </div>
          {isOnline && (
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white" />
          )}
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <p className={`truncate font-medium ${isActive ? 'text-orange-600' : 'text-slate-700'}`}
               style={{ fontSize: '13px' }}>
              {conv.other_username}
            </p>
            {unread > 0 && (
              <span className="flex-shrink-0 w-4 h-4 bg-orange-500 rounded-full flex items-center justify-center text-white font-bold"
                    style={{ fontSize: '9px' }}>
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </div>
          {conv.last_message && (
            <p className="text-slate-400 truncate" style={{ fontSize: '11px' }}>
              {conv.last_message}
            </p>
          )}
        </div>
      </button>
    </li>
  );
}

/**
 * MessageBubble — a single chat message.
 * Mine (sent by current user) → right-aligned, orange.
 * Theirs                      → left-aligned, slate.
 */
function MessageBubble({ msg, isMine, isLastMine }) {
  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[75%] px-3 py-2 rounded-2xl
          ${isMine
            ? 'bg-orange-500 text-white rounded-br-sm'
            : 'bg-slate-100 text-slate-800 rounded-bl-sm'
          }`}
      >
        <p className="leading-snug break-words" style={{ fontSize: '13px' }}>{msg.content}</p>
        <p className={`mt-1 ${isMine ? 'text-orange-100' : 'text-slate-400'}`}
           style={{ fontSize: '10px' }}>
          {formatTime(msg.created_at)}
          {isLastMine && msg.seen_at && <span className="ml-1 opacity-75">· Seen</span>}
        </p>
      </div>
    </div>
  );
}

/**
 * TypingIndicator — animated dots shown when the other user is typing.
 */
function TypingIndicator({ username }) {
  return (
    <div className="flex items-center gap-2 text-slate-400" style={{ fontSize: '11px' }}>
      <div className="flex items-center gap-0.5">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
      <span>{username} is typing…</span>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function ChatWidget() {
  const [isOpen, setIsOpen]             = useState(false);
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages]         = useState([]);
  const [inputText, setInputText]       = useState('');
  const [typingUsername, setTypingUsername] = useState(null);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [loadingMsgs, setLoadingMsgs]   = useState(false);
  const [error, setError]               = useState('');

  // ── Online presence state ────────────────────────────────────────────────────
  const [onlineUserIds, setOnlineUserIds] = useState(new Set());

  // ── New-chat (user picker) state ─────────────────────────────────────────────
  const [showNewChat, setShowNewChat]   = useState(false);
  const [allUsers, setAllUsers]         = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [startingConv, setStartingConv] = useState(false);

  // Ref keeps the active conversation id current inside socket callbacks
  // without requiring the effect to be re-registered on every id change.
  const activeConvIdRef = useRef(null);
  const messagesEndRef  = useRef(null);
  const typingTimerRef  = useRef(null);

  const currentUser = getUser();

  // Keep ref in sync whenever state changes
  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  // ── Socket listeners (registered once on mount, cleaned up on unmount) ──────
  // Using functional state updaters (prev => ...) means these callbacks never
  // need to read state directly, so stale closures are not an issue for state.
  // Only activeConvId is read from the ref to avoid staleness.
  //
  // Timing note: React runs child effects before parent effects. On a page reload,
  // ChatWidget's effect fires before Layout's connectSocket() call, so socket is
  // still null. We detect this and defer by one event-loop tick (setTimeout 0) so
  // Layout's synchronous effect has time to create the socket before we register.
  // On a fresh login the socket already exists, so attach() runs immediately.
  useEffect(() => {
    let offMessage    = () => {};
    let offTyping     = () => {};
    let offStopTyping = () => {};
    let offOnline     = () => {};
    let offOffline    = () => {};
    let offOnlineList = () => {};
    let offSeen       = () => {};

    const attach = () => {
      offMessage = onNewMessage((msg) => {
        const convId = msg.conversation_id;

        if (convId === activeConvIdRef.current) {
          // Panel is open on this conversation — append the message
          setMessages((prev) => {
            // Deduplicate: if the message already exists (e.g. optimistic update),
            // don't add it again.
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          // Mark as read since the user is looking at this conversation
          emitMarkRead(convId);
          // If the message is from someone else, mark it as seen immediately.
          // emitMarkSeen is only called here for incoming messages — no loop risk
          // because the server emits messages_seen only to the other participant.
          if (msg.sender_id !== getUser().id) {
            emitMarkSeen(convId);
          }
        } else {
          // Message arrived for a different conversation — bump its unread count
          // and update the last-message preview so the list stays accurate.
          setConversations((prev) =>
            prev.map((c) =>
              c.conversation_id === convId
                ? {
                    ...c,
                    unread_count:    Number(c.unread_count || 0) + 1,
                    last_message:    msg.content,
                    last_message_at: msg.created_at,
                  }
                : c
            )
          );
        }
      });

      offTyping = onUserTyping(({ conversation_id, username }) => {
        if (conversation_id === activeConvIdRef.current) {
          setTypingUsername(username);
        }
      });

      offStopTyping = onUserStopTyping(({ conversation_id }) => {
        if (conversation_id === activeConvIdRef.current) {
          setTypingUsername(null);
        }
      });

      offOnline = onUserOnline(({ user_id }) => {
        setOnlineUserIds((prev) => new Set([...prev, user_id]));
      });

      offOffline = onUserOffline(({ user_id }) => {
        setOnlineUserIds((prev) => { const n = new Set(prev); n.delete(user_id); return n; });
      });

      offOnlineList = onOnlineUsers(({ user_ids }) => {
        setOnlineUserIds(new Set(user_ids));
      });

      offSeen = onMessagesSeen(({ conversation_id, seen_at }) => {
        if (conversation_id !== activeConvIdRef.current) return;
        // Stamp seen_at on every outgoing message that wasn't marked yet.
        // getUser() avoids a stale closure on currentUser.
        const myId = getUser().id;
        setMessages((prev) =>
          prev.map((m) => (m.sender_id === myId && !m.seen_at ? { ...m, seen_at } : m))
        );
      });
    };

    let timer;
    if (getSocket()) {
      // Socket already exists (fresh login) — register immediately.
      attach();
    } else {
      // Socket not yet created (page reload / new tab): Layout's connectSocket()
      // runs synchronously in its own useEffect which fires after this one.
      // Deferring by one tick ensures socket is non-null when attach() runs.
      timer = setTimeout(attach, 0);
    }

    // Cleanup all listeners when the component unmounts
    return () => {
      clearTimeout(timer);
      offMessage();
      offTyping();
      offStopTyping();
      offOnline();
      offOffline();
      offOnlineList();
      offSeen();
    };
  }, []); // intentionally empty — socket listeners live for the component lifetime

  // ── Scroll to bottom whenever messages change ────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUsername]);

  // ── Load conversations when the panel is first opened ───────────────────────
  useEffect(() => {
    if (!isOpen || conversations.length > 0) return;
    loadConversationList();
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Data fetching ────────────────────────────────────────────────────────────

  const loadConversationList = async () => {
    setLoadingConvs(true);
    setError('');
    try {
      const data = await fetchConversations();
      setConversations(data);
    } catch (err) {
      console.error('[Chat] Failed to load conversations:', err);
      setError('Could not load conversations.');
    } finally {
      setLoadingConvs(false);
    }
  };

  // ── New-chat handlers ─────────────────────────────────────────────────────────

  // Open the user picker. Fetches the user list once and caches it in state.
  const handleNewChat = async () => {
    setShowNewChat(true);
    if (allUsers.length > 0) return; // already fetched — reuse cached list
    setLoadingUsers(true);
    try {
      const data = await fetchChatUsers(); // GET /api/chat/users — excludes self
      setAllUsers(data);
    } catch (err) {
      console.error('[Chat] Failed to load users:', err);
      setError('Could not load user list.');
    } finally {
      setLoadingUsers(false);
    }
  };

  // Called when the user clicks a name in the picker.
  // Calls startConversation (idempotent — returns existing if already created),
  // prepends a new entry to the list if the conversation is brand-new,
  // then immediately opens it.
  const handleStartConversation = async (user) => {
    if (startingConv) return;
    setStartingConv(true);
    setShowNewChat(false);
    setError('');
    try {
      const data = await startConversation(user.id);
      const convId = data.conversation_id;

      // Try to find the conversation in the already-loaded list first
      let targetConv = conversations.find((c) => c.conversation_id === convId);

      if (!targetConv) {
        // Brand-new conversation (or existing but not yet in list).
        // Build a minimal conversation object matching the shape returned
        // by GET /api/chat/conversations so the existing rendering code works.
        targetConv = {
          conversation_id:          convId,
          other_user_id:            user.id,
          other_username:           user.username,
          other_email:              user.email,
          last_message:             null,
          last_message_at:          null,
          last_message_sender_id:   null,
          unread_count:             0,
          created_at:               new Date().toISOString(),
          updated_at:               new Date().toISOString(),
        };
        // Prepend so it appears at the top of the list immediately
        setConversations((prev) => [targetConv, ...prev]);
      }

      // Open the conversation — joins socket room + loads message history
      selectConversation(targetConv);
    } catch (err) {
      console.error('[Chat] Failed to start conversation:', err);
      setError('Could not start conversation.');
    } finally {
      setStartingConv(false);
    }
  };

  const selectConversation = useCallback(async (conv) => {
    const convId = conv.conversation_id;
    if (convId === activeConvIdRef.current) return; // already open

    setActiveConvId(convId);
    setMessages([]);
    setTypingUsername(null);
    setInputText('');
    setLoadingMsgs(true);
    setError('');

    // Tell the server this socket wants to receive events for this room
    joinConversation(convId);

    // Mark all messages sent TO the current user as seen
    emitMarkSeen(convId);

    // Clear the unread badge immediately (optimistic)
    if (Number(conv.unread_count || 0) > 0) {
      emitMarkRead(convId);
      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === convId ? { ...c, unread_count: 0 } : c
        )
      );
    }

    try {
      const data = await fetchMessages(convId);
      setMessages(data);
    } catch (err) {
      console.error('[Chat] Failed to load messages:', err);
      setError('Could not load messages.');
    } finally {
      setLoadingMsgs(false);
    }
  }, []); // no deps — reads convId from arg, activeConvId from ref

  // ── Sending ──────────────────────────────────────────────────────────────────

  const handleSend = useCallback(() => {
    const text = inputText.trim();
    if (!text || !activeConvIdRef.current) return;

    // Emit via socket — server persists and broadcasts new_message back to the room.
    // We receive our own message via the new_message handler above, which appends it.
    sendMessage(activeConvIdRef.current, text);
    setInputText('');

    // Cancel any pending typing stop timer and notify the server immediately
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    emitStopTyping(activeConvIdRef.current);
  }, [inputText]);

  // ── Input handling ───────────────────────────────────────────────────────────

  const handleInputChange = (e) => {
    setInputText(e.target.value);

    if (!activeConvIdRef.current) return;

    // Notify the other user that we are typing
    emitTyping(activeConvIdRef.current);

    // After 1.5s of inactivity, send stop_typing
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      emitStopTyping(activeConvIdRef.current);
    }, 1500);
  };

  const handleKeyDown = (e) => {
    // Enter sends; Shift+Enter inserts a newline
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ── Derived values ───────────────────────────────────────────────────────────

  const totalUnread  = conversations.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);
  const activeConv   = conversations.find((c) => c.conversation_id === activeConvId);

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <>
      {/* ── Floating toggle button ─────────────────────────────────────────── */}
      <button
        onClick={() => setIsOpen((v) => !v)}
        title={isOpen ? 'Close messages' : 'Open messages'}
        className={`fixed bottom-5 right-5 z-50 w-12 h-12 bg-orange-500 hover:bg-orange-600 rounded-full flex items-center justify-center shadow-lg transition-colors ${isOpen ? 'max-[730px]:hidden' : ''}`}
      >
        <MessageSquare className="w-5 h-5 text-white" />
        {/* Unread badge on the toggle button */}
        {totalUnread > 0 && !isOpen && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-red-500 rounded-full flex items-center justify-center text-white font-bold"
                style={{ fontSize: '9px' }}>
            {totalUnread > 9 ? '9+' : totalUnread}
          </span>
        )}
      </button>

      {/* ── Chat panel ─────────────────────────────────────────────────────── */}
      {isOpen && (
        <div className="fixed bottom-20 right-5 z-50 flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden
          w-[680px] h-[480px]
          max-[730px]:inset-0 max-[730px]:w-auto max-[730px]:h-auto max-[730px]:rounded-none max-[730px]:border-0">

          {/* ── Panel header ─────────────────────────────────────────────── */}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900 flex-shrink-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-orange-400" />
              <span className="text-white font-semibold" style={{ fontSize: '14px' }}>Messages</span>
              {totalUnread > 0 && (
                <span className="px-1.5 py-0.5 bg-orange-500 rounded-full text-white font-bold"
                      style={{ fontSize: '10px' }}>
                  {totalUnread}
                </span>
              )}
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-white transition-colors"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* ── Error banner ─────────────────────────────────────────────── */}
          {error && (
            <div className="px-4 py-2 bg-red-50 border-b border-red-100 flex-shrink-0">
              <p className="text-red-600" style={{ fontSize: '12px' }}>{error}</p>
            </div>
          )}

          {/* ── Body: conversation list + message pane ───────────────────── */}
          <div className="flex flex-1 overflow-hidden">

            {/* ── Left: conversation list ─────────────────────────────────── */}
            {/* Below 500px: full width, and hidden once a conversation is open
                (the thread pane takes over full width instead — Messenger-style
                list-then-thread navigation). Above 500px: unchanged fixed 220px,
                always visible alongside the thread pane. */}
            <div className={`flex flex-col border-r border-slate-100 flex-shrink-0 overflow-hidden w-[220px] max-[500px]:w-full max-[500px]:border-r-0 ${activeConvId ? 'max-[500px]:hidden' : ''}`}>

              {/* List header */}
              <div className="px-3 py-2 border-b border-slate-100 flex-shrink-0 flex items-center justify-between">
                <p className="text-slate-500 font-semibold uppercase"
                   style={{ fontSize: '10px', letterSpacing: '0.08em' }}>
                  Conversations
                </p>
                <button
                  onClick={handleNewChat}
                  title="New conversation"
                  className="w-5 h-5 flex items-center justify-center text-slate-400 hover:text-orange-500 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* User picker — shown when "+" is clicked */}
              {showNewChat && (
                <div className="border-b border-slate-100 flex-shrink-0">
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50">
                    <span className="text-slate-600" style={{ fontSize: '11px', fontWeight: 500 }}>Select a user</span>
                    <button onClick={() => setShowNewChat(false)} className="text-slate-400 hover:text-slate-600">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  {loadingUsers ? (
                    <div className="flex items-center justify-center py-4">
                      <div className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : allUsers.length === 0 ? (
                    <p className="px-3 py-3 text-slate-400" style={{ fontSize: '11px' }}>No users found.</p>
                  ) : (
                    <ul className="max-h-32 overflow-y-auto">
                      {allUsers.map((user) => (
                        <li key={user.id}>
                          <button
                            onClick={() => handleStartConversation(user)}
                            disabled={startingConv}
                            className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-slate-50 transition-colors disabled:opacity-50"
                          >
                            <div className="w-6 h-6 rounded-full bg-orange-500/15 flex items-center justify-center flex-shrink-0">
                              <span className="text-orange-600 font-semibold" style={{ fontSize: '9px' }}>
                                {(user.username || '??').slice(0, 2).toUpperCase()}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-slate-700 truncate" style={{ fontSize: '12px', fontWeight: 500 }}>{user.username}</p>
                              <p className="text-slate-400 truncate" style={{ fontSize: '10px' }}>{user.role}</p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* List body */}
              {loadingConvs ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : conversations.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-4 text-center">
                  <p className="text-slate-400" style={{ fontSize: '12px' }}>
                    No conversations yet.
                  </p>
                </div>
              ) : (
                <ul className="flex-1 overflow-y-auto">
                  {conversations.map((conv) => (
                    <ConversationItem
                      key={conv.conversation_id}
                      conv={conv}
                      isActive={conv.conversation_id === activeConvId}
                      isOnline={onlineUserIds.has(conv.other_user_id)}
                      onSelect={selectConversation}
                    />
                  ))}
                </ul>
              )}
            </div>

            {/* ── Right: message pane ─────────────────────────────────────── */}
            {activeConvId ? (
              <div className="flex-1 flex flex-col overflow-hidden">

                {/* Conversation header bar */}
                <div className="px-4 py-2.5 border-b border-slate-100 flex-shrink-0 flex items-center gap-2">
                  {/* Back to conversation list — only shown below 500px, where
                      the list and thread are never visible at the same time. */}
                  <button
                    onClick={() => setActiveConvId(null)}
                    title="Back to conversations"
                    className="hidden max-[500px]:flex w-7 h-7 items-center justify-center rounded-lg hover:bg-slate-100 transition-colors text-slate-500 flex-shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="relative flex-shrink-0">
                    <div className="w-7 h-7 rounded-full bg-orange-500/15 flex items-center justify-center">
                      <span className="text-orange-600 font-semibold" style={{ fontSize: '10px' }}>
                        {(activeConv?.other_username || '??').slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                    {onlineUserIds.has(activeConv?.other_user_id) && (
                      <span className="absolute bottom-0 right-0 w-2 h-2 bg-green-500 rounded-full border-2 border-white" />
                    )}
                  </div>
                  <div>
                    <p className="text-slate-800 font-semibold leading-tight" style={{ fontSize: '13px' }}>
                      {activeConv?.other_username || '—'}
                    </p>
                    <p className={`leading-tight ${onlineUserIds.has(activeConv?.other_user_id) ? 'text-green-500' : 'text-slate-400'}`}
                       style={{ fontSize: '10px' }}>
                      {onlineUserIds.has(activeConv?.other_user_id) ? 'Online' : 'Offline'}
                    </p>
                  </div>
                </div>

                {/* Messages scroll area */}
                <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2">
                  {loadingMsgs ? (
                    <div className="flex-1 flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center">
                      <p className="text-slate-400" style={{ fontSize: '12px' }}>
                        No messages yet. Say hello!
                      </p>
                    </div>
                  ) : (
                    (() => {
                      const lastMineIdx = messages.reduce(
                        (acc, m, i) => (m.sender_id === currentUser.id ? i : acc), -1
                      );
                      return messages.map((msg, i) => {
                        const showSeparator = i === 0 || !isSameLocalDay(msg.created_at, messages[i - 1].created_at);
                        return (
                          <Fragment key={msg.id}>
                            {showSeparator && <DateSeparator label={getDateSeparatorLabel(msg.created_at)} />}
                            <MessageBubble
                              msg={msg}
                              isMine={msg.sender_id === currentUser.id}
                              isLastMine={i === lastMineIdx}
                            />
                          </Fragment>
                        );
                      });
                    })()
                  )}

                  {/* Typing indicator */}
                  {typingUsername && <TypingIndicator username={typingUsername} />}

                  {/* Scroll anchor — scrollIntoView targets this */}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input row */}
                <div className="flex items-end gap-2 px-3 py-3 border-t border-slate-100 flex-shrink-0">
                  <textarea
                    rows={1}
                    value={inputText}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message… (Enter to send)"
                    className="flex-1 resize-none rounded-lg border border-slate-200 px-3 py-2 text-slate-800 placeholder-slate-400 outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    style={{ fontSize: '13px', lineHeight: '1.5', maxHeight: '80px' }}
                  />
                  <button
                    onClick={handleSend}
                    disabled={!inputText.trim()}
                    title="Send (Enter)"
                    className="w-9 h-9 flex-shrink-0 flex items-center justify-center bg-orange-500 hover:bg-orange-600 disabled:bg-orange-200 rounded-lg transition-colors"
                  >
                    <Send className="w-4 h-4 text-white" />
                  </button>
                </div>
              </div>
            ) : (
              /* Empty state — no conversation selected. Hidden below 500px so
                 only the full-width conversation list shows until one is picked. */
              <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-6 max-[500px]:hidden">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6 text-slate-300" />
                </div>
                <div>
                  <p className="text-slate-500 font-medium" style={{ fontSize: '13px' }}>
                    Select a conversation
                  </p>
                  <p className="text-slate-400" style={{ fontSize: '12px' }}>
                    to start messaging
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
