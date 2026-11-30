export type AppRoute = 'user' | 'dev';

export interface UserIdentity {
  displayId: string;   // What the user typed, e.g. "alex99" or "4821"
  userId: string;      // Sanitized Stream userId, e.g. "u_alex99"
  createdAt: number;
}

export interface ChatThread {
  channelId: string;
  cid: string;
  title: string;
  lastMessage: string;
  lastMessageAt: number;
  unreadCount: number;
  online?: boolean;
}

export interface ChatMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  createdAt: number;
  attachments?: MessageAttachment[];
  reactions?: Record<string, number>; // e.g. { "❤️": 1 }
  ownReactions?: string[];
  status?: 'sending' | 'sent' | 'error';
}

export interface MessageAttachment {
  type: 'image' | 'file';
  url: string;
  name?: string;
  thumbUrl?: string;
}

export interface VisitorThread {
  channelId: string;
  cid: string;
  visitorId: string;
  visitorName: string;
  lastMessage: string;
  lastMessageAt: number;
  unreadCount: number;
  online: boolean;
}
