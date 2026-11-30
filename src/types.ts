export type MessageSender = 'user' | 'admin';

export interface Message {
  id: string;
  conversation_id: string;
  sender: MessageSender;
  content: string;
  attachments?: string[];
  is_read: boolean;
  created_at: string;
}

export interface Conversation {
  id: string;
  code: string;
  client_name?: string;
  status: 'active' | 'archived' | 'blocked';
  last_message_preview?: string;
  last_message_at: string;
  unread_admin_count: number;
  unread_user_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminConfig {
  id: string;
  admin_name: string;
  is_online: boolean;
  status_text: string;
  avatar_url?: string;
  updated_at: string;
}

export type ViewState = 'landing' | 'chat' | 'admin';
