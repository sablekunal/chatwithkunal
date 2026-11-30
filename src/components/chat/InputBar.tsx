import { useState, useRef, type KeyboardEvent } from 'react';
import { fileToDataUrl } from '../../lib/stream';

interface Props {
  onSend: (text: string, attachments?: any[]) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function InputBar({ onSend, disabled, placeholder = 'Message Kunal…' }: Props) {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<{ dataUrl: string; file: File } | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function handleSend() {
    const trimmed = text.trim();
    if (!trimmed && !preview) return;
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
    const dataUrl = await fileToDataUrl(file);
    setPreview({ dataUrl, file });
    e.target.value = '';
  }

  function autoResize(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }

  const canSend = (text.trim().length > 0 || !!preview) && !disabled && !sending;

  return (
    <div className="border-t border-zinc-800 bg-zinc-950 px-4 py-3">
      {/* Image preview */}
      {preview && (
        <div className="mb-2 relative inline-block">
          <img
            src={preview.dataUrl}
            alt="preview"
            className="h-20 rounded-lg object-cover border border-zinc-700"
          />
          <button
            onClick={() => setPreview(null)}
            className="absolute -top-2 -right-2 w-5 h-5 bg-zinc-600 hover:bg-zinc-500 rounded-full flex items-center justify-center text-white text-xs"
          >
            ×
          </button>
        </div>
      )}

      <div className="flex items-end gap-3 bg-zinc-800 rounded-2xl px-4 py-2 border border-zinc-700 focus-within:border-zinc-500 transition-colors">
        {/* Paperclip */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={disabled}
          className="text-zinc-400 hover:text-zinc-200 transition-colors mb-1 flex-shrink-0"
          title="Attach image"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
          </svg>
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={autoResize}
          onKeyDown={handleKeyDown}
          disabled={disabled || sending}
          placeholder={disabled ? 'Connecting…' : placeholder}
          rows={1}
          className="flex-1 bg-transparent text-zinc-100 placeholder-zinc-500 text-sm resize-none focus:outline-none leading-relaxed py-1 min-h-[24px]"
          style={{ height: 'auto' }}
        />

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={!canSend}
          className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mb-0.5 transition-all ${
            canSend
              ? 'bg-white hover:bg-zinc-200 text-zinc-900'
              : 'bg-zinc-700 text-zinc-500 cursor-not-allowed'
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
      <p className="text-center text-xs text-zinc-700 mt-2">
        Press Enter to send · Shift+Enter for new line
      </p>
    </div>
  );
}
