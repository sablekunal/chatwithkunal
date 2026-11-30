// ─── Core Domain Types ──────────────────────────────────────────────────────

export type AppMode = 'client' | 'developer';

export interface VisitorIdentity {
  userId: string;   // e.g. "chat_user_abc123"
  displayName: string;
  createdAt: number; // ms timestamp
}

export interface ChatSession {
  id: string;        // also the Stream channel cid
  channelId: string; // Stream channel id (without type prefix)
  title: string;     // User-chosen or auto-generated
  createdAt: number;
  updatedAt: number;
  lastMessage?: string;
  unread?: number;
}

export interface ChatMessage {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  createdAt: number; // ms timestamp
  attachments?: MessageAttachment[];
  status?: 'sending' | 'sent' | 'error';
}

export interface MessageAttachment {
  type: 'image' | 'file';
  url: string;        // remote URL or base64 data URL
  name?: string;
  size?: number;
  thumbUrl?: string;
}

// ─── Visitor (for developer inbox) ─────────────────────────────────────────

export interface VisitorThread {
  channelId: string;
  cid: string;
  visitorName: string;
  lastMessage: string;
  lastMessageAt: number;
  unreadCount: number;
  online: boolean;
}
