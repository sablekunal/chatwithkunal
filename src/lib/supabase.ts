import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Conversation, Message, AdminConfig } from '../types';

// Environment variables for Supabase
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  !supabaseUrl.includes('your-project-id') && 
  !supabaseAnonKey.includes('your-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Multi-tab local realtime sync fallback using BroadcastChannel
const broadcast = typeof window !== 'undefined' ? new BroadcastChannel('chatwithkunal_sync') : null;

// Local storage keys
const STORAGE_CONVERSATIONS_KEY = 'cwk_local_conversations';
const STORAGE_MESSAGES_KEY = 'cwk_local_messages';
const STORAGE_CONFIG_KEY = 'cwk_local_config';

function getLocalConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_CONVERSATIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalConversations(convs: Conversation[]) {
  localStorage.setItem(STORAGE_CONVERSATIONS_KEY, JSON.stringify(convs));
  broadcast?.postMessage({ type: 'CONVERSATIONS_UPDATED' });
}

function getLocalMessages(convId?: string): Message[] {
  try {
    const raw = localStorage.getItem(STORAGE_MESSAGES_KEY);
    const msgs: Message[] = raw ? JSON.parse(raw) : [];
    return convId ? msgs.filter((m) => m.conversation_id === convId) : msgs;
  } catch {
    return [];
  }
}

function saveLocalMessages(msgs: Message[]) {
  localStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(msgs));
  broadcast?.postMessage({ type: 'MESSAGES_UPDATED' });
}

export function getLocalAdminConfig(): AdminConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return {
    id: 'kunal_status',
    admin_name: 'Kunal',
    is_online: true,
    status_text: 'Available for real-time chat',
    updated_at: new Date().toISOString(),
  };
}

export function saveLocalAdminConfig(config: AdminConfig) {
  localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
  broadcast?.postMessage({ type: 'CONFIG_UPDATED', payload: config });
}

// ============================================================================
// Unified API layer (Supabase Realtime with automatic Local/Broadcast fallback)
// ============================================================================

