import { useState, useRef, useCallback, type KeyboardEvent } from 'react';
import { ImagePlus, Smile, Send, X, Loader2 } from 'lucide-react';
import { fileToDataUrl } from '../../lib/stream';

interface Props {
  onSend: (text: string, attachments?: any[]) => Promise<void> | void;
  onTypingStart?: () => void;
  onTypingStop?: () => void;
  disabled?: boolean;
  placeholder?: string;
}

const EMOJI_SHORTCUTS = ['👋', '❤️', '😂', '🔥', '👍', '🙌', '✨', '🎉', '🤔', '💯'];

export function InputBar({ onSend, onTypingStart, onTypingStop, disabled, placeholder = 'Message…' }: Props) {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<{ dataUrl: string; file: File } | null>(null);
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const handleTyping = useCallback(() => {
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTypingStart?.();
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      onTypingStop?.();
    }, 1500);
  }, [onTypingStart, onTypingStop]);

  async function handleSend() {
    const trimmed = text.trim();
    if (!trimmed && !preview) return;

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    isTypingRef.current = false;
    onTypingStop?.();
    setShowEmoji(false);

    setSending(true);
    try {
      const attachments: any[] = [];
      if (preview) {
        attachments.push({
          type: 'image',
          asset_url: preview.dataUrl,
          title: preview.file.name,
        });
      }
      await onSend(trimmed, attachments);
      setText('');
      setPreview(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Image too large (max 10 MB)');
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setPreview({ dataUrl, file });
    e.target.value = '';
    textareaRef.current?.focus();
  }

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
    if (e.target.value.trim()) handleTyping();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const item = Array.from(e.clipboardData.items).find(i => i.type.startsWith('image/'));
    if (item) {
      e.preventDefault();
      const file = item.getAsFile();
      if (file) {
        fileToDataUrl(file).then(dataUrl => setPreview({ dataUrl, file }));
      }
    }
  }

  function insertEmoji(emoji: string) {
    setText(prev => prev + emoji);
    setShowEmoji(false);
    textareaRef.current?.focus();
  }

  const canSend = (text.trim().length > 0 || !!preview) && !disabled && !sending;

  return (
    <div className="bg-[#0a0a0f]/95 backdrop-blur-md px-3 pb-4 pt-2 flex-shrink-0 border-t border-white/5">
      <div className="max-w-3xl mx-auto relative">
        {showEmoji && (
          <div className="absolute bottom-full left-0 mb-2 bg-zinc-900 border border-white/10 rounded-2xl p-2 flex items-center gap-1 shadow-2xl z-20">
            {EMOJI_SHORTCUTS.map(emoji => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertEmoji(emoji)}
                className="w-8 h-8 rounded-xl hover:bg-white/10 flex items-center justify-center text-lg transition-transform hover:scale-110"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {preview && (
          <div className="mb-2 ml-1">
            <div className="relative inline-block">
              <img
                src={preview.dataUrl}
                alt="preview"
                className="h-24 w-auto rounded-2xl object-cover border border-white/10"
              />
              <button
                onClick={() => setPreview(null)}
                className="absolute -top-2 -right-2 w-6 h-6 bg-zinc-800 hover:bg-zinc-700 border border-white/15 rounded-full flex items-center justify-center text-white shadow-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className={`flex items-end gap-2 bg-zinc-900/90 rounded-[26px] px-3 py-2 border transition-all duration-200 ${
          disabled ? 'border-white/5 opacity-60' : 'border-white/10 focus-within:border-purple-500/50'
        }`}>
          <button
            type="button"
            onClick={() => setShowEmoji(v => !v)}
            disabled={disabled || sending}
            className="text-zinc-400 hover:text-zinc-200 transition-colors p-1.5 rounded-full hover:bg-white/5 flex-shrink-0"
            title="Emoji"
          >
            <Smile className="w-5 h-5" />
          </button>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={disabled || sending}
            placeholder={disabled ? 'Connecting…' : placeholder}
            rows={1}
            className="flex-1 bg-transparent text-zinc-100 placeholder-zinc-500 text-sm resize-none focus:outline-none leading-relaxed py-1.5 max-h-40 overflow-y-auto custom-scrollbar"
          />

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={disabled || sending}
            className="text-zinc-400 hover:text-zinc-200 transition-colors p-1.5 rounded-full hover:bg-white/5 flex-shrink-0"
            title="Attach image (or paste)"
          >
            <ImagePlus className="w-5 h-5" />
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />

          <button
            onClick={handleSend}
            disabled={!canSend}
            className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-150 ${
              canSend
                ? 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white shadow-md shadow-purple-950/40 hover:opacity-95 scale-100'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed scale-95'
            }`}
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4 translate-x-[0.5px]" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
