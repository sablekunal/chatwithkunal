import { useState, useRef, useCallback, type KeyboardEvent } from 'react';
import { fileToDataUrl } from '../../lib/stream';

interface Props {
  onSend: (text: string, attachments?: any[]) => Promise<void> | void;
  onTypingStart?: () => void;
  onTypingStop?: () => void;
  disabled?: boolean;
  placeholder?: string;
}

export function InputBar({ onSend, onTypingStart, onTypingStop, disabled, placeholder = 'Message Kunal…' }: Props) {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<{ dataUrl: string; file: File } | null>(null);
  const [sending, setSending] = useState(false);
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
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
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

  const canSend = (text.trim().length > 0 || !!preview) && !disabled && !sending;

  return (
    <div className="bg-zinc-950 px-3 pb-4 pt-2 flex-shrink-0">
      <div className="max-w-3xl mx-auto">
        {preview && (
          <div className="mb-2 ml-1">
            <div className="relative inline-block">
              <img
                src={preview.dataUrl}
                alt="preview"
                className="h-24 w-auto rounded-xl object-cover border border-zinc-700"
              />
              <button
                onClick={() => setPreview(null)}
                className="absolute -top-2 -right-2 w-5 h-5 bg-zinc-500 hover:bg-zinc-400 rounded-full flex items-center justify-center text-white text-xs shadow-lg transition-colors"
              >
                ×
              </button>
            </div>
          </div>
        )}

        <div className={`flex items-end gap-2 bg-zinc-800 rounded-2xl px-3 py-2.5 border transition-all duration-200 ${
          disabled ? 'border-zinc-800 opacity-60' : 'border-zinc-700 focus-within:border-zinc-500 focus-within:bg-zinc-800/80'
        }`}>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={disabled || sending}
            className="text-zinc-500 hover:text-zinc-300 transition-colors mb-0.5 flex-shrink-0 p-1 rounded-lg hover:bg-zinc-700"
            title="Attach image (or paste)"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
            </svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />

          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={disabled || sending}
            placeholder={disabled ? 'Connecting…' : placeholder}
            rows={1}
            className="flex-1 bg-transparent text-zinc-100 placeholder-zinc-500 text-sm resize-none focus:outline-none leading-relaxed py-0.5 max-h-44 overflow-y-auto custom-scrollbar"
          />

          <button
            onClick={handleSend}
            disabled={!canSend}
            className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-150 ${
              canSend
                ? 'bg-white hover:bg-zinc-100 text-zinc-900 shadow-sm scale-100'
                : 'bg-zinc-700 text-zinc-500 cursor-not-allowed scale-95'
            }`}
          >
            {sending ? (
              <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
              </svg>
            )}
          </button>
        </div>

        <p className="text-center text-[10px] text-zinc-700 mt-2 select-none">
          Enter to send · Shift+Enter new line · Paste images
        </p>
      </div>
    </div>
  );
}
