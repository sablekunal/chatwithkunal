import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Lock, ArrowLeft, Download, MessageSquare, Loader2, ArrowRight } from 'lucide-react';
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
  "Hey! Happy to help 👋",
  "Thanks for reaching out!",
  "Could you share more details?",
  "I'll get back to you shortly.",
];

function DevLockScreen({ onUnlock }: { onUnlock: (pass: string) => boolean }) {
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onUnlock(pass)) {
      setError('Incorrect passkey');
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-purple-600/20 rounded-full blur-[130px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-sm bg-zinc-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl relative z-10"
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500/20 via-purple-500/20 to-pink-500/20 border border-purple-500/30 flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-purple-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Kunal Dev Inbox</h1>
          <p className="text-xs text-zinc-400 mt-1">Enter developer passkey to unlock</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={pass}
            onChange={e => { setPass(e.target.value); setError(''); }}
            placeholder="Passkey"
            autoFocus
            className="w-full px-4 py-3 bg-zinc-950/80 border border-white/10 rounded-2xl text-white placeholder-zinc-600 text-sm focus:outline-none focus:border-purple-500/70"
          />
          {error && <p className="text-xs text-red-400 ml-1">{error}</p>}

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:opacity-95 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-950/40"
          >
            Unlock Inbox
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </motion.div>
    </div>
  );
}

export function DeveloperPage() {
  const { isDevAuthenticated, authenticateDev, logoutDev } = useAppContext();
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  // Inject Dev-ONLY PWA manifest & Service Worker when on /dev
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = '/chatwithkunal/manifest-dev.json';
    document.head.appendChild(link);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/chatwithkunal/sw.js').catch(() => {});
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      document.head.removeChild(link);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  }

  if (!isDevAuthenticated) {
    return <DevLockScreen onUnlock={authenticateDev} />;
  }

  return (
    <DeveloperInbox
      canInstall={!!installPrompt}
      onInstall={handleInstall}
      onLogout={logoutDev}
    />
  );
}

function DeveloperInbox({
  canInstall,
  onInstall,
  onLogout,
}: {
  canInstall: boolean;
  onInstall: () => void;
  onLogout: () => void;
}) {
  const [activeThread, setActiveThread] = useState<VisitorThread | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [channelReady, setChannelReady] = useState(false);

  const { client, connecting, error } = useStreamClient(ADMIN_USER_ID, 'Kunal');
  const { threads, loading, reload, markRead } = useVisitorThreads(client);
  const {
    messages,
    loading: msgLoading,
    typingUsers,
    sendMessage,
    toggleReaction,
    sendTypingStart,
    sendTypingStop,
  } = useMessages(client, channelReady ? activeThread?.channelId ?? null : null);

  const totalUnread = threads.reduce((sum, t) => sum + t.unreadCount, 0);

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (!client || !activeThread) {
      setChannelReady(false);
      return;
    }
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
      <DeveloperSidebar
        threads={threads}
        activeChannelId={activeThread?.channelId ?? null}
        loading={loading}
        totalUnread={totalUnread}
        hasActiveThread={!!activeThread}
        canInstall={canInstall}
        onInstall={onInstall}
        onSelect={t => setActiveThread(t)}
        onLogout={onLogout}
        onRefresh={reload}
      />

      <main className={`${
        activeThread ? 'flex' : 'hidden md:flex'
      } flex-1 flex-col min-w-0 bg-[#0a0a0f]`}>
        {/* Header */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-white/10 flex-shrink-0 bg-[#0a0a0f]/90 backdrop-blur-md">
          {activeThread && (
            <button
              onClick={() => setActiveThread(null)}
              className="md:hidden p-1.5 -ml-1 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
              aria-label="Back to inbox"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          {activeThread ? (
            <>
              <div className="relative flex-shrink-0">
                <div className="w-9 h-9 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center text-sm font-bold text-white">
                  {activeThread.visitorName.slice(0, 1).toUpperCase()}
                </div>
                {activeThread.online && (
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-[#0a0a0f]" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white truncate">{activeThread.visitorName}</p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {typingUsers.length > 0 ? 'Typing…' : activeThread.online ? 'Active now' : activeThread.channelId}
                </p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-between">
              <p className="text-sm text-zinc-400">Select a conversation</p>
              {canInstall && (
                <button
                  onClick={onInstall}
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Install Dev App
                </button>
              )}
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
              <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                <MessageSquare className="w-7 h-7 text-purple-400" />
              </div>
              <p className="text-white text-base font-semibold">Developer Inbox</p>
              <p className="text-zinc-500 text-xs mt-1">Select a visitor from the left to reply in real time</p>
            </div>
          ) : msgLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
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
              onReact={toggleReaction}
              typingUsers={typingUsers}
            />
          )}
        </div>

        {/* Quick replies */}
        {activeThread && (
          <div className="px-4 py-2 flex gap-2 overflow-x-auto border-t border-white/5 custom-scrollbar-x">
            {QUICK_REPLIES.map(reply => (
              <button
                key={reply}
                onClick={() => handleSend(reply)}
                className="flex-shrink-0 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white text-xs border border-white/10 transition-colors whitespace-nowrap"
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
