import { StreamChat, Channel } from 'stream-chat';
import { ChatAttachment, ChatSession } from '../types';

export const STREAM_API_KEY = '588xjrnez89c';
export const STREAM_API_SECRET = '986v2rvsewugtn8gk4h53caycntp3jvxjfguqfqx7yquncgkfcsg6vxdu46sjwzm';
export const KUNAL_USER_ID = 'kunal';
export const KUNAL_NAME = 'Kunal';

// Helper to safely parse Stream Chat timestamps (including nanosecond numbers, ISO strings, etc.)
export function parseStreamDate(rawDate: unknown): string {
  if (!rawDate) return new Date().toISOString();
  if (rawDate instanceof Date) {
    return isNaN(rawDate.getTime()) ? new Date().toISOString() : rawDate.toISOString();
  }
  if (typeof rawDate === 'number') {
    const ms = rawDate > 1e14 ? Math.floor(rawDate / 1e6) : rawDate;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  if (typeof rawDate === 'string') {
    if (/^\d+$/.test(rawDate)) {
      const num = Number(rawDate);
      const ms = num > 1e14 ? Math.floor(num / 1e6) : num;
      const d = new Date(ms);
      return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
    }
    const d = new Date(rawDate);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  return new Date().toISOString();
}

export function parseStreamTimestamp(rawDate: unknown): number {
  if (!rawDate) return Date.now();
  if (rawDate instanceof Date) {
    return isNaN(rawDate.getTime()) ? Date.now() : rawDate.getTime();
  }
  if (typeof rawDate === 'number') {
    return rawDate > 1e14 ? Math.floor(rawDate / 1e6) : rawDate;
  }
  if (typeof rawDate === 'string') {
    if (/^\d+$/.test(rawDate)) {
      const num = Number(rawDate);
      return num > 1e14 ? Math.floor(num / 1e6) : num;
    }
    const d = new Date(rawDate);
    return isNaN(d.getTime()) ? Date.now() : d.getTime();
  }
  return Date.now();
}

// Browser-compatible JWT generator using Web Crypto API
export async function createStreamToken(apiSecret: string, userId: string): Promise<string> {
  const enc = new TextEncoder();
  const b64Url = (str: string) => {
    return btoa(str).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  };

  const header = b64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64Url(JSON.stringify({ user_id: userId }));
  const data = `${header}.${payload}`;

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(apiSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(data));
  const sigArray = Array.from(new Uint8Array(signature));
  const sigBase64 = btoa(String.fromCharCode(...sigArray))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${data}.${sigBase64}`;
}

class StreamService {
  private client: StreamChat | null = null;
  private currentUserId: string | null = null;

  getClient(): StreamChat {
    if (!this.client) {
      this.client = StreamChat.getInstance(STREAM_API_KEY);
    }
    return this.client;
  }

  // Initialize and connect user
  async connectUser(userId: string, name: string, isDeveloper = false) {
    const client = this.getClient();

    if (this.currentUserId === userId && client.user) {
      return client.user;
    }

    if (client.user) {
      await client.disconnectUser();
    }

    const token = await createStreamToken(STREAM_API_SECRET, userId);
    this.currentUserId = userId;

    await client.connectUser(
      {
        id: userId,
        name: name,
        image: isDeveloper
          ? 'https://api.dicebear.com/7.x/bottts/svg?seed=kunal&backgroundColor=4f46e5'
          : `https://api.dicebear.com/7.x/avataaars/svg?seed=${userId}`,
      },
      token
    );

    return client.user;
  }

  async disconnect() {
    if (this.client) {
      await this.client.disconnectUser();
      this.currentUserId = null;
    }
  }

  // Create or get a 1-on-1 channel with Kunal
  async getOrCreateSessionChannel(
    channelId: string,
    title: string,
    visitorId: string,
    visitorName: string
  ): Promise<Channel> {
    const client = this.getClient();
    const cleanId = channelId.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();

    // Channel members: always includes Kunal and the visitor
    const members = [KUNAL_USER_ID, visitorId];

    const channel = client.channel('messaging', cleanId, {
      name: title,
      members: members,
      created_by_id: visitorId,
      custom_title: title,
      visitor_id: visitorId,
      visitor_name: visitorName,
    } as any);

    await channel.watch();
    return channel;
  }

  // Send a message with text & optional image attachments
  async sendMessage(channel: Channel, text: string, attachments: ChatAttachment[] = []) {
    const streamAttachments = attachments.map((att) => ({
      type: att.type,
      asset_url: att.url,
      thumb_url: att.url,
      title: att.name || 'image',
    }));

    const response = await (channel as any).sendMessage({
      message: {
        text: text.trim(),
        attachments: streamAttachments.length > 0 ? streamAttachments : undefined,
      },
    });

    return response.message;
  }

  // Query channels for Kunal's developer panel (all visitor sessions)
  async queryAllVisitorChannels(): Promise<ChatSession[]> {
    const client = this.getClient();
    if (!client.user) return [];

    const filter = {
      type: 'messaging',
      members: { $in: [KUNAL_USER_ID] },
    };

    const sort = [{ last_message_at: -1 as const }];

    const res = await (client as any).queryChannels(filter, sort);
    const channelsList: any[] = res.channels || res || [];

    return channelsList.map((ch: any) => {
      const data = ch.data as Record<string, unknown> | undefined;
      const membersList = Object.values(ch.state?.members || {}) as any[];
      const otherMember = membersList.find((m) => m.user?.id !== KUNAL_USER_ID);
      const messagesList = (ch.state?.messages || []) as any[];
      const lastMsg = messagesList[messagesList.length - 1];

      return {
        id: ch.id || '',
        title:
          (data?.custom_title as string) ||
          (data?.name as string) ||
          otherMember?.user?.name ||
          'Visitor Chat',
        createdAt: parseStreamTimestamp(ch.data?.created_at),
        lastMessage:
          lastMsg?.text || (lastMsg?.attachments?.length ? '📷 [Image]' : 'Conversation started'),
        lastMessageAt: parseStreamTimestamp(lastMsg?.created_at),
        unreadCount: typeof ch.countUnread === 'function' ? ch.countUnread() : 0,
        visitorId: otherMember?.user?.id || (data?.visitor_id as string) || 'visitor',
        visitorName: otherMember?.user?.name || (data?.visitor_name as string) || 'Visitor',
      };
    });
  }
}

export const streamService = new StreamService();
