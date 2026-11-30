import { useState } from 'react';
import type { ChatSession } from '../../types';
import { deleteSession, renameSession } from '../../lib/sessions';

interface Props {
  sessions: ChatSession[];
  activeSessionId: string | null;
  userId: string;
  onSelect: (s: ChatSession) => void;
  onNew: () => void;
  onSessionsChange: (sessions: ChatSession[]) => void;
  onDeveloperClick: () => void;
  isOpen: boolean;
  onClose: () => void;
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function ClientSidebar({
  sessions, activeSessionId, userId,
  onSelect, onNew, onSessionsChange, onDeveloperClick,
  isOpen, onClose
}: Props) {
  const [search, setSearch] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const filtered = sessions.filter(s =>
    s.title.toLowerCase().includes(search.toLowerCase()) ||
    (s.lastMessage ?? '').toLowerCase().includes(search.toLowerCase())
  );

  function handleDelete(e: React.MouseEvent, sessionId: string) {
    e.stopPropagation();
    if (!confirm('Delete this chat?')) return;
    const updated = deleteSession(userId, sessionId);
    onSessionsChange(updated);
  }

  function startRename(e: React.MouseEvent, s: ChatSession) {
    e.stopPropagation();
    setRenamingId(s.id);
    setRenameText(s.title);
  }

  function commitRename(sessionId: string) {
    if (renameText.trim()) {
      const updated = renameSession(userId, sessionId, renameText.trim());
      onSessionsChange(updated);
    }
    setRenamingId(null);
  }

  return (
    <>
      {/* Overlay on mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 md:hidden"
          onClick={onClose}
        />
      )}

      <aside className={`fixed md:relative inset-y-0 left-0 z-30 w-72 bg-zinc-900 border-r border-zinc-800 flex flex-col transition-transform duration-300 ${
        isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}>
        {/* Logo */}
        <div className="p-4 border-b border-zinc-800">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">K</div>
            <div>
              <p className="text-sm font-semibold text-white">Chat with Kunal</p>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                <span className="text-xs text-zinc-400">Online</span>
              </div>
            </div>
          </div>

          <button
            onClick={onNew}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm transition-colors border border-zinc-700"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Chat
          </button>
        </div>

        {/* Search */}
        <div className="px-3 py-2 border-b border-zinc-800">
          <div className="relative">
            <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search chats…"
              className="w-full pl-8 pr-3 py-1.5 bg-zinc-800 rounded-lg text-sm text-zinc-300 placeholder-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-600"
            />
          </div>
        </div>

        {/* Session list */}
        <div className="flex-1 overflow-y-auto py-2 custom-scrollbar">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-zinc-500 text-sm">No chats yet</p>
              <p className="text-zinc-600 text-xs mt-1">Start a new chat above</p>
            </div>
          ) : (
            filtered.map(session => (
              <div
                key={session.id}
                onClick={() => onSelect(session)}
                className={`group relative mx-2 px-3 py-2.5 rounded-xl mb-1 cursor-pointer transition-colors ${
                  activeSessionId === session.id
                    ? 'bg-zinc-700/70 text-white'
                    : 'hover:bg-zinc-800 text-zinc-300'
                }`}
              >
                {renamingId === session.id ? (
                  <input
                    autoFocus
                    value={renameText}
                    onChange={e => setRenameText(e.target.value)}
                    onBlur={() => commitRename(session.id)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') commitRename(session.id);
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    onClick={e => e.stopPropagation()}
                    className="w-full bg-zinc-600 text-white text-sm rounded px-2 py-0.5 focus:outline-none"
                  />
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium truncate flex-1">{session.title}</p>
                      <span className="text-xs text-zinc-500 flex-shrink-0">{timeAgo(session.updatedAt)}</span>
                    </div>
                    {session.lastMessage && (
                      <p className="text-xs text-zinc-500 truncate mt-0.5">{session.lastMessage}</p>
                    )}

                    {/* Hover actions */}
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-1">
                      <button
                        onClick={e => startRename(e, session)}
                        className="p-1 rounded hover:bg-zinc-600 text-zinc-400 hover:text-zinc-200"
                        title="Rename"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                        </svg>
                      </button>
                      <button
                        onClick={e => handleDelete(e, session.id)}
                        className="p-1 rounded hover:bg-red-900/50 text-zinc-400 hover:text-red-400"
                        title="Delete"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-zinc-800 space-y-1">
          <button
            onClick={onDeveloperClick}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-zinc-800 text-zinc-500 hover:text-zinc-300 text-xs transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"/>
            </svg>
            Developer Mode
          </button>
          <p className="text-center text-xs text-zinc-700">Powered by GetStream</p>
        </div>
      </aside>
    </>
  );
}
