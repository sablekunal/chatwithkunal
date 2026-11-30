import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../../types';
import { ADMIN_USER_ID } from '../../lib/stream';

interface Props {
  messages: ChatMessage[];
  currentUserId: string;
  onImageClick: (url: string) => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function MessageBubble({ msg, isOwn, onImageClick }: {
  msg: ChatMessage;
  isOwn: boolean;
  onImageClick: (url: string) => void;
}) {
  const isAdmin = msg.senderId === ADMIN_USER_ID;
  const initials = (msg.senderName || 'U').slice(0, 1).toUpperCase();

  return (
    <div className={`flex gap-3 mb-5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-semibold mt-1 ${
        isAdmin ? 'bg-emerald-500 text-white' : 'bg-zinc-600 text-zinc-200'
      }`}>
        {isAdmin ? 'K' : initials}
      </div>

      <div className={`flex flex-col max-w-[75%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {/* Sender + time */}
        <div className={`flex items-center gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
          <span className="text-xs text-zinc-400 font-medium">
            {isAdmin ? 'Kunal' : (isOwn ? 'You' : msg.senderName)}
          </span>
          <span className="text-xs text-zinc-600">{formatTime(msg.createdAt)}</span>
          {msg.status === 'sending' && <span className="text-xs text-zinc-600">•</span>}
          {msg.status === 'error' && <span className="text-xs text-red-500">Failed</span>}
        </div>

        {/* Text bubble */}
        {msg.text && (
          <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
            isOwn
              ? 'bg-white text-zinc-900 rounded-br-sm'
              : 'bg-zinc-800 text-zinc-100 rounded-bl-sm'
          }`}>
            {msg.text}
          </div>
        )}

        {/* Image attachments */}
        {msg.attachments?.filter(a => a.type === 'image').map((att, i) => (
          <button
            key={i}
            onClick={() => onImageClick(att.url)}
            className="mt-1 rounded-xl overflow-hidden border border-zinc-700 hover:opacity-90 transition-opacity"
          >
            <img
              src={att.url}
              alt="attachment"
              className="max-w-xs max-h-60 object-cover"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function MessageList({ messages, currentUserId, onImageClick }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (messages.length === 0) return null;

  return (
    <div className="flex flex-col py-6 px-4 md:px-8">
      {messages.map(msg => (
        <MessageBubble
          key={msg.id}
          msg={msg}
          isOwn={msg.senderId === currentUserId}
          onImageClick={onImageClick}
        />
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
