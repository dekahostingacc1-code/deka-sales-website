/**
 * Channels.jsx
 * Full-page channel + discussion UI.
 *
 * Three-panel layout (responsive collapse on small screens):
 *   ① Channel list    — 5 fixed channels (branch × 4 + all-chat × 1)
 *   ② Discussion list — approved threads for the selected channel
 *                       + "New Discussion" button that opens an inline form
 *   ③ Thread view     — messages inside a selected discussion + reply composer
 *
 * Approval rules (mirrored from backend):
 *   - Branch channel discussion     → visible immediately (auto-approved)
 *   - All-chat by admin             → visible immediately (auto-approved)
 *   - All-chat by non-admin         → pending badge; cannot receive messages until approved
 */

import { useState, useEffect, useRef, Fragment } from 'react';
import {
  Hash, Globe, MessageSquare, Plus, Send, Clock,
  ChevronLeft, ArrowLeft, Loader2, CheckCheck, Users, Trash2,
} from 'lucide-react';
import {
  fetchChannels,
  fetchDiscussions,
  createDiscussion,
  fetchDiscussionMessages,
  fetchDiscussionReaders,
  deleteDiscussion,
} from '../services/apiService';
import {
  joinDiscussion,
  leaveDiscussion,
  emitDiscTypingStart,
  emitDiscTypingStop,
  emitDiscMarkRead,
  sendDiscMessage,
  onDiscPresence,
  onDiscTyping,
  onDiscReadUpdate,
  onDiscNewMessage,
} from '../services/channelService';
import { formatDate, isSameLocalDay, getDateSeparatorLabel } from '../services/dateUtils';
import { DateSeparator } from '../components/DateSeparator';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getUser() {
  try { return JSON.parse(localStorage.getItem('user') || '{}'); } catch { return {}; }
}

function ChannelIcon({ type, active = false, primary = false }) {
  const cls = primary
    ? 'w-4 h-4 text-orange-500'
    : active
      ? 'w-4 h-4 text-orange-500'
      : 'w-4 h-4 text-slate-400';
  return type === 'all'
    ? <Globe className={cls} />
    : <Hash className={cls} />;
}

function StatusPill({ status }) {
  if (status === 'approved') return null;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium"
      style={{ fontSize: '11px' }}>
      <Clock className="w-3 h-3" /> Pending
    </span>
  );
}

// ─── Panel ①  Channel list ────────────────────────────────────────────────────

function ChannelList({ channels, loading, selected, onSelect }) {
  const allChat  = channels.filter(c => c.channel_type === 'all');
  const branches = channels.filter(c => c.channel_type === 'branch');

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-5 h-5 text-orange-400 animate-spin" />
      </div>
    );
  }

  function Item({ ch, primary = false }) {
    const active = selected?.id === ch.id;
    return (
      <button
        onClick={() => onSelect(ch)}
        className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left transition-all overflow-hidden
          ${active
            ? 'bg-slate-200/80 text-slate-900'
            : 'text-slate-500 hover:bg-slate-200/50 hover:text-slate-800'
          }`}
      >
        {/* Left accent bar — only when active */}
        {active && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-orange-500 rounded-full" />
        )}
        <ChannelIcon type={ch.channel_type} active={active} primary={primary && !active} />
        <span className="flex-1 truncate"
          style={{ fontSize: '13px', fontWeight: active || primary ? 600 : 500 }}>
          {ch.name}
        </span>
        {ch.discussion_count > 0 && (
          <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium
            ${active ? 'bg-white/60 text-slate-600' : 'bg-slate-200 text-slate-500'}`}>
            {ch.discussion_count}
          </span>
        )}
      </button>
    );
  }

  return (
    <nav className="py-3 px-3 space-y-5">
      {/* All Chat — primary item, no section label above it */}
      {allChat.length > 0 && (
        <ul className="space-y-0.5">
          {allChat.map(ch => <li key={ch.id}><Item ch={ch} primary /></li>)}
        </ul>
      )}

      {/* Divider between all-chat and branch channels */}
      {allChat.length > 0 && branches.length > 0 && (
        <div className="border-t border-slate-200" />
      )}

      {/* Branch Channels */}
      {branches.length > 0 && (
        <div>
          <p className="px-3 mb-2 text-slate-400 uppercase"
            style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.08em' }}>
            Branch Channels
          </p>
          <ul className="space-y-0.5">
            {branches.map(ch => <li key={ch.id}><Item ch={ch} /></li>)}
          </ul>
        </div>
      )}
    </nav>
  );
}

