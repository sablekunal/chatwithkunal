import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, Copy, Check, KeyRound, ShieldCheck } from 'lucide-react';
import { generateMemorableId } from '../../lib/stream';

interface Props {
  onLogin: (rawId: string) => void;
}

export function UserIdLogin({ onLogin }: Props) {
  const [inputId, setInputId] = useState('');
  const [generatedId, setGeneratedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = inputId.trim();
    if (trimmed.length < 2) {
      setError('Please enter an ID (at least 2 characters)');
      return;
    }
    onLogin(trimmed);
  }

  function handleGenerate() {
    const newId = generateMemorableId();
    setInputId(newId);
    setGeneratedId(newId);
    setError('');
  }

  function copyGenerated() {
    if (!generatedId) return;
    navigator.clipboard.writeText(generatedId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute top-1/4 -left-24 w-80 h-80 bg-purple-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-24 w-80 h-80 bg-pink-600/15 rounded-full blur-[120px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="w-full max-w-md bg-zinc-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-7 sm:p-9 shadow-2xl relative z-10"
      >
        {/* Profile Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 rounded-full p-[3px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 mb-4 shadow-lg shadow-purple-950/40">
            <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center text-2xl font-bold text-white">
              K
            </div>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Chat with Kunal</h1>
          <p className="text-sm text-zinc-400 mt-1.5 max-w-xs leading-relaxed">
            Direct 1-on-1 messaging. Enter your ID to access your previous chats or start a new one.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5 ml-1">
              Your Chat ID
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputId}
                onChange={e => { setInputId(e.target.value); setError(''); }}
                placeholder="e.g. alex99 or 4821"
                autoFocus
                className="w-full pl-10 pr-4 py-3 bg-zinc-950/80 border border-white/10 rounded-2xl text-white placeholder-zinc-600 text-sm focus:outline-none focus:border-purple-500/70 transition-colors"
              />
            </div>
            {error && <p className="text-xs text-red-400 mt-1.5 ml-1">{error}</p>}
          </div>

          {generatedId && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-purple-500/10 border border-purple-500/25">
              <div className="text-xs text-purple-200">
                Save your ID: <span className="font-mono font-semibold text-white">{generatedId}</span>
              </div>
              <button
                type="button"
                onClick={copyGenerated}
                className="flex items-center gap-1 text-xs text-purple-300 hover:text-white px-2 py-1 rounded-lg bg-purple-500/20 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:opacity-95 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-950/40 transition-all"
          >
            Continue to Chats
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Generate ID */}
        <div className="mt-5 pt-5 border-t border-white/10 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleGenerate}
            className="w-full py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-pink-400" />
            Don't have an ID? Create one
          </button>

          <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Same ID restores all your chats on any device
          </p>
        </div>
      </motion.div>
    </div>
  );
}
