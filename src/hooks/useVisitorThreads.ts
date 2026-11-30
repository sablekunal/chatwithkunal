import { useState, useEffect, useRef, useCallback } from 'react';
import type { StreamChat } from 'stream-chat';
import type { VisitorThread } from '../types';
import { parseStreamDate } from '../lib/stream';
import { playNotification } from '../lib/sound';
import { showToast } from '../components/shared/ToastContainer';

export function useVisitorThreads(client: StreamChat | null) {
  const [threads, setThreads] = useState<VisitorThread[]>([]);
  const [loading, setLoading] = useState(false);
  const listenerRef = useRef<(() => void) | null>(null);

  const loadThreads = useCallback(async () => {
    if (!client) return;
    listenerRef.current?.();
    listenerRef.current = null;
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
        const rawMembers = ch.members ?? ch.state?.members ?? c.members ?? {};
        const members = Array.isArray(rawMembers) ? rawMembers : Object.values(rawMembers) as any[];
        const visitor = members.find((m: any) => (m.user_id ?? m.user?.id) !== 'kunal') ?? members[0];
        return {
          channelId: c.id ?? '',
          cid: c.cid ?? '',
          visitorId: visitor?.user_id ?? visitor?.user?.id ?? '',
          visitorName: visitor?.user?.name ?? visitor?.user_id ?? 'Visitor',
          lastMessage: lastMsg?.text ?? (lastMsg?.attachments?.length ? '📷 Photo' : ''),
          lastMessageAt: parseStreamDate(lastMsg?.created_at ?? c.last_message_at ?? c.created_at),
          unreadCount: c.unread_count ?? 0,
          online: visitor?.user?.online ?? false,
        };
      });

      setThreads(mapped);

      const handleIncoming = (channelId: string, msg: any, senderName?: string) => {
        const senderId = msg?.user?.id;
        const preview = msg?.text || (msg?.attachments?.length ? '📷 Image' : '');
        if (senderId && senderId !== 'kunal') {
          playNotification();
          showToast(`New message from ${senderName || 'Visitor'}`, 'info');
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`New message from ${senderName || 'Visitor'}`, {
              body: preview || 'New message',
              icon: '/chatwithkunal/chat-logo.svg',
            });
          }
        }
        setThreads(prev => {
          const exists = prev.some(t => t.channelId === channelId);
          if (!exists) {
            const newThread: VisitorThread = {
              channelId,
              cid: `messaging:${channelId}`,
              visitorId: senderId || '',
              visitorName: senderName || msg?.user?.name || senderId || 'Visitor',
              lastMessage: preview,
              lastMessageAt: parseStreamDate(msg?.created_at),
              unreadCount: senderId === 'kunal' ? 0 : 1,
              online: true,
            };
            return [newThread, ...prev];
          }
          return prev.map(t => {
            if (t.channelId === channelId) {
              return {
                ...t,
                lastMessage: preview,
                lastMessageAt: parseStreamDate(msg?.created_at),
                unreadCount: senderId === 'kunal' ? t.unreadCount : t.unreadCount + 1,
              };
            }
            return t;
          }).sort((a, b) => b.lastMessageAt - a.lastMessageAt);
        });
      };

      // Subscribe to existing channels
      const handlers: Array<() => void> = channels.map((ch: any) => {
        const chId = ch.channel?.id ?? ch.id;
        const channel = client.channel('messaging', chId);
        const handler = (event: any) => {
          if (event.type === 'message.new') {
            handleIncoming(chId, event.message, event.message?.user?.name);
          }
        };
        channel.on(handler);
        return () => channel.off(handler);
      });

      // Also listen for brand-new channels / notifications at client level
      const clientNewMsg = (event: any) => {
        const chId = event.channel_id ?? event.channel?.id;
        if (chId) {
          handleIncoming(chId, event.message, event.message?.user?.name);
        }
      };
      const clientAdded = () => {
        // Reload to watch newly created channel
        loadThreads();
      };

      (client as any).on('notification.message_new', clientNewMsg);
      (client as any).on('notification.added_to_channel', clientAdded);

      listenerRef.current = () => {
        handlers.forEach(fn => fn());
        (client as any).off('notification.message_new', clientNewMsg);
        (client as any).off('notification.added_to_channel', clientAdded);
      };
    } catch (e) {
      console.error('useVisitorThreads error', e);
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    loadThreads();
    return () => { listenerRef.current?.(); };
  }, [loadThreads]);

  function markRead(channelId: string) {
    setThreads(prev => prev.map(t => t.channelId === channelId ? { ...t, unreadCount: 0 } : t));
  }

  return { threads, loading, reload: loadThreads, markRead };
}
