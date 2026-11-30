import { useState } from 'react';
import type { VisitorThread } from '../../types';

interface Props {
  threads: VisitorThread[];
  activeChannelId: string | null;
  loading: boolean;
  totalUnread: number;
  onSelect: (t: VisitorThread) => void;
  onLogout: () => void;
  onRefresh: () => void;
  isOpen: boolean;
  onClose: () => void;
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
  threads, activeChannelId, loading, totalUnread,
  onSelect, onLogout, onRefresh, isOpen, onClose
}: Props) {
  const [search, setSearch] = useState('');

  const filtered = threads.filter(t =>
    t.visitorName.toLowerCase().includes(search.toLowerCase()) ||
    t.lastMessage.toLowerCase().includes(search.toLowerCase()) ||
    t.channelId.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 md:hidden"
          onClick={onClose}
        />
      )}

      <aside className={`fixed md:relative inset-y-0 left-0 z-30 w-80 bg-zinc-900 border-r border-zinc-800 flex flex-col flex-shrink-0 transition-transform duration-300 ${
        isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}>
        {/* Header */}
        <div className="p-4 border-b border-zinc-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white font-bold text-sm">K</div>
              <div>
                <p className="text-sm font-semibold text-white">Developer Inbox</p>
                <span className="text-[11px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">Admin</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onRefresh}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
                title="Refresh"
              >
                <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
                </svg>
              </button>
              <button
                onClick={onLogout}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-800 transition-colors"
                title="Logout"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                </svg>
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="flex gap-3 mb-3">
            <div className="flex-1 bg-zinc-800/60 rounded-lg px-3 py-2 text-center">
              <p className="text-lg font-semibold text-white">{threads.length}</p>
              <p className="text-xs text-zinc-500">Chats</p>
            </div>
            <div className="flex-1 bg-zinc-800/60 rounded-lg px-3 py-2 text-center">
              <p className={`text-lg font-semibold ${totalUnread > 0 ? 'text-emerald-400' : 'text-white'}`}>{totalUnread}</p>
              <p className="text-xs text-zinc-500">Unread</p>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search visitors…"
              className="w-full pl-8 pr-3 py-1.5 bg-zinc-800 rounded-lg text-sm text-zinc-300 placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-600"
            />
          </div>
        </div>

        {/* Thread list */}
        <div className="flex-1 overflow-y-auto py-2 custom-scrollbar">
          {loading && threads.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <svg className="w-5 h-5 animate-spin text-zinc-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-zinc-500 text-sm">No visitor chats yet</p>
              <p className="text-zinc-600 text-xs mt-1">Waiting for messages…</p>
            </div>
          ) : (
            filtered.map(thread => (
              <button
                key={thread.channelId}
                onClick={() => onSelect(thread)}
                className={`w-full text-left mx-2 px-3 py-3 rounded-xl mb-1 transition-colors flex items-start gap-3 ${
                  activeChannelId === thread.channelId
                    ? 'bg-zinc-700/70'
                    : 'hover:bg-zinc-800'
                }`}
                style={{ width: 'calc(100% - 16px)' }}
              >
                <div className="relative flex-shrink-0">
                  <div className="w-9 h-9 rounded-full bg-zinc-600 flex items-center justify-center text-sm font-semibold text-zinc-200">
                    {thread.visitorName.slice(0, 1).toUpperCase()}
                  </div>
                  {thread.online && (
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-zinc-900" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-zinc-200 truncate">{thread.visitorName}</p>
                    <span className="text-xs text-zinc-500 flex-shrink-0">{timeAgo(thread.lastMessageAt)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-xs text-zinc-500 truncate">{thread.lastMessage || 'No messages yet'}</p>
                    {thread.unreadCount > 0 && (
                      <span className="flex-shrink-0 min-w-[18px] h-[18px] bg-emerald-500 text-white text-xs rounded-full flex items-center justify-center px-1 font-medium">
                        {thread.unreadCount > 9 ? '9+' : thread.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