// ─── Panel ②  Discussion list ─────────────────────────────────────────────────

function DiscussionList({ channel, discussions, loading, onSelect, selected, onCreated, isAdmin, onDeleteRequest }) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle]       = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError]       = useState('');

  async function handleCreate(e) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return setError('Title is required.');
    setCreating(true);
    setError('');
    try {
      const disc = await createDiscussion(channel.id, t);
      setTitle('');
      setShowForm(false);
      onCreated(disc);
    } catch (err) {
      setError(err.message || 'Failed to create discussion.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col h-full">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <ChannelIcon type={channel.channel_type} active />
          <h2 className="text-slate-800 font-semibold truncate" style={{ fontSize: '14px' }}>
            {channel.name}
          </h2>
        </div>
        <button
          onClick={() => { setShowForm(v => !v); setError(''); setTitle(''); }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors flex-shrink-0"
          style={{ fontSize: '12px', fontWeight: 500 }}
        >
          <Plus className="w-3.5 h-3.5" /> New
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <form onSubmit={handleCreate}
          className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex-shrink-0">
          <p className="text-slate-500 mb-2 font-medium" style={{ fontSize: '12px' }}>
            New discussion
          </p>
          <input
            type="text"
            placeholder="Discussion title…"
            value={title}
            onChange={e => setTitle(e.target.value)}
            autoFocus
            className="w-full px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 text-slate-800 bg-white mb-2 transition"
            style={{ fontSize: '13px' }}
          />
          {channel.channel_type === 'all' && !isAdmin && (
            <p className="text-amber-600 mb-2" style={{ fontSize: '11px' }}>
              All-chat discussions require admin approval before becoming visible.
            </p>
          )}
          {error && <p className="text-red-500 mb-2" style={{ fontSize: '12px' }}>{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={creating}
              className="px-3 py-1.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-50 transition-colors"
              style={{ fontSize: '12px', fontWeight: 500 }}>
              {creating ? 'Creating…' : 'Create'}
            </button>
            <button type="button" onClick={() => { setShowForm(false); setError(''); setTitle(''); }}
              className="px-3 py-1.5 border border-slate-200 text-slate-500 rounded-lg hover:bg-slate-100 transition-colors"
              style={{ fontSize: '12px' }}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-5 h-5 text-orange-400 animate-spin" />
          </div>
        ) : discussions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <MessageSquare className="w-9 h-9 text-slate-200 mb-3" />
            <p className="text-slate-400 font-medium" style={{ fontSize: '13px' }}>No discussions yet</p>
            <p className="text-slate-300 mt-1" style={{ fontSize: '12px' }}>Be the first to start one.</p>
          </div>
        ) : (
          <ul className="px-3 py-2 space-y-1.5">
            {discussions.map(d => {
              const active = selected?.id === d.id;
              return (
                <li key={d.id} className="relative group">
                  <button
                    onClick={() => d.status === 'approved' && onSelect(d)}
                    disabled={d.status !== 'approved'}
                    className={`relative w-full text-left px-4 py-3 rounded-lg border transition-all overflow-hidden
                      ${active
                        ? 'bg-slate-50 border-slate-300 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'}
                      ${d.status !== 'approved' ? 'opacity-60 cursor-default' : ''}`}
                  >
                    {/* Left accent bar on active */}
                    {active && (
                      <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-orange-400 rounded-l-lg" />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <p className={`font-medium truncate flex-1 ${active ? 'text-slate-900' : 'text-slate-700'}`}
                        style={{ fontSize: '13px' }}>
                        {d.title}
                      </p>
                      {d.status !== 'approved' && <StatusPill status={d.status} />}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="text-slate-400" style={{ fontSize: '11px' }}>
                        {d.created_by_username}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-400" style={{ fontSize: '11px' }}>
                        {formatDate(d.updated_at)}
                      </span>
                      {d.message_count > 0 && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="flex items-center gap-0.5 text-slate-400" style={{ fontSize: '11px' }}>
                            <MessageSquare className="w-3 h-3" /> {d.message_count}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                  {/* Admin delete button — only visible on hover */}
                  {isAdmin && (
                    <button
                      onClick={(e) => { e.stopPropagation(); onDeleteRequest(d); }}
                      className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
                      title="Delete discussion"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

// ─── Panel ③  Thread view ─────────────────────────────────────────────────────

function ThreadView({ channel, discussion, onBack }) {
  const [messages, setMessages]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [content, setContent]       = useState('');
  const [sending, setSending]       = useState(false);
  const [error, setError]           = useState('');

  // Presence / typing / read-state
  const [onlineUsers, setOnlineUsers]   = useState([]);   // [{id, username}]
  const [typingUsers, setTypingUsers]   = useState({});   // { userId: username }
  const [readersMap, setReadersMap]     = useState({});   // { userId: {username, last_read_message_id} }
  const [memberCount, setMemberCount]   = useState(0);

  const bottomRef       = useRef(null);
  const ownTypingTimer  = useRef(null);
  const typingTimeouts  = useRef({});
  const currentUser     = getUser();

  // ── Load messages + initial readers ───────────────────────────────────────
  useEffect(() => {
    setLoading(true);
    setOnlineUsers([]);
    setTypingUsers({});
    setReadersMap({});
    setMemberCount(0);

    fetchDiscussionMessages(channel.id, discussion.id)
      .then(setMessages)
      .catch(() => {})
      .finally(() => setLoading(false));

    fetchDiscussionReaders(channel.id, discussion.id)
      .then(({ readers = [], member_count = 0 }) => {
        setMemberCount(member_count);
        setReadersMap(
          Object.fromEntries(
            readers.map(r => [r.user_id, { username: r.username, last_read_message_id: r.last_read_message_id }])
          )
        );
      })
      .catch(() => {});
  }, [channel.id, discussion.id]);

  // ── Socket subscriptions ───────────────────────────────────────────────────
  useEffect(() => {
    joinDiscussion(discussion.id);

    const offPresence = onDiscPresence(({ discussion_id, users }) => {
      if (Number(discussion_id) === discussion.id) setOnlineUsers(users);
    });

    const offTyping = onDiscTyping(({ discussion_id, user_id, username, typing }) => {
      if (Number(discussion_id) !== discussion.id) return;
      if (typing) {
        setTypingUsers(prev => ({ ...prev, [user_id]: username }));
        // Auto-clear after 4s in case stop event is missed
        clearTimeout(typingTimeouts.current[user_id]);
        typingTimeouts.current[user_id] = setTimeout(() => {
          setTypingUsers(prev => { const n = { ...prev }; delete n[user_id]; return n; });
        }, 4000);
      } else {
        clearTimeout(typingTimeouts.current[user_id]);
        setTypingUsers(prev => { const n = { ...prev }; delete n[user_id]; return n; });
      }
    });

    const offReadUpdate = onDiscReadUpdate(({ discussion_id, reader_id, reader_username, last_read_message_id }) => {
      if (Number(discussion_id) !== discussion.id) return;
      setReadersMap(prev => ({
        ...prev,
        [reader_id]: { username: reader_username, last_read_message_id },
      }));
    });

    // Real-time incoming messages — fired for all room members including the sender
    const offNewMessage = onDiscNewMessage(({ discussion_id, ...msg }) => {
      if (Number(discussion_id) !== discussion.id) return;
      setMessages(prev => {
        // Deduplicate: ignore if this message id is already present
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, { discussion_id: Number(discussion_id), ...msg }];
      });
    });

    return () => {
      leaveDiscussion(discussion.id);
      emitDiscTypingStop(discussion.id);
      clearTimeout(ownTypingTimer.current);
      Object.values(typingTimeouts.current).forEach(clearTimeout);
      offPresence();
      offTyping();
      offReadUpdate();
      offNewMessage();
    };
  }, [discussion.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Mark read whenever the visible message set changes ────────────────────
  useEffect(() => {
    if (messages.length === 0) return;
    const lastId = messages[messages.length - 1].id;
    emitDiscMarkRead(discussion.id, lastId);
    // Reflect own read locally so the seen-by count is immediate
    setReadersMap(prev => ({
      ...prev,
      [currentUser.id]: {
        username: currentUser.username || '',
        last_read_message_id: Math.max(lastId, prev[currentUser.id]?.last_read_message_id ?? 0),
      },
    }));
  }, [messages]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auto-scroll to newest message ─────────────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Typing detection ───────────────────────────────────────────────────────
  function handleContentChange(e) {
    setContent(e.target.value);
    if (e.target.value.trim()) {
      emitDiscTypingStart(discussion.id);
      clearTimeout(ownTypingTimer.current);
      ownTypingTimer.current = setTimeout(() => emitDiscTypingStop(discussion.id), 2000);
    } else {
      clearTimeout(ownTypingTimer.current);
      emitDiscTypingStop(discussion.id);
    }
  }

  // ── Send message ───────────────────────────────────────────────────────────
  // Uses socket so the message is broadcast to all room members in real time.
  // The server emits disc:new_message back to everyone (including the sender),
  // so the onDiscNewMessage handler above is responsible for appending it to state.
  function handleSend(e) {
    e.preventDefault();
    const text = content.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    clearTimeout(ownTypingTimer.current);
    emitDiscTypingStop(discussion.id);
    sendDiscMessage(discussion.id, text, (errMsg) => {
      setError(errMsg || 'Failed to send message.');
    });
    setContent('');
    setSending(false);
  }

  // ── Derived values ─────────────────────────────────────────────────────────
  const typingEntries  = Object.entries(typingUsers);
  const typingLabel    = typingEntries.map(([, name]) => name).join(', ');
  const onlineOthers   = onlineUsers.filter(u => u.id !== currentUser.id);
  const lastMessage    = messages[messages.length - 1] ?? null;

  // Names of OTHER users whose last_read_message_id covers the latest message
  const seenByNames = lastMessage
    ? Object.entries(readersMap)
        .filter(([uid, r]) =>
          Number(uid) !== currentUser.id &&
          r.last_read_message_id != null &&
          r.last_read_message_id >= lastMessage.id
        )
        .map(([, r]) => r.username)
    : [];

  // "Alice", "Alice, Bob", "Alice, Bob and 2 others"
  function formatSeenBy(names) {
    if (names.length <= 3) return names.join(', ');
    return `${names.slice(0, 2).join(', ')} and ${names.length - 2} others`;
  }

  return (
    <div className="flex flex-col h-full bg-slate-50">

      {/* ── Header ── */}
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 bg-white flex-shrink-0">
        <button onClick={onBack}
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors text-slate-500">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="text-slate-800 font-semibold truncate" style={{ fontSize: '14px' }}>
            {discussion.title}
          </h3>
          <p className="text-slate-400" style={{ fontSize: '11px' }}>
            {channel.name} · started by {discussion.created_by_username}
          </p>
        </div>
        {/* Online presence pill */}
        {onlineOthers.length > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 border border-green-200 rounded-full flex-shrink-0">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
            <span className="text-green-700 font-medium" style={{ fontSize: '11px' }}>
              {onlineOthers.length} online
            </span>
          </div>
        )}
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-5 h-5 text-orange-400 animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <MessageSquare className="w-8 h-8 text-slate-200 mb-2" />
            <p className="text-slate-400" style={{ fontSize: '13px' }}>No messages yet. Start the conversation.</p>
          </div>
        ) : (
          messages.map((m, i) => {
            const isOwn = m.sender_id === currentUser.id;
            const showSeparator = i === 0 || !isSameLocalDay(m.created_at, messages[i - 1].created_at);
            return (
              <Fragment key={m.id}>
                {showSeparator && <DateSeparator label={getDateSeparatorLabel(m.created_at)} />}
                <div className={`flex gap-2.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-white font-semibold
                    ${isOwn ? 'bg-orange-500' : 'bg-slate-400'}`}
                    style={{ fontSize: '11px' }}>
                    {m.sender_username?.slice(0, 2).toUpperCase()}
                  </div>
                  <div className={`max-w-[70%] flex flex-col gap-0.5 ${isOwn ? 'items-end' : 'items-start'}`}>
                    {!isOwn && (
                      <span className="text-slate-500 px-1" style={{ fontSize: '11px' }}>
                        {m.sender_username}
                      </span>
                    )}
                    <div className={`px-3 py-2 rounded-xl leading-relaxed break-words
                      ${isOwn
                        ? 'bg-orange-500 text-white rounded-tr-sm'
                        : 'bg-white text-slate-800 rounded-tl-sm border border-slate-200'}`}
                      style={{ fontSize: '13px' }}>
                      {m.content}
                    </div>
                    <span className="text-slate-400 px-1" style={{ fontSize: '10px' }}>
                      {new Date(m.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              </Fragment>
            );
          })
        )}

        {/* ── Typing indicator ── */}
        {typingEntries.length > 0 && (
          <div className="flex gap-2.5 items-end">
            <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
              <Users className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="flex flex-col gap-0.5 items-start">
              <span className="text-slate-400 px-1" style={{ fontSize: '11px' }}>{typingLabel}</span>
              <div className="px-3 py-2 bg-white border border-slate-200 rounded-xl rounded-tl-sm flex items-center gap-1">
                {[0, 150, 300].map(delay => (
                  <span key={delay}
                    className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── Seen-by strip ── */}
      {seenByNames.length > 0 && (
        <div className="px-4 py-1.5 flex items-center justify-end gap-1.5 bg-white border-t border-slate-100">
          <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-400" style={{ fontSize: '11px' }}>
            Seen by {formatSeenBy(seenByNames)}
          </span>
        </div>
      )}

      {/* ── Composer ── */}
      <form onSubmit={handleSend}
        className="px-4 py-3 border-t border-slate-200 bg-white flex flex-col gap-1.5 flex-shrink-0">
        {error && <p className="text-red-500 text-xs">{error}</p>}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={`Reply in "${discussion.title}"…`}
            value={content}
            onChange={handleContentChange}
            disabled={sending}
            className="flex-1 px-3 py-2 border border-slate-200 rounded-lg outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 text-slate-800 bg-slate-50 disabled:opacity-50 transition"
            style={{ fontSize: '13px' }}
          />
          <button type="submit" disabled={sending || !content.trim()}
            className="w-9 h-9 flex items-center justify-center bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-40 transition-colors flex-shrink-0">
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Empty state for right panel ──────────────────────────────────────────────

function SelectDiscussionPrompt() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center px-8 bg-slate-50">
      <MessageSquare className="w-11 h-11 text-slate-200 mb-4" />
      <p className="text-slate-500 font-medium" style={{ fontSize: '15px' }}>Select a discussion</p>
      <p className="text-slate-300 mt-1" style={{ fontSize: '13px' }}>
        Choose a thread from the list to read and reply.
      </p>
    </div>
  );
}

// ─── Root component ───────────────────────────────────────────────────────────

export function Channels() {
  const [channels, setChannels]         = useState([]);
  const [chanLoading, setChanLoading]   = useState(true);
  const [selectedChan, setSelectedChan] = useState(null);

  const [discussions, setDiscussions]   = useState([]);
  const [discLoading, setDiscLoading]   = useState(false);
  const [selectedDisc, setSelectedDisc] = useState(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState(null);  // discussion object to delete
  const [deleting, setDeleting]         = useState(false);
  const [deleteError, setDeleteError]   = useState('');

  // Mobile: 'channels' | 'discussions' | 'thread'
  const [mobilePanel, setMobilePanel] = useState('channels');

  const currentUser = getUser();
  const isAdmin     = currentUser.role === 'admin';

  // Load channel list once on mount
  useEffect(() => {
    fetchChannels()
      .then(data => {
        setChannels(data);
        const allChat = data.find(c => c.channel_type === 'all');
        if (allChat) handleSelectChannel(allChat);
      })
      .catch(() => {})
      .finally(() => setChanLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleSelectChannel(ch) {
    setSelectedChan(ch);
    setSelectedDisc(null);
    setDiscLoading(true);
    setMobilePanel('discussions');
    fetchDiscussions(ch.id)
      .then(setDiscussions)
      .catch(() => setDiscussions([]))
      .finally(() => setDiscLoading(false));
  }

  function handleSelectDisc(disc) {
    setSelectedDisc(disc);
    setMobilePanel('thread');
  }

  function handleDeleteRequest(disc) {
    setDeleteTarget(disc);
    setDeleteError('');
  }

  function handleDeleteCancel() {
    setDeleteTarget(null);
    setDeleteError('');
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget || !selectedChan) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteDiscussion(selectedChan.id, deleteTarget.id);
      setDiscussions(prev => prev.filter(d => d.id !== deleteTarget.id));
      if (deleteTarget.status === 'approved') {
        setChannels(prev => prev.map(c =>
          c.id === selectedChan.id
            ? { ...c, discussion_count: Math.max(0, Number(c.discussion_count) - 1) }
            : c
        ));
      }
      if (selectedDisc?.id === deleteTarget.id) setSelectedDisc(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete discussion.');
    } finally {
      setDeleting(false);
    }
  }

  function handleDiscussionCreated(disc) {
    setDiscussions(prev => [disc, ...prev]);
    if (disc.status === 'approved') {
      setChannels(prev => prev.map(c =>
        c.id === selectedChan.id
          ? { ...c, discussion_count: Number(c.discussion_count) + 1 }
          : c
      ));
    }
  }

  return (
    <>
    {/* ── Delete confirmation modal ── */}
    {deleteTarget && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
        <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm mx-4">
          <h3 className="text-slate-800 font-semibold mb-2" style={{ fontSize: '15px' }}>Delete Discussion</h3>
          <p className="text-slate-500 mb-4" style={{ fontSize: '13px' }}>
            Are you sure you want to delete{' '}
            <strong className="text-slate-700">"{deleteTarget.title}"</strong>?
            {' '}All messages will be permanently removed.
          </p>
          {deleteError && <p className="text-red-500 mb-3" style={{ fontSize: '12px' }}>{deleteError}</p>}
          <div className="flex gap-2 justify-end">
            <button onClick={handleDeleteCancel} disabled={deleting}
              className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
              style={{ fontSize: '13px' }}>
              Cancel
            </button>
            <button onClick={handleDeleteConfirm} disabled={deleting}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
              style={{ fontSize: '13px' }}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </div>
    )}
    <div className="flex h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
      style={{ minHeight: 0 }}>

      {/* ── Panel ①  Channel list ── */}
      <aside className={`w-60 bg-slate-50 border-r border-slate-200 flex-shrink-0 flex flex-col
        ${mobilePanel !== 'channels' ? 'hidden lg:flex' : 'flex'}`}>

        {/* Panel header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-100/60">
          <p className="text-slate-800 font-semibold" style={{ fontSize: '14px' }}>Channels</p>
          <p className="text-slate-400 mt-0.5" style={{ fontSize: '11px' }}>
            Branch &amp; company-wide discussions
          </p>
        </div>

        <div className="flex-1 overflow-y-auto">
          <ChannelList
            channels={channels}
            loading={chanLoading}
            selected={selectedChan}
            onSelect={handleSelectChannel}
          />
        </div>
      </aside>

      {/* ── Panel ②  Discussion list ── */}
      <div className={`w-72 flex-shrink-0 border-r border-slate-200 flex flex-col
        ${mobilePanel !== 'discussions' ? 'hidden lg:flex' : 'flex'}`}>

        {/* Mobile back */}
        <button onClick={() => setMobilePanel('channels')}
          className="lg:hidden flex items-center gap-1.5 px-4 py-2.5 text-slate-500 hover:text-slate-700 border-b border-slate-100 transition-colors"
          style={{ fontSize: '12px' }}>
          <ChevronLeft className="w-4 h-4" /> All channels
        </button>

        {selectedChan ? (
          <DiscussionList
            channel={selectedChan}
            discussions={discussions}
            loading={discLoading}
            selected={selectedDisc}
            onSelect={handleSelectDisc}
            onCreated={handleDiscussionCreated}
            isAdmin={isAdmin}
            onDeleteRequest={handleDeleteRequest}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-slate-400" style={{ fontSize: '13px' }}>
            Select a channel
          </div>
        )}
      </div>

      {/* ── Panel ③  Thread view ── */}
      <div className={`flex-1 flex flex-col min-w-0
        ${mobilePanel !== 'thread' ? 'hidden lg:flex' : 'flex'}`}>

        {/* Mobile back */}
        <button onClick={() => setMobilePanel('discussions')}
          className="lg:hidden flex items-center gap-1.5 px-4 py-2.5 text-slate-500 hover:text-slate-700 border-b border-slate-100 transition-colors"
          style={{ fontSize: '12px' }}>
          <ChevronLeft className="w-4 h-4" /> Discussions
        </button>

        {selectedDisc ? (
          <ThreadView
            channel={selectedChan}
            discussion={selectedDisc}
            onBack={() => setMobilePanel('discussions')}
          />
        ) : (
          <SelectDiscussionPrompt />
        )}
      </div>
    </div>
    </>
  );
}
