import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  Search, 
  Send, 
  Volume2, 
  VolumeX, 
  LogOut, 
  Check, 
  Copy, 
  CheckCheck, 
  Bell, 
  Sparkles, 
  RefreshCw,
  Trash2,
  Download,
  Activity,
  ArrowLeft
} from 'lucide-react';
import { Conversation, Message, AdminConfig } from '../types';
import { chatApi } from '../lib/supabase';
import { soundManager } from '../lib/sound';

interface AdminPanelProps {
  onLogout: () => void;
  onOpenInstallModal: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onLogout, onOpenInstallModal }) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [adminConfig, setAdminConfig] = useState<AdminConfig>({
    id: 'kunal_status',
    admin_name: 'Kunal',
    is_online: true,
    status_text: 'Available for real-time chat',
    updated_at: new Date().toISOString(),
  });
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [notificationToast, setNotificationToast] = useState<{ title: string; body: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Load conversations and admin presence
  const loadConversations = async () => {
    try {
      const data = await chatApi.getAllConversations();
      setConversations(data);
    } catch (err) {
      console.error('Error loading conversations:', err);
    }
  };

  useEffect(() => {
    loadConversations();
    chatApi.getAdminStatus().then(setAdminConfig);

    // Global real-time listener for incoming visitor messages
    const unsubscribe = chatApi.subscribe(
      null, // listen to all messages
      (newMsg) => {
        // If message is from a visitor
        if (newMsg.sender === 'user') {
          soundManager.playAlert();
          
          // Show toast alert
          setNotificationToast({
            title: 'New Visitor Message!',
            body: newMsg.content.slice(0, 60),
          });
          setTimeout(() => setNotificationToast(null), 4000);

          // Update active thread if open
          if (selectedConv && newMsg.conversation_id === selectedConv.id) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
            chatApi.markAsRead(selectedConv.id, 'admin');
            setTimeout(scrollToBottom, 50);
          }
          loadConversations();
        }
      },
      () => {
        loadConversations();
      }
    );

    return () => {
      unsubscribe();
    };
  }, [selectedConv]);

  // Load messages when selecting a conversation
  useEffect(() => {
    if (!selectedConv) {
      setMessages([]);
      return;
    }

    chatApi.getMessages(selectedConv.id).then((msgs) => {
      setMessages(msgs);
      setTimeout(scrollToBottom, 50);
      chatApi.markAsRead(selectedConv.id, 'admin');
      // Update local unread counter in list
      setConversations((prev) =>
        prev.map((c) => (c.id === selectedConv.id ? { ...c, unread_admin_count: 0 } : c))
      );
    });
  }, [selectedConv]);

  const handleSendReply = async (textToSend?: string) => {
    if (!selectedConv) return;
    const content = (textToSend || replyText).trim();
    if (!content || isSending) return;

    setIsSending(true);
    setReplyText('');

    try {
      soundManager.playOutgoing();
      const newMsg = await chatApi.sendMessage({
        conversationId: selectedConv.id,
        sender: 'admin',
        content,
      });

      setMessages((prev) => {
        if (prev.some((m) => m.id === newMsg.id)) return prev;
        return [...prev, newMsg];
      });

      // Update conversations list preview
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedConv.id
            ? { ...c, last_message_preview: content.slice(0, 80), last_message_at: new Date().toISOString() }
            : c
        )
      );

      setTimeout(scrollToBottom, 50);
    } catch (err) {
      console.error('Failed to send reply:', err);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  };

  const toggleOnlineStatus = async () => {
    const nextState = !adminConfig.is_online;
    const updated = await chatApi.updateAdminStatus({
      is_online: nextState,
      status_text: nextState ? 'Available for real-time chat' : 'Away • Will reply shortly',
    });
    setAdminConfig(updated);
  };

  const copyActiveCode = () => {
    if (!selectedConv) return;
    navigator.clipboard.writeText(selectedConv.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const filteredConversations = conversations.filter(
    (c) =>
      c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.client_name && c.client_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (c.last_message_preview && c.last_message_preview.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const cannedReplies = [
    'Hey! Thanks for reaching out. How can I help you today?',
    'Checking this for you right now, one moment!',
    'Got your message! I will review and reply shortly.',
    'All set! Let me know if you need anything else.',
  ];

  const totalUnread = conversations.reduce((acc, c) => acc + (c.unread_admin_count || 0), 0);

  return (
    <div className="flex h-screen max-h-screen bg-slate-950 text-slate-100 overflow-hidden relative">
      {/* Toast Alert */}
      {notificationToast && (
        <div className="absolute top-4 right-4 z-50 flex items-center space-x-3 p-4 rounded-2xl bg-indigo-600/95 border border-indigo-400/40 text-white shadow-2xl shadow-indigo-600/40 animate-slide-up max-w-sm">
          <Bell className="w-5 h-5 flex-shrink-0 animate-bounce" />
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold">{notificationToast.title}</h4>
            <p className="text-xs text-indigo-100 truncate">{notificationToast.body}</p>
          </div>
        </div>
      )}

      {/* Left Sidebar: Conversations Directory */}
      <aside
        className={`w-full md:w-80 lg:w-96 border-r border-slate-800 bg-slate-900/90 flex flex-col z-10 flex-shrink-0 transition-all ${
          selectedConv ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Admin Header */}
        <div className="p-4 border-b border-slate-800/80 bg-slate-900 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-white shadow-md">
              K
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-bold text-sm text-white">Kunal's Admin Hub</span>
                {totalUnread > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {totalUnread}
                  </span>
                )}
              </div>
              {/* Online toggle */}
              <button
                onClick={toggleOnlineStatus}
                className="flex items-center space-x-1.5 text-[11px] text-slate-400 hover:text-white mt-0.5"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    adminConfig.is_online ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span>{adminConfig.is_online ? 'Status: Online' : 'Status: Away'}</span>
                <span className="text-[10px] text-indigo-400 underline ml-1">Change</span>
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                soundManager.enabled = next;
                if (next) soundManager.playIncoming();
              }}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              title={soundEnabled ? 'Sound active (click to mute)' : 'Sound muted'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-indigo-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={onOpenInstallModal}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              title="Install App"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onLogout}
              className="p-2 text-rose-400 hover:text-rose-300 rounded-lg hover:bg-rose-950/40 transition"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Bar & Refresh */}
        <div className="p-3 border-b border-slate-800/80 flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search code or text..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-800/80 text-xs text-slate-100 placeholder-slate-500 border border-slate-700/60 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            onClick={loadConversations}
            className="p-2 text-slate-400 hover:text-white rounded-xl bg-slate-800/80 border border-slate-700/60"
            title="Refresh list"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/40">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30 text-indigo-400" />
              <p>No conversations found.</p>
              <p className="mt-1 text-[11px] text-slate-600">Visitors who join with a code will appear here in real-time.</p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = selectedConv?.id === conv.id;
              const hasUnread = (conv.unread_admin_count || 0) > 0;
              return (
                <button
                  key={conv.id}
                  onClick={() => setSelectedConv(conv)}
                  className={`w-full text-left p-3.5 transition flex items-start space-x-3 hover:bg-slate-800/60 ${
                    isSelected ? 'bg-indigo-950/40 border-l-4 border-indigo-500' : ''
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-mono font-bold text-xs text-indigo-300 flex-shrink-0">
                    {conv.code.slice(0, 3)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-bold text-xs text-white truncate">
                        {conv.code}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(conv.last_message_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      {conv.last_message_preview || 'No messages yet'}
                    </p>
                  </div>
                  {hasUnread && (
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 flex-shrink-0 mt-1 shadow-sm shadow-rose-500/50 animate-pulse" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Main Thread Area */}
      <section
        className={`flex-1 flex flex-col bg-slate-950 transition-all ${
          !selectedConv ? 'hidden md:flex' : 'flex'
        }`}
      >
        {selectedConv ? (
          <>
            {/* Thread Header */}
            <header className="h-16 border-b border-slate-800/80 bg-slate-900/80 px-4 flex items-center justify-between flex-shrink-0 z-20">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setSelectedConv(null)}
                  className="md:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-mono font-bold text-sm text-indigo-300">
                  #
                </div>

                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-mono font-bold text-sm sm:text-base text-white">
                      {selectedConv.code}
                    </h3>
                    <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded-md">
                      Visitor Thread
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Started on {new Date(selectedConv.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={copyActiveCode}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 border border-slate-700 transition"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
            </header>

            {/* Messages Scroll Area */}
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {messages.length === 0 ? (
                <div className="text-center py-12 text-slate-500 text-xs">
                  <p>No messages yet in this conversation.</p>
                  <p className="mt-1">Send a greeting message to start chatting with this visitor.</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isAdmin = msg.sender === 'admin';
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end space-x-2 animate-fade-in ${
                        isAdmin ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isAdmin && (
                        <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-mono text-indigo-400 flex-shrink-0 mb-1">
                          V
                        </div>
                      )}

                      <div
                        className={`max-w-[85%] sm:max-w-md rounded-2xl px-4 py-2.5 shadow-md break-words ${
                          isAdmin
                            ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-br-none'
                            : 'glass-panel bg-slate-900/90 text-slate-100 rounded-bl-none border border-slate-700/60'
                        }`}
                      >
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                        <div
                          className={`flex items-center justify-end space-x-1.5 mt-1 text-[10px] ${
                            isAdmin ? 'text-indigo-200' : 'text-slate-400'
                          }`}
                        >
                          <span>
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isAdmin && (
                            <CheckCheck
                              className={`w-3.5 h-3.5 ${
                                msg.is_read ? 'text-emerald-300' : 'text-indigo-300'
                              }`}
                            />
                          )}
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mb-1">
                          K
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </main>

            {/* Input & Quick Canned Responses */}
            <footer className="border-t border-slate-800/80 bg-slate-900/90 backdrop-blur-md p-3 sm:p-4 flex-shrink-0">
              {/* Canned reply shortcuts */}
              <div className="flex items-center space-x-1.5 mb-2.5 overflow-x-auto pb-1 text-xs">
                <span className="text-[11px] text-slate-500 font-semibold uppercase flex-shrink-0 mr-1">
                  Quick:
                </span>
                {cannedReplies.map((reply, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendReply(reply)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-indigo-950/60 text-slate-300 hover:text-indigo-300 border border-slate-700 text-xs truncate max-w-[200px] transition"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendReply();
                }}
                className="flex items-end space-x-2"
              >
                <div className="relative flex-1">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendReply();
                      }
                    }}
                    placeholder={`Reply to ${selectedConv.code}... (Enter to send)`}
                    className="w-full max-h-32 px-4 py-3 rounded-2xl glass-input text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!replyText.trim() || isSending}
                  className="p-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white shadow-lg shadow-indigo-500/25 transition flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </footer>
          </>
        ) : (
          /* Empty State when no conversation is selected */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-950/40 border border-indigo-500/20 flex items-center justify-center mb-4 text-indigo-400">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-white">Select a Visitor Chat</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              Choose any visitor session on the left to start viewing real-time messages and replying as Kunal.
            </p>
            <div className="mt-6 flex items-center space-x-6 text-xs text-slate-400 bg-slate-900 px-5 py-3 rounded-2xl border border-slate-800">
              <div>
                <span className="block text-base font-bold text-white">{conversations.length}</span>
                <span>Total Threads</span>
              </div>
              <div className="w-px h-8 bg-slate-800" />
              <div>
                <span className="block text-base font-bold text-rose-400">{totalUnread}</span>
                <span>Unread Messages</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
