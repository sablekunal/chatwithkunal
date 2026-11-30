import { useState, useEffect, useRef } from 'react';
import type { ChatSession, VisitorIdentity } from '../types';
import { ClientSidebar } from '../components/layout/ClientSidebar';
import { MessageList } from '../components/chat/MessageList';
import { InputBar } from '../components/chat/InputBar';
import { ImageModal } from '../components/shared/ImageModal';
import { ToastContainer, showToast } from '../components/shared/ToastContainer';
import { useMessages } from '../hooks/useMessages';
import { useStreamClient } from '../hooks/useStreamClient';
import { getOrCreateChannel } from '../lib/stream';
import {
  loadSessions, createSession, upsertSession,
} from '../lib/sessions';
import { useAppContext } from '../context/AppContext';

function getOrCreateVisitor(): VisitorIdentity {
  const key = 'cwk_visitor_identity';
  const raw = localStorage.getItem(key);
  if (raw) {
    try { return JSON.parse(raw); } catch {}
  }
  const userId = `chat_user_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
  const identity: VisitorIdentity = {
    userId,
    displayName: 'Visitor',
    createdAt: Date.now(),
  };
  localStorage.setItem(key, JSON.stringify(identity));
  return identity;
}

interface DevModalProps {
  onAuth: (p: string) => boolean;
  onClose: () => void;
}

function DevAuthModal({ onAuth, onClose }: DevModalProps) {
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');

  function submit() {
    const ok = onAuth(pass);
    if (!ok) setError('Invalid passkey');
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-8 w-full max-w-sm shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
            <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"/>
            </svg>
          </div>
          <div>
            <h2 className="text-white font-semibold">Developer Access</h2>
            <p className="text-zinc-400 text-xs">Enter your passkey to continue</p>
          </div>
        </div>

        <input
          type="password"
          value={pass}
          onChange={e => { setPass(e.target.value); setError(''); }}
          onKeyDown={e => e.key === 'Enter' && submit()}
          placeholder="Passkey"
          autoFocus
          className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 text-sm focus:outline-none focus:border-emerald-500 mb-3"
        />
        {error && <p className="text-red-400 text-xs mb-3">{error}</p>}

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2 rounded-xl border border-zinc-700 text-zinc-400 text-sm hover:bg-zinc-800 transition-colors">
            Cancel
          </button>
          <button onClick={submit} className="flex-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors">
            Enter
          </button>
        </div>
      </div>
    </div>
  );
}

const PROMPT_CARDS = [
  { icon: '💡', title: 'Ask anything', prompt: 'Hey Kunal! I have a question for you:' },
  { icon: '🛠️', title: 'Tech discussion', prompt: 'Hey Kunal, wanted to discuss a tech/project idea!' },
  { icon: '🤝', title: 'Collaborate', prompt: 'Hi Kunal! Would love to collaborate on something.' },
  { icon: '👋', title: 'Just say hi', prompt: 'Hey Kunal! 👋' },
];

function WelcomeScreen({ onPrompt }: { onPrompt: (text: string) => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-emerald-600/10 border border-emerald-500/30 flex items-center justify-center mb-5 shadow-lg shadow-emerald-950/30">
        <span className="text-2xl font-bold text-emerald-400">K</span>
      </div>
      <h1 className="text-2xl font-semibold text-white mb-2">Chat with Kunal</h1>
      <p className="text-zinc-400 text-sm max-w-sm mb-8 leading-relaxed">
        Direct 1-on-1 real-time chat. Type below or pick a starter — Kunal will reply right here.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
        {PROMPT_CARDS.map(card => (
          <button
            key={card.title}
            onClick={() => onPrompt(card.prompt)}
            className="text-left px-4 py-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800/90 border border-zinc-800 hover:border-zinc-700 transition-all group"
          >
            <div className="text-lg mb-1">{card.icon}</div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-white">{card.title}</p>
            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{card.prompt}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ClientPage({ onDeveloperAuth }: { onDeveloperAuth: () => void }) {
  const { authenticateDev } = useAppContext();
  const [visitor] = useState<VisitorIdentity>(getOrCreateVisitor);
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSessions(visitor.userId));
  const [activeSession, setActiveSession] = useState<ChatSession | null>(() => {
    const existing = loadSessions(visitor.userId);
    return existing.length > 0 ? existing[0] : null;
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showDevModal, setShowDevModal] = useState(false);
  const [channelReady, setChannelReady] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  const pendingSendRef = useRef<{ text: string; attachments: any[] } | null>(null);

  const { client, connecting, error } = useStreamClient(visitor.userId, visitor.displayName);
  const { messages, loading, typingUsers, sendMessage, sendTypingStart, sendTypingStop } = useMessages(
    client,
    channelReady ? activeSession?.channelId ?? null : null
  );

  // PWA install prompt listener
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Request notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Auto-create/watch channel when session selected
  useEffect(() => {
    if (!client || !activeSession) { setChannelReady(false); return; }
    let cancelled = false;
    setChannelReady(false);
    getOrCreateChannel(client, activeSession.channelId, visitor.userId, visitor.displayName)
      .then(() => {
        if (!cancelled) setChannelReady(true);
      })
      .catch(e => {
        console.error('Channel create error', e);
        if (!cancelled) showToast('Failed to open chat channel', 'error');
      });
    return () => { cancelled = true; };
  }, [client, activeSession?.id]);

  // Flush any pending message queued from the welcome screen once channel is ready
  useEffect(() => {
    if (channelReady && pendingSendRef.current && activeSession) {
      const { text, attachments } = pendingSendRef.current;
      pendingSendRef.current = null;
      sendMessage(text, attachments);
    }
  }, [channelReady]);

  function startNewChat() {
    setActiveSession(null);
    setSidebarOpen(false);
  }

  async function handleSend(text: string, attachments: any[] = []) {
    if (!client) return;

    const previewText = text || (attachments.length ? '📷 Image' : '');

    // If on welcome screen (no activeSession yet), create one immediately and queue send
    if (!activeSession) {
      const title = text
        ? (text.length > 32 ? text.slice(0, 32) + '…' : text)
        : 'Image chat';
      const session = createSession(visitor.userId, title);
      session.lastMessage = previewText;
      const updated = upsertSession(visitor.userId, session);
      setSessions(updated);
      pendingSendRef.current = { text, attachments };
      setActiveSession(session);
      return;
    }

    await sendMessage(text, attachments);

    // Auto-title if still default "Chat ..."
    const shouldRetitle = activeSession.title.startsWith('Chat ') && messages.length === 0 && text;
    const updatedSession: ChatSession = {
      ...activeSession,
      title: shouldRetitle ? (text.length > 32 ? text.slice(0, 32) + '…' : text) : activeSession.title,
      lastMessage: previewText,
      updatedAt: Date.now(),
    };
    const updated = upsertSession(visitor.userId, updatedSession);
    setSessions(updated);
    setActiveSession(updatedSession);
  }

  async function handleInstall() {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  }

  function handleDevAuth(passkey: string) {
    const ok = authenticateDev(passkey);
    if (ok) { setShowDevModal(false); onDeveloperAuth(); }
    return ok;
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
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-zinc-950 flex overflow-hidden">
      <ClientSidebar
        sessions={sessions}
        activeSessionId={activeSession?.id ?? null}
        userId={visitor.userId}
        onSelect={s => { setActiveSession(s); setSidebarOpen(false); }}
        onNew={startNewChat}
        onSessionsChange={updated => {
          setSessions(updated);
          if (activeSession && !updated.some(s => s.id === activeSession.id)) {
            setActiveSession(updated[0] ?? null);
          }
        }}
        onDeveloperClick={() => setShowDevModal(true)}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-zinc-950">
        {/* Top bar */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800/80 flex-shrink-0 bg-zinc-950/90 backdrop-blur-md">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden text-zinc-400 hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors"
            aria-label="Open sidebar"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>

          <div className="flex-1 min-w-0 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white font-bold text-xs flex-shrink-0 md:hidden">
              K
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {activeSession ? activeSession.title : 'Chat with Kunal'}
              </p>
              <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                {connecting ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    Connecting…
                  </>
                ) : (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {typingUsers.length > 0 ? 'Kunal is typing…' : 'Real-time · Direct to Kunal'}
                  </>
                )}
              </p>
            </div>
          </div>

          {installPrompt && (
            <button
              onClick={handleInstall}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-xs font-medium transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              Install App
            </button>
          )}
        </header>

        {/* Messages or Welcome */}
        <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
          {!activeSession ? (
            <WelcomeScreen onPrompt={prompt => handleSend(prompt)} />
          ) : loading ? (
            <div className="flex-1 flex items-center justify-center">
              <svg className="w-6 h-6 animate-spin text-zinc-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            </div>
          ) : messages.length === 0 && typingUsers.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mb-3">
                <span className="text-lg font-bold text-emerald-400">K</span>
              </div>
              <p className="text-zinc-300 text-sm font-medium">Start the conversation</p>
              <p className="text-zinc-500 text-xs mt-1 max-w-xs">
                Send a message or image below — Kunal will get notified immediately.
              </p>
            </div>
          ) : (
            <MessageList
              messages={messages}
              currentUserId={visitor.userId}
              onImageClick={setLightboxUrl}
              typingUsers={typingUsers}
            />
          )}
        </div>

        {/* Always-active InputBar (even on welcome screen, like ChatGPT!) */}
        <InputBar
          onSend={handleSend}
          onTypingStart={channelReady ? sendTypingStart : undefined}
          onTypingStop={channelReady ? sendTypingStop : undefined}
          disabled={!client || connecting || (!!activeSession && !channelReady)}
          placeholder="Message Kunal…"
        />
      </main>

      <ImageModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      <ToastContainer />
      {showDevModal && (
        <DevAuthModal onAuth={handleDevAuth} onClose={() => setShowDevModal(false)} />
      )}
    </div>
  );
}
