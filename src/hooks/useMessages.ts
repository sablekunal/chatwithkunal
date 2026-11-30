import { useState, useEffect, useRef, useCallback } from 'react';
import type { StreamChat, Channel } from 'stream-chat';
import type { ChatMessage } from '../types';
import { parseStreamDate } from '../lib/stream';
import { playMessageReceived, playMessageSent } from '../lib/sound';

function normalizeMessage(raw: any, currentUserId?: string): ChatMessage {
  const counts: Record<string, number> = {};
  if (raw.reaction_counts) {
    Object.entries(raw.reaction_counts).forEach(([k, v]) => {
      if (typeof v === 'number' && v > 0) counts[k] = v;
    });
  }
  const ownReactions: string[] = [];
  if (Array.isArray(raw.own_reactions)) {
    raw.own_reactions.forEach((r: any) => {
      if (r.type) ownReactions.push(r.type);
    });
  } else if (Array.isArray(raw.latest_reactions) && currentUserId) {
    raw.latest_reactions.forEach((r: any) => {
      if (r.user_id === currentUserId && r.type) ownReactions.push(r.type);
    });
  }

  return {
    id: raw.id ?? String(Math.random()),
    text: raw.text ?? '',
    senderId: raw.user?.id ?? '',
    senderName: raw.user?.name ?? raw.user?.id ?? 'Unknown',
    createdAt: parseStreamDate(raw.created_at ?? raw.createdAt),
    attachments: (raw.attachments ?? []).map((a: any) => ({
      type: a.type === 'image' ? 'image' as const : 'file' as const,
      url: a.image_url ?? a.asset_url ?? a.url ?? '',
      name: a.title ?? a.name ?? '',
      thumbUrl: a.thumb_url ?? a.image_url ?? '',
    })),
    reactions: counts,
    ownReactions,
    status: 'sent' as const,
  };
}

export function useMessages(client: StreamChat | null, channelId: string | null, channelType = 'messaging') {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const channelRef = useRef<Channel | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const loadChannel = useCallback(async () => {
    if (!client || !channelId) {
      setMessages([]);
      setTypingUsers([]);
      return;
    }

    cleanupRef.current?.();
    cleanupRef.current = null;
    channelRef.current = null;

    setLoading(true);
    setMessages([]);
    setTypingUsers([]);

    try {
      const ch = client.channel(channelType, channelId);
      await ch.watch();
      channelRef.current = ch;

      try { await ch.markRead(); } catch {}

      const history = ((ch.state as any)?.messages ?? []).map((m: any) => normalizeMessage(m, client.userID));
      setMessages(history);

      const onNewMessage = (event: any) => {
        const msg = normalizeMessage(event.message ?? event, client.userID);
        setMessages(prev => {
          if (prev.some(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        if (event.message?.user?.id !== client.userID) {
          playMessageReceived();
          try { ch.markRead(); } catch {}
        }
      };

      const onMessageUpdated = (event: any) => {
        const msg = normalizeMessage(event.message ?? event, client.userID);
        setMessages(prev => prev.map(m => m.id === msg.id ? msg : m));
      };

      const onMessageDeleted = (event: any) => {
        setMessages(prev => prev.filter(m => m.id !== event.message?.id));
      };

      const onReaction = (event: any) => {
        if (event.message) {
          const msg = normalizeMessage(event.message, client.userID);
          setMessages(prev => prev.map(m => m.id === msg.id ? msg : m));
        }
      };

      const onTypingStart = (event: any) => {
        const uid = event.user?.id;
        const name = event.user?.name ?? uid;
        if (uid && uid !== client.userID) {
          setTypingUsers(prev => prev.includes(name) ? prev : [...prev, name]);
        }
      };

      const onTypingStop = (event: any) => {
        const uid = event.user?.id;
        const name = event.user?.name ?? uid;
        setTypingUsers(prev => prev.filter(n => n !== name));
      };

      ch.on('message.new', onNewMessage);
      ch.on('message.updated', onMessageUpdated);
      ch.on('message.deleted', onMessageDeleted);
      ch.on('reaction.new', onReaction);
      ch.on('reaction.deleted', onReaction);
      ch.on('typing.start', onTypingStart);
      ch.on('typing.stop', onTypingStop);

      cleanupRef.current = () => {
        ch.off('message.new', onNewMessage);
        ch.off('message.updated', onMessageUpdated);
        ch.off('message.deleted', onMessageDeleted);
        ch.off('reaction.new', onReaction);
        ch.off('reaction.deleted', onReaction);
        ch.off('typing.start', onTypingStart);
        ch.off('typing.stop', onTypingStop);
        try { ch.stopWatching(); } catch {}
      };
    } catch (e) {
      console.error('useMessages: channel load error', e);
    } finally {
      setLoading(false);
    }
  }, [client, channelId, channelType]);

  useEffect(() => {
    loadChannel();
    return () => { cleanupRef.current?.(); };
  }, [loadChannel]);

  async function sendMessage(text: string, attachments: any[] = []) {
    if (!channelRef.current) return;

    const tempId = `temp_${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      text,
      senderId: client!.userID!,
      senderName: client!.user?.name ?? 'You',
      createdAt: Date.now(),
      attachments: attachments.map(a => ({ type: 'image' as const, url: a.asset_url })),
      status: 'sending',
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const payload: any = { text };
      if (attachments.length > 0) payload.attachments = attachments;
      const res = await channelRef.current.sendMessage({ message: payload });
      const sent = normalizeMessage(res.message, client?.userID);
      sent.status = 'sent';
      setMessages(prev => prev.map(m => m.id === tempId ? sent : m));
      playMessageSent();
    } catch (e) {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'error' } : m));
      console.error('sendMessage error', e);
    }
  }

  async function toggleReaction(messageId: string, emoji: string) {
    if (!channelRef.current) return;
    const msg = messages.find(m => m.id === messageId);
    const hasOwn = msg?.ownReactions?.includes(emoji);
    try {
      if (hasOwn) {
        await (channelRef.current as any).deleteReaction({ id: messageId, type: emoji });
      } else {
        await (channelRef.current as any).sendReaction({ id: messageId, type: emoji });
      }
    } catch (e) {
      console.error('reaction error', e);
    }
  }

  async function sendTypingStart() {
    try { await channelRef.current?.keystroke(); } catch {}
  }

  async function sendTypingStop() {
    try { await channelRef.current?.stopTyping(); } catch {}
  }

  return { messages, loading, typingUsers, sendMessage, toggleReaction, sendTypingStart, sendTypingStop };
}
