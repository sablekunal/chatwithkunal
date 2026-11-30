import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { 
  MessageSquare, 
  Sparkles, 
  ArrowRight, 
  Copy, 
  Check, 
  ShieldCheck, 
  Lock, 
  Download, 
  History, 
  Zap,
  Info
} from 'lucide-react';
import { chatApi } from '../lib/supabase';
import { Conversation, AdminConfig } from '../types';

interface LandingPageProps {
  onJoinChat: (conversation: Conversation) => void;
  onOpenAdmin: () => void;
  onOpenInstallModal: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onJoinChat,
  onOpenAdmin,
  onOpenInstallModal,
}) => {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [recentCodes, setRecentCodes] = useState<string[]>([]);
  const [adminConfig, setAdminConfig] = useState<AdminConfig | null>(null);

  useEffect(() => {
    // Load recent codes from local storage
    try {
      const stored = localStorage.getItem('cwk_recent_codes');
      if (stored) {
        setRecentCodes(JSON.parse(stored).slice(0, 3));
      }
    } catch {
      // ignore
    }

    // Load Kunal's live online presence
    chatApi.getAdminStatus().then(setAdminConfig).catch(console.error);
  }, []);

  const saveToRecent = (savedCode: string) => {
    try {
      const existing = recentCodes.filter((c) => c !== savedCode);
      const updated = [savedCode, ...existing].slice(0, 4);
      setRecentCodes(updated);
      localStorage.setItem('cwk_recent_codes', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleJoinByCode = async (targetCode: string) => {
    const cleanCode = targetCode.trim().toUpperCase();
    if (!cleanCode) {
      setError('Please enter your chat code');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      // Check if conversation exists
      let conv = await chatApi.getConversationByCode(cleanCode);
      if (!conv) {
        // If not found, create new automatically with this code
        conv = await chatApi.createConversation(cleanCode);
      }
      saveToRecent(cleanCode);
      onJoinChat(conv);
    } catch (err: unknown) {
      console.error(err);
      setError('Failed to connect. Please try again or generate a new code.');
    } finally {
      setIsLoading(false);
    }
  };

  const generateNewCode = async () => {
    setError('');
    // Generate an easy-to-remember mix like KUNAL-7F3A or CHAT-8921
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
      randomPart += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    const newCode = `KUNAL-${randomPart}`;

    setGeneratedCode(newCode);
    setCode(newCode);

    // Fire celebratory confetti!
    try {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.65 },
        colors: ['#6366f1', '#a855f7', '#3b82f6', '#10b981'],
      });
    } catch {
      // fallback
    }
  };

  const handleCopyCode = () => {
    if (!generatedCode) return;
    navigator.clipboard.writeText(generatedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-between p-4 sm:p-6 overflow-hidden bg-slate-950">
      {/* Background ambient glowing orbs */}
      <div className="absolute top-[-10%] left-[20%] w-96 h-96 bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[15%] w-96 h-96 bg-purple-600/15 rounded-full blur-[120px] pointer-events-none" />

      {/* Top Navbar */}
      <header className="w-full max-w-4xl flex items-center justify-between py-4 z-10">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-700 flex items-center justify-center shadow-lg shadow-indigo-500/20 border border-indigo-400/20">
            <MessageSquare className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-lg text-white tracking-tight flex items-center space-x-1.5">
              <span>Chat with Kunal</span>
            </span>
            <div className="flex items-center space-x-1.5">
              <span className={`w-2 h-2 rounded-full ${adminConfig?.is_online !== false ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span className="text-[11px] text-slate-400 font-medium">
                {adminConfig?.is_online !== false ? 'Kunal is Online' : 'Kunal is Away'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onOpenInstallModal}
            className="flex items-center space-x-1.5 text-xs py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/60 transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        </div>
      </header>

      {/* Main Hero & Code Entrance Card */}
      <main className="w-full max-w-md my-auto py-8 z-10">
        <div className="text-center mb-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Private Real-Time Messaging</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Connect Directly with Kunal
          </h1>
          <p className="text-sm text-slate-400 mt-2 max-w-sm mx-auto">
            Enter your secret chat code or create a new one to start a real-time 1-on-1 private conversation.
          </p>
        </div>

        {/* Central Interaction Box */}
        <div className="glass-panel rounded-3xl p-6 sm:p-8 border border-slate-700/60 shadow-2xl bg-slate-900/90 backdrop-blur-xl relative">
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center space-x-2">
              <Info className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Code input form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleJoinByCode(code);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2 uppercase tracking-wider">
                Your Conversation Code
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. KUNAL-9241 or MYKEY"
                  className="w-full px-4 py-3.5 rounded-2xl glass-input text-lg font-mono font-semibold tracking-wider text-white placeholder-slate-500 focus:outline-none transition uppercase"
                />
                {code && (
                  <button
                    type="button"
                    onClick={() => setCode('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs bg-slate-800 px-2 py-1 rounded-lg"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !code.trim()}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-500 via-indigo-600 to-indigo-700 hover:from-indigo-600 hover:to-indigo-800 text-white font-bold text-sm shadow-xl shadow-indigo-500/25 transition flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed glow-accent"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Enter Chat Room</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6 flex items-center justify-center">
            <div className="border-t border-slate-700/60 w-full" />
            <span className="bg-slate-900 px-3 text-xs text-slate-400 uppercase font-semibold tracking-wider relative">
              OR
            </span>
          </div>

          {/* "Don't have a code? Create one" */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={generateNewCode}
              className="w-full py-3 px-4 rounded-2xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 hover:border-indigo-500/50 text-indigo-300 hover:text-indigo-200 font-semibold text-xs transition flex items-center justify-center space-x-2 group"
            >
              <Sparkles className="w-4 h-4 text-indigo-400 group-hover:rotate-12 transition-transform" />
              <span>Don't have a code? Create one</span>
            </button>

            {/* Generated Code Reveal Box */}
            {generatedCode && (
              <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/40 animate-slide-up">
                <div className="flex items-center justify-between text-xs text-indigo-300 mb-1.5">
                  <span className="font-semibold flex items-center space-x-1">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span>New Code Generated:</span>
                  </span>
                  <span className="text-[11px] text-slate-400">Save this code</span>
                </div>
                <div className="flex items-center justify-between bg-slate-950/80 p-2.5 rounded-xl border border-indigo-500/20">
                  <span className="font-mono text-base font-bold text-white tracking-widest pl-1">
                    {generatedCode}
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center space-x-1 text-xs px-2.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Bookmark or save this code to resume your conversation with Kunal anytime.
                </p>
              </div>
            )}
          </div>

          {/* Recent Codes History */}
          {recentCodes.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-800/80">
              <div className="flex items-center space-x-1 text-xs font-semibold text-slate-400 mb-2">
                <History className="w-3 h-3 text-slate-500" />
                <span>Recent sessions on this device:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentCodes.map((item) => (
                  <button
                    key={item}
                    onClick={() => {
                      setCode(item);
                      handleJoinByCode(item);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-indigo-600/30 text-indigo-300 border border-slate-700 text-xs font-mono transition"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Trust badges */}
          <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-center space-x-4 text-[11px] text-slate-400">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Real-time Sync</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1">
              <Lock className="w-3.5 h-3.5 text-indigo-400" />
              <span>1-on-1 with Kunal</span>
            </span>
          </div>
        </div>
      </main>

      {/* Footer & Subtle Admin Portal Entrance */}
      <footer className="w-full max-w-4xl py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 z-10 border-t border-slate-800/60 mt-4 gap-2">
        <p>© 2026 Chat with Kunal. All messages securely handled.</p>
        <div className="flex items-center space-x-4">
          <button
            onClick={onOpenAdmin}
            className="text-slate-400 hover:text-indigo-400 transition flex items-center space-x-1 text-[11px]"
          >
            <Lock className="w-3 h-3" />
            <span>Admin Portal</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
