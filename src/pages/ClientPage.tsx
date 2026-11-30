import { useState, useEffect } from 'react';
import type { StreamChat } from 'stream-chat';
import type { ChatSession, VisitorIdentity } from '../types';
import { ClientSidebar } from '../components/layout/ClientSidebar';
import { MessageList } from '../components/chat/MessageList';
import { InputBar } from '../components/chat/InputBar';
import { ImageModal } from '../components/shared/ImageModal';
import { ToastContainer, showToast } from '../components/shared/ToastContainer';
import { useMessages } from '../hooks/useMessages';
import { useStreamClient } from '../hooks/useStreamClient';
import { getOrCreateChannel, ADMIN_USER_ID } from '../lib/stream';
import {
  loadSessions, createSession, upsertSession,
} from '../lib/sessions';
import { useAppContext } from '../context/AppContext';

// Generate a persistent visitor identity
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
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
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
          onChange={e => setPass(e.target.value)}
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

// ─── Welcome screen ───────────────────────────────────────────────────────────
const PROMPT_CARDS = [
  { icon: '💡', title: 'Ask anything', desc: 'Questions about my work, projects, or ideas' },
  { icon: '🛠️', title: 'Tech discussion', desc: 'Talk code, architecture, tools, or stacks' },
  { icon: '🤝', title: 'Collaborate', desc: 'Propose a project or business idea' },
  { icon: '👋', title: 'Just say hi', desc: 'Introduce yourself and start a conversation' },
];

function WelcomeScreen({ onPrompt }: { onPrompt: (text: string) => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mb-5">
        <span className="text-2xl font-bold text-emerald-400">K</span>
      </div>
      <h1 className="text-2xl font-semibold text-white mb-2">Chat with Kunal</h1>
      <p className="text-zinc-400 text-sm max-w-sm mb-8 leading-relaxed">
        Send me a message directly — I'll see it and reply as soon as I'm available.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg">
        {PROMPT_CARDS.map(card => (
          <button
            key={card.title}
            onClick={() => onPrompt(card.title)}
            className="text-left px-4 py-3.5 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 border border-zinc-700 hover:border-zinc-600 transition-all group"
          >
            <div className="text-xl mb-1.5">{card.icon}</div>
            <p className="text-sm font-medium text-zinc-200 group-hover:text-white">{card.title}</p>
            <p className="text-xs text-zinc-500 mt-0.5">{card.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Main ClientPage ──────────────────────────────────────────────────────────
export function ClientPage({ onDeveloperAuth }: { onDeveloperAuth: () => void }) {
  const { authenticateDev } = useAppContext();
  const [visitor] = useState<VisitorIdentity>(getOrCreateVisitor);
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSessions(visitor.userId));
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showDevModal, setShowDevModal] = useState(false);
  const [channelReady, setChannelReady] = useState(false);

  const { client, connecting, error } = useStreamClient(visitor.userId, visitor.displayName);
  const { messages, loading, sendMessage } = useMessages(
    client,
    channelReady ? activeSession?.channelId ?? null : null
  );

  // Request notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Auto-create channel when session selected
  useEffect(() => {
    if (!client || !activeSession) { setChannelReady(false); return; }
    setChannelReady(false);
    getOrCreateChannel(client, activeSession.channelId, visitor.userId, visitor.displayName)
      .then(() => setChannelReady(true))
      .catch(e => {
        console.error('Channel create error', e);
        showToast('Failed to open channel', 'error');
      });
  }, [client, activeSession?.id]);

  function startNewChat(promptText?: string) {
    const session = createSession(visitor.userId);
    const updated = upsertSession(visitor.userId, session);
    setSessions(updated);
    setActiveSession(session);
    setSidebarOpen(false);
    // Auto-fill prompt if given
    if (promptText) {
      setTimeout(() => {
        const ta = document.querySelector<HTMLTextAreaElement>('textarea');
        if (ta) {
          ta.value = promptText;
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          ta.focus();
        }
      }, 300);
    }
  }

  async function handleSend(text: string, attachments: any[] = []) {
    if (!activeSession || !client) return;
    await sendMessage(text, attachments);

    // Update session preview
    const updated = upsertSession(visitor.userId, {
      ...activeSession,
      lastMessage: text || (attachments.length ? '📷 Image' : ''),
      updatedAt: Date.now(),
    });
    setSessions(updated);
  }

  function handleDevAuth(passkey: string) {
    const ok = authenticateDev(passkey);
    if (ok) { setShowDevModal(false); onDeveloperAuth(); }
    return ok;
  }

  if (error) {
    return (
      <div className="h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 text-sm">Connection error: {error}</p>
          <button onClick={() => window.location.reload()} className="mt-3 text-zinc-400 text-xs underline">Retry</button>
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
        onNew={() => startNewChat()}
        onSessionsChange={setSessions}
        onDeveloperClick={() => setShowDevModal(true)}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main chat area */}
      <main className="flex-1 flex flex-col min-w-0 bg-zinc-950">
        {/* Top bar */}
        <header className="flex items-center gap-3 px-4 py-3 border-b border-zinc-800 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden text-zinc-400 hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>

          {activeSession ? (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{activeSession.title}</p>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <p className="text-sm text-zinc-400">Select or start a chat</p>
            </div>
          )}

          {connecting && (
            <svg className="w-4 h-4 animate-spin text-zinc-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
          )}
        </header>

        {/* Messages / Welcome */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {!activeSession ? (
            <WelcomeScreen onPrompt={text => startNewChat(text)} />
          ) : loading ? (
            <div className="flex items-center justify-center h-full">
              <svg className="w-6 h-6 animate-spin text-zinc-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <p className="text-zinc-400 text-sm">Start the conversation</p>
              <p className="text-zinc-600 text-xs mt-1">Kunal will reply as soon as possible</p>
            </div>
          ) : (
            <MessageList
              messages={messages}
              currentUserId={visitor.userId}
              onImageClick={setLightboxUrl}
            />
          )}
        </div>

        {/* Input */}
        {activeSession && (
          <InputBar
            onSend={handleSend}
            disabled={!client || !channelReady || connecting}
            placeholder="Message Kunal…"
          />
        )}

        {!activeSession && (
          <div className="border-t border-zinc-800 px-4 py-3">
            <button
              onClick={() => startNewChat()}
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-sm transition-colors border border-zinc-700"
            >
              + Start a new chat
            </button>
          </div>
        )}
      </main>

      <ImageModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      <ToastContainer />
      {showDevModal && (
        <DevAuthModal onAuth={handleDevAuth} onClose={() => setShowDevModal(false)} />
      )}
    </div>
  );
}
