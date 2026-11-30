import { useState } from 'react';
import { Search, RefreshCw, LogOut, Download, Loader2, Inbox } from 'lucide-react';
import type { VisitorThread } from '../../types';

interface Props {
  threads: VisitorThread[];
  activeChannelId: string | null;
  loading: boolean;
  totalUnread: number;
  hasActiveThread: boolean;
  canInstall: boolean;
  onInstall: () => void;
  onSelect: (t: VisitorThread) => void;
  onLogout: () => void;
  onRefresh: () => void;
}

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

export function DeveloperSidebar({
  threads,
  activeChannelId,
  loading,
  totalUnread,
  hasActiveThread,
  canInstall,
  onInstall,
  onSelect,
  onLogout,
  onRefresh,
}: Props) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const filtered = threads.filter(t => {
    if (filter === 'unread' && t.unreadCount === 0) return false;
    return (
      t.visitorName.toLowerCase().includes(search.toLowerCase()) ||
      t.lastMessage.toLowerCase().includes(search.toLowerCase()) ||
      t.channelId.toLowerCase().includes(search.toLowerCase())
    );
  });

  return (
    <aside
      className={`${
        hasActiveThread ? 'hidden md:flex' : 'flex'
      } w-full md:w-80 lg:w-96 bg-[#0f0f17] border-r border-white/10 flex-col flex-shrink-0`}
    >
      {/* Header */}
      <div className="p-4 border-b border-white/10">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600">
              <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center text-xs font-bold text-white">
                K
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-white">Dev Inbox</p>
                {totalUnread > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[10px] font-bold">
                    {totalUnread}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500">kunal · Admin</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {canInstall && (
              <button
                onClick={onInstall}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white text-xs font-semibold shadow-md shadow-purple-950/40 hover:opacity-95"
                title="Install Dev App"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install</span>
              </button>
            )}
            <button
              onClick={onRefresh}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onLogout}
              className="p-2 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-white/10 transition-colors"
              title="Lock Dev Inbox"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-1.5 bg-zinc-900 p-1 rounded-xl border border-white/5 mb-3">
          <button
            onClick={() => setFilter('all')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              filter === 'all' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All ({threads.length})
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              filter === 'unread' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Unread ({threads.filter(t => t.unreadCount > 0).length})
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search visitors…"
            className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-white/5 rounded-xl text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-purple-500/40"
          />
        </div>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
        {loading && threads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
            <p className="text-xs text-zinc-500">Loading inbox…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14 px-4">
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3">
              <Inbox className="w-5 h-5 text-zinc-400" />
            </div>
            <p className="text-sm font-medium text-zinc-300">
              {filter === 'unread' ? 'All caught up!' : 'No visitor chats yet'}
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              {filter === 'unread' ? 'No unread messages' : 'Waiting for incoming messages…'}
            </p>
          </div>
        ) : (
          filtered.map(thread => {
            const isActive = activeChannelId === thread.channelId;
            return (
              <button
                key={thread.channelId}
                onClick={() => onSelect(thread)}
                className={`w-full text-left px-3 py-3 rounded-2xl mb-1 flex items-center gap-3 transition-colors ${
                  isActive ? 'bg-white/10' : 'hover:bg-white/5'
                }`}
              >
                <div className="relative flex-shrink-0">
                  <div className={`w-11 h-11 rounded-full p-[2px] ${
                    thread.unreadCount > 0
                      ? 'bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600'
                      : 'bg-zinc-700'
                  }`}>
                    <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center text-sm font-bold text-zinc-200">
                      {thread.visitorName.slice(0, 1).toUpperCase()}
                    </div>
                  </div>
                  {thread.online && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#0f0f17]" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-sm truncate ${thread.unreadCount > 0 ? 'font-bold text-white' : 'font-medium text-zinc-200'}`}>
                      {thread.visitorName}
                    </p>
                    <span className="text-[11px] text-zinc-500 flex-shrink-0">{timeAgo(thread.lastMessageAt)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className={`text-xs truncate ${thread.unreadCount > 0 ? 'text-white font-medium' : 'text-zinc-400'}`}>
                      {thread.lastMessage || 'No messages yet'}
                    </p>
                    {thread.unreadCount > 0 && (
                      <span className="flex-shrink-0 min-w-[20px] h-5 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[11px] rounded-full flex items-center justify-center px-1.5 font-bold">
                        {thread.unreadCount > 9 ? '9+' : thread.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
