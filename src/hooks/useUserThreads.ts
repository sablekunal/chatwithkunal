import { useState, useEffect, useRef, useCallback } from 'react';
import type { StreamChat } from 'stream-chat';
import type { ChatThread } from '../types';
import { parseStreamDate } from '../lib/stream';
import { playMessageReceived } from '../lib/sound';

export function useUserThreads(client: StreamChat | null, userId: string | null) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [loading, setLoading] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  const loadThreads = useCallback(async () => {
    if (!client || !userId) {
      setThreads([]);
      return;
    }
    cleanupRef.current?.();
    cleanupRef.current = null;
    setLoading(true);

    try {
      const res = await (client as any).queryChannels(
        { type: 'messaging', members: { $in: [userId] } },
        [{ last_message_at: -1 }],
        { limit: 50, watch: true, state: true }
      );
      const channels: any[] = (res as any).channels ?? res ?? [];

      const mapped: ChatThread[] = channels.map((ch: any) => {
        const c = ch.channel ?? ch;
        const msgs = ch.messages ?? ch.state?.messages ?? [];
        const lastMsg = msgs[msgs.length - 1];
        const title = c.name || lastMsg?.text?.slice(0, 32) || 'Chat with Kunal';
        return {
          channelId: c.id ?? '',
          cid: c.cid ?? '',
          title,
          lastMessage: lastMsg?.text ?? (lastMsg?.attachments?.length ? '📷 Photo' : ''),
          lastMessageAt: parseStreamDate(lastMsg?.created_at ?? c.last_message_at ?? c.created_at),
          unreadCount: c.unread_count ?? 0,
        };
      });

      setThreads(mapped);

      const handleUpdate = (channelId: string, msg: any) => {
        const senderId = msg?.user?.id;
        const preview = msg?.text || (msg?.attachments?.length ? '📷 Photo' : '');
        if (senderId && senderId !== userId) {
          playMessageReceived();
        }
        setThreads(prev => {
          const exists = prev.some(t => t.channelId === channelId);
          if (!exists) return prev;
          return prev
            .map(t =>
              t.channelId === channelId
                ? {
                    ...t,
                    lastMessage: preview,
                    lastMessageAt: parseStreamDate(msg?.created_at),
                    unreadCount: senderId === userId ? t.unreadCount : t.unreadCount + 1,
                  }
                : t
            )
            .sort((a, b) => b.lastMessageAt - a.lastMessageAt);
        });
      };

      const handlers = channels.map((ch: any) => {
        const chId = ch.channel?.id ?? ch.id;
        const channel = client.channel('messaging', chId);
        const handler = (event: any) => {
          if (event.type === 'message.new') {
            handleUpdate(chId, event.message);
          }
        };
        channel.on(handler);
        return () => channel.off(handler);
      });

      cleanupRef.current = () => handlers.forEach(fn => fn());
    } catch (e) {
      console.error('useUserThreads error', e);
    } finally {
      setLoading(false);
    }
  }, [client, userId]);

  useEffect(() => {
    loadThreads();
    return () => { cleanupRef.current?.(); };
  }, [loadThreads]);

  function addLocalThread(thread: ChatThread) {
    setThreads(prev => [thread, ...prev.filter(t => t.channelId !== thread.channelId)]);
  }

  function markRead(channelId: string) {
    setThreads(prev => prev.map(t => (t.channelId === channelId ? { ...t, unreadCount: 0 } : t)));
  }

  return { threads, loading, reload: loadThreads, addLocalThread, markRead };
}
