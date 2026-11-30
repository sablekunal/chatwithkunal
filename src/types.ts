export interface ChatSession {
  id: string; // channel id e.g. 'chat_visitor123_sess1'
  title: string;
  createdAt: number;
  lastMessage?: string;
  lastMessageAt?: number;
  unreadCount?: number;
  visitorId?: string;
  visitorName?: string;
}

export interface ChatAttachment {
  type: 'image' | 'file';
  url: string;
  name?: string;
  size?: number;
}

export interface ChatMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  createdAt: string;
  attachments?: ChatAttachment[];
  isKunal: boolean;
}

export type AppMode = 'client' | 'developer';
