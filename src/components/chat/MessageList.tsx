import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, AlertCircle, Loader2 } from 'lucide-react';
import type { ChatMessage } from '../../types';
import { ADMIN_USER_ID } from '../../lib/stream';

interface Props {
  messages: ChatMessage[];
  currentUserId: string;
  onImageClick: (url: string) => void;
  onReact?: (messageId: string, emoji: string) => void;
  typingUsers?: string[];
}

const QUICK_REACTIONS = ['❤️', '😂', '👍', '🔥', '😮'];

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
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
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
  if (status === 'sending') return <Loader2 className="w-3 h-3 text-zinc-500 animate-spin" />;
  if (status === 'error') return <AlertCircle className="w-3 h-3 text-red-400" />;
  if (status === 'sent') return <Check className="w-3 h-3 text-purple-400" />;
  return null;
}

function MessageBubble({
  msg,
  isOwn,
  isAdmin,
  grouped,
  onImageClick,
  onReact,
}: {
  msg: ChatMessage;
  isOwn: boolean;
  isAdmin: boolean;
  grouped: boolean;
  onImageClick: (url: string) => void;
  onReact?: (messageId: string, emoji: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  function copyText() {
    navigator.clipboard.writeText(msg.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  const initials = isAdmin ? 'K' : (msg.senderName || 'V').slice(0, 1).toUpperCase();
  const reactionEntries = Object.entries(msg.reactions ?? {}).filter(([, c]) => c > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={`flex gap-2.5 group ${isOwn ? 'flex-row-reverse' : 'flex-row'} ${grouped ? 'mt-1' : 'mt-4'}`}
    >
      {/* Avatar with Instagram-style gradient ring for Kunal */}
      <div className="flex-shrink-0 w-7 mt-auto">
        {!grouped && !isOwn && (
          <div className={`w-7 h-7 rounded-full p-[1.5px] ${
            isAdmin
              ? 'bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600'
              : 'bg-zinc-700'
          }`}>
            <div className="w-full h-full rounded-full bg-zinc-900 flex items-center justify-center text-[11px] font-bold text-white">
              {initials}
            </div>
          </div>
        )}
      </div>

      <div className={`relative flex flex-col max-w-[78%] sm:max-w-[68%] ${isOwn ? 'items-end' : 'items-start'}`}>
        {!grouped && !isOwn && (
          <span className="text-[11px] text-zinc-400 mb-1 ml-1 font-medium">
            {isAdmin ? 'Kunal' : msg.senderName}
          </span>
        )}

        <div className={`relative flex items-center gap-1.5 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}>
          {msg.text && (
            <div
              className={`px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap rounded-[22px] ${
                isOwn
                  ? 'bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 text-white shadow-md shadow-purple-950/30 rounded-br-md'
                  : 'bg-zinc-800/90 border border-white/10 text-zinc-100 rounded-bl-md'
              }`}
              style={{ wordBreak: 'break-word' }}
            >
              {msg.text}
            </div>
          )}

          {/* Hover actions: Reactions + Copy */}
          {msg.status !== 'sending' && (
            <div className="hidden group-hover:flex items-center gap-0.5 bg-zinc-900/95 border border-white/10 rounded-full px-1.5 py-0.5 shadow-xl backdrop-blur-md">
              {onReact &&
                QUICK_REACTIONS.map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => onReact(msg.id, emoji)}
                    className="hover:scale-125 transition-transform px-1 py-0.5 text-xs"
                    title={`React ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              {msg.text && (
                <button
                  onClick={copyText}
                  className="p-1 text-zinc-400 hover:text-white transition-colors"
                  title="Copy"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Image attachments */}
        {msg.attachments?.filter(a => a.type === 'image').map((att, i) => (
          <button
            key={i}
            onClick={() => onImageClick(att.url)}
            className="mt-1.5 rounded-2xl overflow-hidden border border-white/10 hover:opacity-95 transition-opacity shadow-lg"
          >
            <img
              src={att.url}
              alt="attachment"
              className="max-w-[260px] max-h-[300px] object-cover block"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          </button>
        ))}

        {/* Reactions pills */}
        {reactionEntries.length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {reactionEntries.map(([emoji, count]) => {
              const active = msg.ownReactions?.includes(emoji);
              return (
                <button
                  key={emoji}
                  onClick={() => onReact?.(msg.id, emoji)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                    active
                      ? 'bg-purple-500/20 border-purple-500/50 text-white'
                      : 'bg-zinc-900 border-white/10 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span>{emoji}</span>
                  {count > 1 && <span className="text-[10px]">{count}</span>}
                </button>
              );
            })}
          </div>
        )}

        {/* Timestamp & status */}
        <div className={`flex items-center gap-1 mt-1 px-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
          <span className="text-[10px] text-zinc-500">{formatMessageTime(msg.createdAt)}</span>
          {isOwn && <StatusIcon status={msg.status} />}
        </div>
      </div>
    </motion.div>
  );
}

function TypingBubble({ names }: { names: string[] }) {
  const label = names.length === 1 ? `${names[0]} is typing` : `${names.join(', ')} are typing`;
  return (
    <div className="flex gap-2.5 mt-4">
      <div className="w-7 h-7 rounded-full p-[1.5px] bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 flex-shrink-0">
        <div className="w-full h-full rounded-full bg-zinc-900 flex items-center justify-center text-[11px] font-bold text-white">K</div>
      </div>
      <div className="flex flex-col items-start">
        <div className="px-4 py-3 bg-zinc-800/90 border border-white/10 rounded-[22px] rounded-bl-md flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
        <span className="text-[10px] text-zinc-500 mt-1 ml-1">{label}…</span>
      </div>
    </div>
  );
}

export function MessageList({ messages, currentUserId, onImageClick, onReact, typingUsers = [] }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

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

        return (
          <div key={msg.id}>
            {showDate && (
              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px bg-white/10" />
                <span className="text-[11px] text-zinc-500 font-medium px-2">{formatDateLabel(msg.createdAt)}</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>
            )}
            <MessageBubble
              msg={msg}
              isOwn={isOwn}
              isAdmin={isAdmin}
              grouped={grouped && !showDate}
              onImageClick={onImageClick}
              onReact={onReact}
            />
          </div>
        );
      })}

      {typingUsers.length > 0 && <TypingBubble names={typingUsers} />}

      <div ref={bottomRef} />
    </div>
  );
}
