-- ==============================================================================
-- Chat with Kunal - Supabase Realtime Database Schema
-- Run this in the Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)
-- ==============================================================================

-- 1. Create conversations / sessions table
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,
    client_name TEXT DEFAULT 'Visitor',
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'blocked')),
    last_message_preview TEXT DEFAULT 'Conversation started',
    last_message_at TIMESTAMPTZ DEFAULT now(),
    unread_admin_count INT DEFAULT 0,
    unread_user_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create messages table
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
    sender TEXT NOT NULL CHECK (sender IN ('user', 'admin')),
    content TEXT NOT NULL,
    attachments JSONB DEFAULT '[]'::jsonb,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Create admin status / configuration table
CREATE TABLE IF NOT EXISTS public.admin_config (
    id TEXT PRIMARY KEY DEFAULT 'kunal_status',
    admin_name TEXT DEFAULT 'Kunal',
    is_online BOOLEAN DEFAULT true,
    status_text TEXT DEFAULT 'Available for quick chat',
    avatar_url TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Seed initial admin config
INSERT INTO public.admin_config (id, admin_name, is_online, status_text)
VALUES ('kunal_status', 'Kunal', true, 'Available for real-time chat')
ON CONFLICT (id) DO NOTHING;

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_config ENABLE ROW LEVEL SECURITY;

-- 5. Create permissive policies for anonymous / user access
-- Anyone with the Anon Key can read/create/update conversations (filtered by code in application logic)
CREATE POLICY "Allow public read access to conversations"
    ON public.conversations FOR SELECT USING (true);

CREATE POLICY "Allow public insert to conversations"
    ON public.conversations FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public update to conversations"
    ON public.conversations FOR UPDATE USING (true);

-- Messages policies
CREATE POLICY "Allow public read access to messages"
    ON public.messages FOR SELECT USING (true);

CREATE POLICY "Allow public insert to messages"
    ON public.messages FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public update to messages"
    ON public.messages FOR UPDATE USING (true);

-- Admin config policies
CREATE POLICY "Allow public read access to admin_config"
    ON public.admin_config FOR SELECT USING (true);

CREATE POLICY "Allow public update to admin_config"
    ON public.admin_config FOR ALL USING (true);

-- 6. Enable Supabase Realtime for instant messaging
BEGIN;
  -- Drop publication if exists or ensure tables are included
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime FOR TABLE public.conversations, public.messages, public.admin_config;
COMMIT;

-- 7. Create auto-update timestamp trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER on_conversation_updated
    BEFORE UPDATE ON public.conversations
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Indexes for lightning fast queries
CREATE INDEX IF NOT EXISTS idx_conversations_code ON public.conversations(code);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON public.messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at ASC);