export const chatApi = {
  // Find conversation by Code
  async getConversationByCode(code: string): Promise<Conversation | null> {
    const cleanCode = code.trim().toUpperCase();
    if (supabase) {
      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .eq('code', cleanCode)
        .maybeSingle();

      if (error) {
        console.error('Supabase getConversation error:', error);
        return null;
      }
      return data;
    } else {
      const convs = getLocalConversations();
      return convs.find((c) => c.code.toUpperCase() === cleanCode) || null;
    }
  },

  // Create a new conversation with code
  async createConversation(code: string, clientName: string = 'Visitor'): Promise<Conversation> {
    const cleanCode = code.trim().toUpperCase();
    const newConv: Conversation = {
      id: crypto.randomUUID(),
      code: cleanCode,
      client_name: clientName || `Visitor #${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'active',
      last_message_preview: 'Conversation initialized',
      last_message_at: new Date().toISOString(),
      unread_admin_count: 0,
      unread_user_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (supabase) {
      const { data, error } = await supabase
        .from('conversations')
        .insert([{
          id: newConv.id,
          code: newConv.code,
          client_name: newConv.client_name,
          status: newConv.status,
          last_message_preview: newConv.last_message_preview,
          last_message_at: newConv.last_message_at,
          unread_admin_count: 0,
          unread_user_count: 0,
        }])
        .select('*')
        .single();

      if (error) {
        console.error('Supabase createConversation error:', error);
        throw error;
      }
      return data;
    } else {
      const convs = getLocalConversations();
      // Remove any duplicate if existed
      const filtered = convs.filter((c) => c.code.toUpperCase() !== cleanCode);
      const updated = [newConv, ...filtered];
      saveLocalConversations(updated);

      // Add a friendly welcome message from Kunal to get started
      const welcomeMsg: Message = {
        id: crypto.randomUUID(),
        conversation_id: newConv.id,
        sender: 'admin',
        content: `Hi there! 👋 I am Kunal. Your private chat code is ${cleanCode}. How can I help you today?`,
        is_read: false,
        created_at: new Date().toISOString(),
      };
      const msgs = getLocalMessages();
      saveLocalMessages([...msgs, welcomeMsg]);

      return newConv;
    }
  },

  // Get all conversations (for Kunal's Admin panel)
  async getAllConversations(): Promise<Conversation[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('conversations')
        .select('*')
        .order('last_message_at', { ascending: false });

      if (error) {
        console.error('Supabase getAllConversations error:', error);
        return [];
      }
      return data || [];
    } else {
      const convs = getLocalConversations();
      return convs.sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime());
    }
  },

  // Get messages for a specific conversation
  async getMessages(conversationId: string): Promise<Message[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Supabase getMessages error:', error);
        return [];
      }
      return data || [];
    } else {
      const msgs = getLocalMessages(conversationId);
      return msgs.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }
  },

  // Send a new message
  async sendMessage(params: {
    conversationId: string;
    sender: 'user' | 'admin';
    content: string;
  }): Promise<Message> {
    const newMsg: Message = {
      id: crypto.randomUUID(),
      conversation_id: params.conversationId,
      sender: params.sender,
      content: params.content.trim(),
      is_read: false,
      created_at: new Date().toISOString(),
    };

    if (supabase) {
      const { data, error } = await supabase
        .from('messages')
        .insert([newMsg])
        .select('*')
        .single();

      if (error) throw error;

      // Update conversation last message timestamp & preview
      await supabase
        .from('conversations')
        .update({
          last_message_preview: params.content.slice(0, 80),
          last_message_at: new Date().toISOString(),
          unread_admin_count: params.sender === 'user' ? 1 : 0,
        })
        .eq('id', params.conversationId);

      return data;
    } else {
      const allMsgs = getLocalMessages();
      const updated = [...allMsgs, newMsg];
      saveLocalMessages(updated);

      // Update conversation preview
      const convs = getLocalConversations();
      const convIndex = convs.findIndex((c) => c.id === params.conversationId);
      if (convIndex !== -1) {
        convs[convIndex].last_message_preview = params.content.slice(0, 80);
        convs[convIndex].last_message_at = new Date().toISOString();
        if (params.sender === 'user') {
          convs[convIndex].unread_admin_count = (convs[convIndex].unread_admin_count || 0) + 1;
        } else {
          convs[convIndex].unread_user_count = (convs[convIndex].unread_user_count || 0) + 1;
        }
        saveLocalConversations(convs);
      }

      return newMsg;
    }
  },

  // Mark messages as read
  async markAsRead(conversationId: string, reader: 'admin' | 'user') {
    if (supabase) {
      const opposingSender = reader === 'admin' ? 'user' : 'admin';
      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', conversationId)
        .eq('sender', opposingSender);

      const resetObj = reader === 'admin' ? { unread_admin_count: 0 } : { unread_user_count: 0 };
      await supabase
        .from('conversations')
        .update(resetObj)
        .eq('id', conversationId);
    } else {
      const allMsgs = getLocalMessages();
      let changed = false;
      const updatedMsgs = allMsgs.map((m) => {
        if (m.conversation_id === conversationId && m.sender !== reader && !m.is_read) {
          changed = true;
          return { ...m, is_read: true };
        }
        return m;
      });
      if (changed) saveLocalMessages(updatedMsgs);

      const convs = getLocalConversations();
      const c = convs.find((item) => item.id === conversationId);
      if (c) {
        if (reader === 'admin') c.unread_admin_count = 0;
        else c.unread_user_count = 0;
        saveLocalConversations(convs);
      }
    }
  },

  // Fetch admin profile / presence
  async getAdminStatus(): Promise<AdminConfig> {
    if (supabase) {
      const { data, error } = await supabase
        .from('admin_config')
        .select('*')
        .eq('id', 'kunal_status')
        .maybeSingle();

      if (!error && data) return data;
    }
    return getLocalAdminConfig();
  },

  // Update admin presence
  async updateAdminStatus(status: Partial<AdminConfig>): Promise<AdminConfig> {
    const current = await this.getAdminStatus();
    const updated: AdminConfig = {
      ...current,
      ...status,
      updated_at: new Date().toISOString(),
    };

    if (supabase) {
      await supabase
        .from('admin_config')
        .upsert(updated);
    } else {
      saveLocalAdminConfig(updated);
    }
    return updated;
  },

  // Subscribe to real-time events
  subscribe(
    conversationId: string | null,
    onMessage: (msg: Message) => void,
    onConversationUpdate?: () => void
  ) {
    if (supabase) {
      // 1. Supabase Postgres Realtime Subscription
      const channel = supabase.channel(`realtime_${conversationId || 'global'}`);

      channel
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: conversationId ? `conversation_id=eq.${conversationId}` : undefined,
          },
          (payload) => {
            onMessage(payload.new as Message);
          }
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'conversations',
          },
          () => {
            onConversationUpdate?.();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } else {
      // 2. BroadcastChannel Subscription (multi-tab / multi-window instant sync)
      const handler = (event: MessageEvent) => {
        if (event.data?.type === 'MESSAGES_UPDATED') {
          if (conversationId) {
            const msgs = getLocalMessages(conversationId);
            const latest = msgs[msgs.length - 1];
            if (latest) onMessage(latest);
          }
        }
        if (event.data?.type === 'CONVERSATIONS_UPDATED') {
          onConversationUpdate?.();
        }
      };

      broadcast?.addEventListener('message', handler);

      // Storage event for other tabs
      const storageHandler = (e: StorageEvent) => {
        if (e.key === STORAGE_MESSAGES_KEY && conversationId) {
          const msgs = getLocalMessages(conversationId);
          const latest = msgs[msgs.length - 1];
          if (latest) onMessage(latest);
        }
        if (e.key === STORAGE_CONVERSATIONS_KEY) {
          onConversationUpdate?.();
        }
      };
      window.addEventListener('storage', storageHandler);

      return () => {
        broadcast?.removeEventListener('message', handler);
        window.removeEventListener('storage', storageHandler);
      };
    }
  },
};
