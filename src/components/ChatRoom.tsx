import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  ArrowLeft, 
  Copy, 
  Check, 
  Volume2, 
  VolumeX, 
  Download, 
  CheckCheck, 
  ShieldAlert,
  Sparkles,
  Lock
} from 'lucide-react';
import { Conversation, Message, AdminConfig } from '../types';
import { chatApi } from '../lib/supabase';
import { soundManager } from '../lib/sound';

interface ChatRoomProps {
  conversation: Conversation;
  onBack: () => void;
  onOpenInstallModal: () => void;
}

export const ChatRoom: React.FC<ChatRoomProps> = ({
  conversation,
  onBack,
  onOpenInstallModal,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [adminConfig, setAdminConfig] = useState<AdminConfig | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Load initial messages and setup real-time subscription
  useEffect(() => {
    // 1. Load messages
    chatApi.getMessages(conversation.id).then((data) => {
      setMessages(data);
      scrollToBottom();
      chatApi.markAsRead(conversation.id, 'user');
    });

    // 2. Fetch admin status
    chatApi.getAdminStatus().then(setAdminConfig);

    // 3. Realtime subscription
    const unsubscribe = chatApi.subscribe(
      conversation.id,
      (newMsg) => {
        setMessages((prev) => {
          // Prevent duplicates
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          
          // If message is from Kunal (admin), play chime
          if (newMsg.sender === 'admin') {
            soundManager.playIncoming();
            chatApi.markAsRead(conversation.id, 'user');
          }
          return [...prev, newMsg];
        });
        setTimeout(scrollToBottom, 50);
      },
      () => {
        chatApi.getAdminStatus().then(setAdminConfig);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [conversation.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isSending) return;

    setIsSending(true);
    setInputText('');

    try {
      soundManager.playOutgoing();
      const newMsg = await chatApi.sendMessage({
        conversationId: conversation.id,
        sender: 'user',
        content: text,
      });

      setMessages((prev) => {
        if (prev.some((m) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });
      setTimeout(scrollToBottom, 50);
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(conversation.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundManager.enabled = next;
  };

  const quickEmojis = ['👋', '👍', '🙏', '🚀', '❤️', '🔥'];

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-col h-screen max-h-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Header */}
      <header className="h-16 border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-md px-4 flex items-center justify-between z-20 flex-shrink-0">
        <div className="flex items-center space-x-3">
          <button
            onClick={onBack}
            className="p-2 -ml-1 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition"
            title="Leave chat"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Kunal Avatar */}
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 via-indigo-600 to-purple-600 flex items-center justify-center font-bold text-white shadow-md border border-indigo-400/30">
              K
            </div>
            <span
              className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-slate-900 ${
                adminConfig?.is_online !== false ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <h2 className="font-bold text-sm sm:text-base text-white leading-tight">
                {adminConfig?.admin_name || 'Kunal'}
              </h2>
              <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded-full font-medium">
                Admin
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-tight">
              {adminConfig?.is_online !== false
                ? adminConfig?.status_text || 'Active now'
                : 'Away • Replies soon'}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-2">
          {/* Conversation Code Chip */}
          <button
            onClick={copyCode}
            className="hidden sm:flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-xs font-mono text-indigo-300 border border-slate-700 transition"
            title="Copy chat code"
          >
            <span>Code: <strong>{conversation.code}</strong></span>
            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            className={`p-2 rounded-xl border transition ${
              soundEnabled
                ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-indigo-400" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Install App button */}
          <button
            onClick={onOpenInstallModal}
            className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition"
            title="Install App"
          >
            <Download className="w-4 h-4 text-indigo-400" />
          </button>
        </div>
      </header>

      {/* Code Bar for Mobile */}
      <div className="sm:hidden px-4 py-1.5 bg-slate-900 border-b border-slate-800/60 flex items-center justify-between text-xs">
        <span className="text-slate-400">
          Your Code: <strong className="font-mono text-indigo-300">{conversation.code}</strong>
        </span>
        <button
          onClick={copyCode}
          className="flex items-center space-x-1 text-indigo-400 hover:text-indigo-300 text-[11px]"
        >
          {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copiedCode ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      {/* Messages Scroll Area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {/* Security / Welcome Card */}
        <div className="max-w-md mx-auto my-3 p-4 rounded-2xl bg-indigo-950/20 border border-indigo-500/20 text-center space-y-2">
          <div className="w-8 h-8 rounded-full bg-indigo-600/30 text-indigo-300 flex items-center justify-center mx-auto">
            <Lock className="w-4 h-4" />
          </div>
          <h4 className="text-xs font-semibold text-indigo-200">
            End-to-End Direct Chat with Kunal
          </h4>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Messages are delivered directly to Kunal's admin panel. No other visitors can see this thread. Save your code <strong className="text-indigo-300 font-mono">{conversation.code}</strong> to resume anytime.
          </p>
        </div>

        {messages.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            <Sparkles className="w-6 h-6 mx-auto mb-2 text-indigo-400 animate-pulse" />
            <span>Say hello! Kunal will see your message instantly.</span>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-end space-x-2 animate-fade-in ${
                  isUser ? 'justify-end' : 'justify-start'
                }`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-[11px] font-bold text-white flex-shrink-0 mb-1">
                    K
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-md rounded-2xl px-4 py-2.5 shadow-md break-words ${
                    isUser
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-br-none'
                      : 'glass-panel bg-slate-900/90 text-slate-100 rounded-bl-none border border-slate-700/60'
                  }`}
                >
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  <div
                    className={`flex items-center justify-end space-x-1.5 mt-1 text-[10px] ${
                      isUser ? 'text-indigo-200' : 'text-slate-400'
                    }`}
                  >
                    <span>{formatTime(msg.created_at)}</span>
                    {isUser && (
                      <CheckCheck
                        className={`w-3.5 h-3.5 ${
                          msg.is_read ? 'text-emerald-300' : 'text-indigo-300'
                        }`}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* Input Bar */}
      <footer className="border-t border-slate-800/80 bg-slate-900/90 backdrop-blur-md p-3 sm:p-4 flex-shrink-0">
        {/* Quick Emojis */}
        <div className="flex items-center space-x-1.5 mb-2 overflow-x-auto pb-1">
          {quickEmojis.map((emoji) => (
            <button
              key={emoji}
              onClick={() => handleSend(emoji)}
              className="px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs transition"
            >
              {emoji}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-end space-x-2"
        >
          <div className="relative flex-1">
            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message to Kunal... (Enter to send)"
              className="w-full max-h-32 px-4 py-3 rounded-2xl glass-input text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={!inputText.trim() || isSending}
            className="p-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white shadow-lg shadow-indigo-500/25 transition flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </footer>
    </div>
  );
};
