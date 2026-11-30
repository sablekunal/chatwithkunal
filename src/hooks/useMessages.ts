import { useState, useEffect, useRef, useCallback } from 'react';
import type { StreamChat, Channel } from 'stream-chat';
import type { ChatMessage } from '../types';
import { parseStreamDate } from '../lib/stream';
import { playMessageReceived } from '../lib/sound';

function normalizeMessage(raw: any): ChatMessage {
  return {
    id: raw.id ?? String(Math.random()),
    text: raw.text ?? '',
    senderId: raw.user?.id ?? '',
    senderName: raw.user?.name ?? raw.user?.id ?? 'Unknown',
    createdAt: parseStreamDate(raw.created_at),
    attachments: (raw.attachments ?? []).map((a: any) => ({
      type: a.type === 'image' ? 'image' : 'file',
      url: a.image_url ?? a.asset_url ?? a.url ?? '',
      name: a.title ?? a.name ?? '',
      thumbUrl: a.thumb_url ?? a.image_url ?? '',
    })),
    status: 'sent',
  };
}

export function useMessages(client: StreamChat | null, channelId: string | null, channelType = 'messaging') {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const channelRef = useRef<Channel | null>(null);
  const listenerRef = useRef<(() => void) | null>(null);

  const loadChannel = useCallback(async () => {
    if (!client || !channelId) {
      setMessages([]);
      return;
    }

    // Cleanup old listener
    if (listenerRef.current) { listenerRef.current(); listenerRef.current = null; }
    channelRef.current = null;

    setLoading(true);
    try {
      const ch = client.channel(channelType, channelId);
      await ch.watch();
      channelRef.current = ch;

      // Load existing messages
      const history = ((ch.state as any)?.messages ?? []).map(normalizeMessage);
      setMessages(history);

      // Real-time listener
      const handler = (event: any) => {
        if (event.type === 'message.new') {
          const msg = normalizeMessage(event.message ?? event);
          setMessages(prev => {
            if (prev.some(m => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          // Play chime only for incoming (not own) messages
          if (event.message?.user?.id !== client.userID) {
            playMessageReceived();
          }
        }
        if (event.type === 'message.updated') {
          const msg = normalizeMessage(event.message ?? event);
          setMessages(prev => prev.map(m => m.id === msg.id ? msg : m));
        }
        if (event.type === 'message.deleted') {
          setMessages(prev => prev.filter(m => m.id !== event.message?.id));
        }
      };

      ch.on(handler);
      listenerRef.current = () => ch.off(handler);
    } catch (e) {
      console.error('useMessages: channel load error', e);
    } finally {
      setLoading(false);
    }
  }, [client, channelId, channelType]);

  useEffect(() => {
    loadChannel();
    return () => { if (listenerRef.current) listenerRef.current(); };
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
      attachments: attachments.map(a => ({ type: 'image', url: a.asset_url })),
      status: 'sending',
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const payload: any = { text };
      if (attachments.length > 0) payload.attachments = attachments;
      const res = await channelRef.current.sendMessage({ message: payload });
      const sent = normalizeMessage(res.message);
      sent.status = 'sent';
      setMessages(prev => prev.map(m => m.id === tempId ? sent : m));
    } catch (e) {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'error' } : m));
      console.error('sendMessage error', e);
    }
  }

  return { messages, loading, sendMessage, channel: channelRef.current };
}
