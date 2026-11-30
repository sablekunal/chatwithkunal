import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../../types';
import { ADMIN_USER_ID } from '../../lib/stream';

interface Props {
  messages: ChatMessage[];
  currentUserId: string;
  onImageClick: (url: string) => void;
  typingUsers?: string[];
}

function formatMessageTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

function needsDateSeparator(prev: ChatMessage | null, curr: ChatMessage): boolean {
  if (!prev) return true;
  return new Date(prev.createdAt).toDateString() !== new Date(curr.createdAt).toDateString();
}

function shouldGroupWithPrev(prev: ChatMessage | null, curr: ChatMessage): boolean {
  if (!prev) return false;
  if (prev.senderId !== curr.senderId) return false;
  return curr.createdAt - prev.createdAt < 60_000;
}

function StatusIcon({ status }: { status?: string }) {
  if (status === 'sending') return <span className="text-zinc-600 text-[10px]">◌</span>;
  if (status === 'error') return <span className="text-red-500 text-[10px]">!</span>;
  if (status === 'sent') return (
    <svg className="w-3 h-3 text-zinc-500" fill="currentColor" viewBox="0 0 16 16">
      <path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 0 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0z"/>
    </svg>
  );
  return null;
}

function MessageBubble({
  msg, isOwn, isAdmin, grouped, onImageClick
}: {
  msg: ChatMessage;
  isOwn: boolean;
  isAdmin: boolean;
  grouped: boolean;
  onImageClick: (url: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  function copyText() {
    navigator.clipboard.writeText(msg.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  const initials = isAdmin ? 'K' : (msg.senderName || 'V').slice(0, 1).toUpperCase();

  return (
    <div
      className={`flex gap-2.5 group ${isOwn ? 'flex-row-reverse' : 'flex-row'} ${grouped ? 'mt-0.5' : 'mt-4'}`}
    >
      <div className="flex-shrink-0 w-7 mt-auto">
        {!grouped && (
          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
            isAdmin
              ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-white'
              : 'bg-gradient-to-br from-zinc-500 to-zinc-700 text-zinc-200'
          }`}>
            {initials}
          </div>
        )}
      </div>

      <div className={`relative flex flex-col max-w-[75%] sm:max-w-[70%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {!grouped && !isOwn && (
          <span className="text-[11px] text-zinc-500 mb-1 ml-1">
            {isAdmin ? 'Kunal' : msg.senderName}
          </span>
        )}

        {msg.text && (
          <div className={`relative px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap rounded-2xl ${
            isOwn
              ? 'bg-white text-zinc-900 rounded-br-md'
              : 'bg-zinc-800 text-zinc-100 rounded-bl-md'
          } ${!grouped && !isOwn ? 'rounded-tl-sm' : ''} ${!grouped && isOwn ? 'rounded-tr-sm' : ''}`}
            style={{ wordBreak: 'break-word' }}
          >
            {msg.text}

            <button
              onClick={copyText}
              className={`absolute -top-2 ${isOwn ? '-left-7' : '-right-7'} hidden group-hover:flex items-center justify-center w-6 h-6 rounded-full bg-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-600 transition-colors`}
              title="Copy"
            >
              {copied
                ? <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7"/></svg>
                : <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
              }
            </button>
          </div>
        )}

        {msg.attachments?.filter(a => a.type === 'image').map((att, i) => (
          <button
            key={i}
            onClick={() => onImageClick(att.url)}
            className={`mt-1 rounded-2xl overflow-hidden border border-zinc-700/50 hover:opacity-90 transition-opacity ${!msg.text ? (isOwn ? 'rounded-br-md' : 'rounded-bl-md') : ''}`}
          >
            <img
              src={att.url}
              alt="attachment"
              className="max-w-[280px] max-h-[300px] object-cover block"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          </button>
        ))}

        <div className={`flex items-center gap-1 mt-0.5 px-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
          <span className="text-[10px] text-zinc-600">{formatMessageTime(msg.createdAt)}</span>
          {isOwn && <StatusIcon status={msg.status} />}
        </div>
      </div>
    </div>
  );
}

function TypingBubble({ names }: { names: string[] }) {
  const label = names.length === 1 ? `${names[0]} is typing` : `${names.join(', ')} are typing`;
  return (
    <div className="flex gap-2.5 mt-4">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">K</div>
      <div className="flex flex-col items-start">
        <div className="px-4 py-3 bg-zinc-800 rounded-2xl rounded-bl-md flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
        <span className="text-[10px] text-zinc-600 mt-0.5 ml-1">{label}…</span>
      </div>
    </div>
  );
}

export function MessageList({ messages, currentUserId, onImageClick, typingUsers = [] }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [animatedIds] = useState(() => new Set<string>());

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, typingUsers.length]);

  if (messages.length === 0 && typingUsers.length === 0) return null;

  return (
    <div className="flex flex-col px-4 pb-6 pt-4 md:px-6 max-w-3xl w-full mx-auto">
      {messages.map((msg, i) => {
        const prev = i > 0 ? messages[i - 1] : null;
        const isOwn = msg.senderId === currentUserId;
        const isAdmin = msg.senderId === ADMIN_USER_ID;
        const grouped = shouldGroupWithPrev(prev, msg);
        const showDate = needsDateSeparator(prev, msg);
        const isNew = !animatedIds.has(msg.id);
        if (isNew) animatedIds.add(msg.id);

        return (
          <div key={msg.id} className={isNew ? 'animate-msg-in' : ''}>
            {showDate && (
              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px bg-zinc-800" />
                <span className="text-[11px] text-zinc-500 font-medium px-2">{formatDateLabel(msg.createdAt)}</span>
                <div className="flex-1 h-px bg-zinc-800" />
              </div>
            )}
            <MessageBubble
              msg={msg}
              isOwn={isOwn}
              isAdmin={isAdmin}
              grouped={grouped && !showDate}
              onImageClick={onImageClick}
            />
          </div>
        );
      })}

      {typingUsers.length > 0 && <TypingBubble names={typingUsers} />}

      <div ref={bottomRef} />
    </div>
  );
}
