import { useState, useEffect, useRef } from 'react';
import {
  Search, Plus, LogOut, Copy, Check, ArrowLeft,
  MessageCircle, Loader2, Sparkles
} from 'lucide-react';
import type { ChatThread } from '../types';
import { UserIdLogin } from '../components/auth/UserIdLogin';
import { MessageList } from '../components/chat/MessageList';
import { InputBar } from '../components/chat/InputBar';
import { ImageModal } from '../components/shared/ImageModal';
import { ToastContainer, showToast } from '../components/shared/ToastContainer';
import { useMessages } from '../hooks/useMessages';
import { useStreamClient } from '../hooks/useStreamClient';
import { useUserThreads } from '../hooks/useUserThreads';
import { getOrCreateChannel } from '../lib/stream';
import { useAppContext } from '../context/AppContext';

function timeAgo(ts: number): string {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export function ClientPage() {
  const { user, loginWithId, logoutUser } = useAppContext();

  if (!user) {
    return <UserIdLogin onLogin={loginWithId} />;
  }

  return <ClientDashboard userId={user.userId} displayId={user.displayId} onLogout={logoutUser} />;
}

function ClientDashboard({
  userId,
  displayId,
  onLogout,
}: {
  userId: string;
  displayId: string;
  onLogout: () => void;
}) {
  const [activeThread, setActiveThread] = useState<ChatThread | null>(null);
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [channelReady, setChannelReady] = useState(false);
  const pendingSendRef = useRef<{ text: string; attachments: any[] } | null>(null);

  const { client, connecting, error } = useStreamClient(userId, displayId);
  const { threads, loading: threadsLoading, addLocalThread, markRead } = useUserThreads(client, userId);

  const {
    messages,
    loading: msgLoading,
    typingUsers,
    sendMessage,
    toggleReaction,
    sendTypingStart,
    sendTypingStop,
  } = useMessages(client, channelReady ? activeThread?.channelId ?? null : null);

  // Open most recent thread automatically on desktop if none selected
  useEffect(() => {
    if (!activeThread && threads.length > 0 && window.innerWidth >= 768) {
      setActiveThread(threads[0]);
    }
  }, [threads.length]);

  // Watch selected channel
  useEffect(() => {
    if (!client || !activeThread) {
      setChannelReady(false);
      return;
    }
    let cancelled = false;
    setChannelReady(false);
    getOrCreateChannel(client, activeThread.channelId, userId, activeThread.title)
      .then(() => {
        if (!cancelled) {
          setChannelReady(true);
          markRead(activeThread.channelId);
        }
      })
      .catch(e => {
        console.error('Channel watch error', e);
        if (!cancelled) showToast('Failed to open chat', 'error');
      });
    return () => { cancelled = true; };
  }, [client, activeThread?.channelId]);

  // Flush queued first message after new channel creation
  useEffect(() => {
    if (channelReady && pendingSendRef.current && activeThread) {
      const { text, attachments } = pendingSendRef.current;
      pendingSendRef.current = null;
      sendMessage(text, attachments);
    }
  }, [channelReady]);

  function startNewChat() {
    if (!client) return;
    const channelId = `${userId}_${Date.now()}`;
    const newThread: ChatThread = {
      channelId,
      cid: `messaging:${channelId}`,
      title: `Chat with Kunal`,
      lastMessage: '',
      lastMessageAt: Date.now(),
      unreadCount: 0,
    };
    addLocalThread(newThread);
    setActiveThread(newThread);
  }

  async function handleSend(text: string, attachments: any[] = []) {
    if (!client) return;
    const preview = text || (attachments.length ? '📷 Photo' : '');

    if (!activeThread) {
      const channelId = `${userId}_${Date.now()}`;
      const title = text ? (text.length > 28 ? text.slice(0, 28) + '…' : text) : 'Photo chat';
      const newThread: ChatThread = {
        channelId,
        cid: `messaging:${channelId}`,
        title,
        lastMessage: preview,
        lastMessageAt: Date.now(),
        unreadCount: 0,
      };
      addLocalThread(newThread);
      pendingSendRef.current = { text, attachments };
      setActiveThread(newThread);
      return;
    }

    await sendMessage(text, attachments);
    addLocalThread({
      ...activeThread,
      lastMessage: preview,
      lastMessageAt: Date.now(),
    });
  }

  function copyId() {
    navigator.clipboard.writeText(displayId).then(() => {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1500);
    });
  }

  const filteredThreads = threads.filter(t =>
    t.title.toLowerCase().includes(search.toLowerCase()) ||
    t.lastMessage.toLowerCase().includes(search.toLowerCase())
  );

  if (error) {
    return (
      <div className="h-screen bg-[#0a0a0f] flex items-center justify-center p-4">
        <div className="text-center bg-zinc-900 border border-white/10 rounded-2xl p-6 max-w-sm">
          <p className="text-red-400 text-sm mb-3">Connection error: {error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#0a0a0f] flex overflow-hidden">
      {/* Left Panel: Instagram-DM style Conversations List */}
      <aside className={`${
        activeThread ? 'hidden md:flex' : 'flex'
      } w-full md:w-80 lg:w-96 bg-[#0f0f17] border-r border-white/10 flex-col flex-shrink-0`}>
        {/* Top User ID Bar */}
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 flex-shrink-0">
                <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center text-xs font-bold text-white">
                  {displayId.slice(0, 1).toUpperCase()}
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-bold text-white truncate">{displayId}</p>
                  <button
                    onClick={copyId}
                    className="text-zinc-500 hover:text-zinc-200 transition-colors"
                    title="Copy your ID"
                  >
                    {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${connecting ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
                  {connecting ? 'Syncing…' : 'Synced across devices'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={startNewChat}
                disabled={!client}
                className="p-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white hover:opacity-90 transition-opacity disabled:opacity-40"
                title="New Chat"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={onLogout}
                className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                title="Switch ID"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search messages…"
              className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-white/5 rounded-xl text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-purple-500/40"
            />
          </div>
        </div>

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
          {threadsLoading && threads.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
              <p className="text-xs text-zinc-500">Loading your chats…</p>
            </div>
          ) : filteredThreads.length === 0 ? (
            <div className="text-center py-14 px-4">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3">
                <MessageCircle className="w-5 h-5 text-zinc-400" />
              </div>
              <p className="text-sm font-medium text-zinc-300">No chats yet</p>
              <p className="text-xs text-zinc-500 mt-1 mb-4">Start a conversation with Kunal</p>
              <button
                onClick={startNewChat}
                disabled={!client}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white text-xs font-semibold"
              >
                + New Message
              </button>
            </div>
          ) : (
            filteredThreads.map(thread => {
              const isActive = activeThread?.channelId === thread.channelId;
              return (
                <button
                  key={thread.channelId}
                  onClick={() => setActiveThread(thread)}
                  className={`w-full text-left px-3 py-3 rounded-2xl mb-1 flex items-center gap-3 transition-colors ${
                    isActive ? 'bg-white/10' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="w-11 h-11 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 flex-shrink-0">
                    <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center text-sm font-bold text-white">
                      K
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white truncate">{thread.title}</p>
                      <span className="text-[11px] text-zinc-500 flex-shrink-0">{timeAgo(thread.lastMessageAt)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className={`text-xs truncate ${thread.unreadCount > 0 ? 'text-white font-medium' : 'text-zinc-400'}`}>
                        {thread.lastMessage || 'New conversation'}
                      </p>
                      {thread.unreadCount > 0 && (
                        <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex-shrink-0" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Panel: Active DM Thread */}
      <main className={`${
        activeThread ? 'flex' : 'hidden md:flex'
      } flex-1 flex-col min-w-0 bg-[#0a0a0f]`}>
        {/* Thread Header */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-[#0a0a0f]/90 backdrop-blur-md flex-shrink-0">
          {activeThread && (
            <button
              onClick={() => setActiveThread(null)}
              className="md:hidden p-1.5 -ml-1 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
              aria-label="Back to chats"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div className="w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 flex-shrink-0">
            <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center text-xs font-bold text-white">
              K
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">Kunal</p>
            <p className="text-[11px] text-zinc-400 flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${connecting ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
              {typingUsers.length > 0 ? 'Typing…' : connecting ? 'Connecting…' : 'Active now'}
            </p>
          </div>
        </header>

        {/* Thread Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
              <div className="w-20 h-20 rounded-full p-[3px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 mb-4">
                <div className="w-full h-full rounded-full bg-[#0a0a0f] flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-pink-400" />
                </div>
              </div>
              <h2 className="text-lg font-semibold text-white">Your Messages</h2>
              <p className="text-xs text-zinc-400 mt-1 max-w-xs mb-5">
                Send private messages and photos directly to Kunal.
              </p>
              <button
                onClick={startNewChat}
                disabled={!client}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white text-xs font-semibold shadow-lg shadow-purple-950/40"
              >
                Send Message
              </button>
            </div>
          ) : msgLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
            </div>
          ) : messages.length === 0 && typingUsers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
              <div className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 mb-3">
                <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center text-xl font-bold text-white">K</div>
              </div>
              <p className="text-sm font-semibold text-white">Kunal</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                Say hello! Your messages are saved to your ID ({displayId}).
              </p>
            </div>
          ) : (
            <MessageList
              messages={messages}
              currentUserId={userId}
              onImageClick={setLightboxUrl}
              onReact={toggleReaction}
              typingUsers={typingUsers}
            />
          )}
        </div>

        {/* Input */}
        <InputBar
          onSend={handleSend}
          onTypingStart={channelReady ? sendTypingStart : undefined}
          onTypingStop={channelReady ? sendTypingStop : undefined}
          disabled={!client || connecting || (!!activeThread && !channelReady)}
          placeholder="Message Kunal…"
        />
      </main>

      <ImageModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      <ToastContainer />
    </div>
  );
}
