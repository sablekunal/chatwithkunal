import { useState, useEffect, useRef, useCallback } from 'react';
import type { StreamChat } from 'stream-chat';
import type { VisitorThread } from '../types';
import { parseStreamDate } from '../lib/stream';
import { playNotification } from '../lib/sound';

export function useVisitorThreads(client: StreamChat | null) {
  const [threads, setThreads] = useState<VisitorThread[]>([]);
  const [loading, setLoading] = useState(false);
  const listenerRef = useRef<(() => void) | null>(null);

  const loadThreads = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    try {
      const res = await (client as any).queryChannels(
        { type: 'messaging', members: { $in: ['kunal'] } },
        [{ last_message_at: -1 }],
        { limit: 50, watch: true, state: true }
      );
      const channels: any[] = (res as any).channels ?? res ?? [];

      const mapped: VisitorThread[] = channels.map((ch: any) => {
        const c = ch.channel ?? ch;
        const msgs = ch.messages ?? ch.state?.messages ?? [];
        const lastMsg = msgs[msgs.length - 1];
        const members = Object.values(c.members ?? {}) as any[];
        const visitor = members.find((m: any) => m.user_id !== 'kunal') ?? members[0];
        return {
          channelId: c.id ?? '',
          cid: c.cid ?? '',
          visitorName: visitor?.user?.name ?? visitor?.user_id ?? 'Visitor',
          lastMessage: lastMsg?.text ?? '',
          lastMessageAt: parseStreamDate(lastMsg?.created_at ?? c.last_message_at),
          unreadCount: c.unread_count ?? 0,
          online: visitor?.user?.online ?? false,
        };
      });

      setThreads(mapped);

      // Subscribe to all channels for new messages
      const handlers: Array<() => void> = channels.map((ch: any) => {
        const channel = ch.channel ? client.channel('messaging', ch.channel.id) : client.channel('messaging', ch.id);
        const handler = (event: any) => {
          if (event.type === 'message.new') {
            const senderId = event.message?.user?.id;
            if (senderId !== 'kunal') {
              playNotification();
              // Show browser notification
              if (Notification.permission === 'granted') {
                new Notification('New message from visitor', {
                  body: event.message?.text ?? 'Image',
                  icon: '/chatwithkunal/chat-logo.svg',
                });
              }
            }
            setThreads(prev => prev.map(t => {
              if (t.channelId === (channel as any).id) {
                return {
                  ...t,
                  lastMessage: event.message?.text ?? '',
                  lastMessageAt: parseStreamDate(event.message?.created_at),
                  unreadCount: senderId === 'kunal' ? t.unreadCount : t.unreadCount + 1,
                };
              }
              return t;
            }).sort((a, b) => b.lastMessageAt - a.lastMessageAt));
          }
        };
        channel.on(handler);
        return () => channel.off(handler);
      });

      listenerRef.current = () => handlers.forEach(fn => fn());
    } catch (e) {
      console.error('useVisitorThreads error', e);
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    loadThreads();
    return () => { if (listenerRef.current) listenerRef.current(); };
  }, [loadThreads]);

  function markRead(channelId: string) {
    setThreads(prev => prev.map(t => t.channelId === channelId ? { ...t, unreadCount: 0 } : t));
  }

  return { threads, loading, reload: loadThreads, markRead };
}
