import { useState, useEffect } from 'react';
import type { VisitorThread } from '../types';
import { DeveloperSidebar } from '../components/layout/DeveloperSidebar';
import { MessageList } from '../components/chat/MessageList';
import { InputBar } from '../components/chat/InputBar';
import { ImageModal } from '../components/shared/ImageModal';
import { ToastContainer } from '../components/shared/ToastContainer';
import { useMessages } from '../hooks/useMessages';
import { useStreamClient } from '../hooks/useStreamClient';
import { useVisitorThreads } from '../hooks/useVisitorThreads';
import { getOrCreateChannel, ADMIN_USER_ID } from '../lib/stream';
import { useAppContext } from '../context/AppContext';

const QUICK_REPLIES = [
  'Thanks for reaching out! I\'ll look into this.',
  'That\'s a great idea! Let\'s talk more.',
  'Could you provide more details?',
  'I\'ll get back to you shortly.',
  '👋 Hey! Happy to chat.',
];

export function DeveloperPage() {
  const { logoutDev } = useAppContext();
  const [activeThread, setActiveThread] = useState<VisitorThread | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [channelReady, setChannelReady] = useState(false);

  const { client, connecting, error } = useStreamClient(ADMIN_USER_ID, 'Kunal');
  const { threads, loading, reload, markRead } = useVisitorThreads(client);
  const { messages, loading: msgLoading, typingUsers, sendMessage, sendTypingStart, sendTypingStop } = useMessages(
    client,
    channelReady ? activeThread?.channelId ?? null : null
  );

  const totalUnread = threads.reduce((sum, t) => sum + t.unreadCount, 0);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (!client || !activeThread) { setChannelReady(false); return; }
    let cancelled = false;
    setChannelReady(false);
    getOrCreateChannel(client, activeThread.channelId, ADMIN_USER_ID, 'Kunal')
      .then(() => {
        if (!cancelled) {
          setChannelReady(true);
          markRead(activeThread.channelId);
        }
      })
      .catch(e => console.error('Dev channel error', e));
    return () => { cancelled = true; };
  }, [client, activeThread?.channelId]);

  async function handleSend(text: string, attachments: any[] = []) {
    if (!activeThread || !client) return;
    await sendMessage(text, attachments);
  }

  if (error) {
    return (
      <div className="h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="text-center bg-zinc-900 border border-zinc-800 rounded-2xl p-6 max-w-sm">
          <p className="text-red-400 text-sm mb-2">Connection error: {error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-zinc-950 flex overflow-hidden">
      <DeveloperSidebar
        threads={threads}
        activeChannelId={activeThread?.channelId ?? null}
        loading={loading}
        totalUnread={totalUnread}
        onSelect={t => { setActiveThread(t); setSidebarOpen(false); }}
        onLogout={logoutDev}
        onRefresh={reload}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800/80 flex-shrink-0 bg-zinc-950/90 backdrop-blur-md">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden text-zinc-400 hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors"
            aria-label="Open inbox"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>

          {activeThread ? (
            <>
              <div className="relative flex-shrink-0">
                <div className="w-8 h-8 rounded-full bg-zinc-600 flex items-center justify-center text-sm font-semibold text-zinc-200">
                  {activeThread.visitorName.slice(0, 1).toUpperCase()}
                </div>
                {activeThread.online && (
                  <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-400 rounded-full border-2 border-zinc-950" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{activeThread.visitorName}</p>
                <p className="text-[11px] text-zinc-500 truncate">
                  {typingUsers.length > 0 ? 'Typing…' : activeThread.channelId}
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1">
              <p className="text-sm text-zinc-400">Select a conversation</p>
            </div>
          )}

          {connecting && (
            <div className="flex items-center gap-1.5 text-xs text-amber-400">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              Connecting
            </div>
          )}
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
              <div className="w-14 h-14 rounded-2xl bg-zinc-800/60 border border-zinc-700 flex items-center justify-center mb-4">
                <svg className="w-7 h-7 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"/>
                </svg>
              </div>
              <p className="text-zinc-300 text-sm font-medium">No conversation selected</p>
              <p className="text-zinc-500 text-xs mt-1">Pick a visitor from the inbox</p>
            </div>
          ) : msgLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <svg className="w-6 h-6 animate-spin text-zinc-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            </div>
          ) : messages.length === 0 && typingUsers.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-zinc-500 text-sm">No messages in this conversation yet</p>
            </div>
          ) : (
            <MessageList
              messages={messages}
              currentUserId={ADMIN_USER_ID}
              onImageClick={setLightboxUrl}
              typingUsers={typingUsers}
            />
          )}
        </div>

        {/* Quick replies */}
        {activeThread && (
          <div className="px-4 py-2 flex gap-2 overflow-x-auto border-t border-zinc-800/50 custom-scrollbar-x">
            {QUICK_REPLIES.map(reply => (
              <button
                key={reply}
                onClick={() => handleSend(reply)}
                className="flex-shrink-0 px-3 py-1.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs border border-zinc-700 hover:border-zinc-600 transition-colors whitespace-nowrap"
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        {activeThread && (
          <InputBar
            onSend={handleSend}
            onTypingStart={channelReady ? sendTypingStart : undefined}
            onTypingStop={channelReady ? sendTypingStop : undefined}
            disabled={!client || !channelReady || connecting}
            placeholder={`Reply to ${activeThread.visitorName}…`}
          />
        )}
      </main>

      <ImageModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      <ToastContainer />
    </div>
  );
}
