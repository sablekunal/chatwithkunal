import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Plus,
  MessageSquare,
  PanelLeftClose,
  PanelLeft,
  Send,
  Paperclip,
  Copy,
  Check,
  Trash2,
  Edit2,
  User,
  Shield,
  Sparkles,
  Search,
  Code2,
  Laptop,
  Briefcase,
  X,
  Radio
} from 'lucide-react';
import { Channel } from 'stream-chat';
import { ChatSession, ChatMessage, ChatAttachment, AppMode } from '../types';
import {
  streamService,
  KUNAL_USER_ID,
  KUNAL_NAME,
  parseStreamDate,
} from '../lib/stream';
import {
  getOrCreateVisitorIdentity,
  getLocalSessions,
  createNewSession,
  getActiveSessionId,
  setActiveSessionId,
  updateSessionTitle,
  deleteSession,
} from '../lib/sessions';
import { ImageModal } from './ImageModal';
import { DeveloperAuthModal } from './DeveloperAuthModal';
import { soundManager } from '../lib/sound';

export const ChatGPTLayout: React.FC = () => {
  // Mode state: 'client' (visitor) or 'developer' (Kunal)
  const [mode, setMode] = useState<AppMode>('client');
  const [isDevAuthOpen, setIsDevAuthOpen] = useState(false);

  // Sidebar toggle
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Sessions and channels
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  const [visitorChannels, setVisitorChannels] = useState<ChatSession[]>([]);

  // Messages in active session
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isConnecting, setIsConnecting] = useState(true);

  // Image attachment state
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [modalImage, setModalImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stream active channel
  const [currentChannel, setCurrentChannel] = useState<Channel | null>(null);

  // Search & rename
  const [searchQuery, setSearchQuery] = useState('');
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // 1. Initialize visitor or developer connection
  useEffect(() => {
    let isMounted = true;

    async function init() {
      setIsConnecting(true);
      try {
        if (mode === 'developer') {
          // Connect as Kunal
          await streamService.connectUser(KUNAL_USER_ID, KUNAL_NAME, true);
          // Load all visitor channels
          const allChannels = await streamService.queryAllVisitorChannels();
          if (isMounted) {
            setVisitorChannels(allChannels);
            if (allChannels.length > 0) {
              selectVisitorChannel(allChannels[0]);
            }
          }
        } else {
          // Connect as Visitor
          const visitor = getOrCreateVisitorIdentity();
          await streamService.connectUser(visitor.id, visitor.name, false);

          // Load local sessions
          let local = getLocalSessions();
          if (local.length === 0) {
            const initial = createNewSession('New Chat with Kunal');
            local = [initial];
          }
          if (isMounted) {
            setSessions(local);
            const activeId = getActiveSessionId();
            const target = local.find((s) => s.id === activeId) || local[0];
            setActiveSession(target);
          }
        }
      } catch (err) {
        console.error('Connection error:', err);
      } finally {
        if (isMounted) setIsConnecting(false);
      }
    }

    init();

    return () => {
      isMounted = false;
    };
  }, [mode]);

  // 2. Load or watch active channel when activeSession changes
  useEffect(() => {
    if (!activeSession) return;
    let isMounted = true;

    async function setupChannel() {
      try {
        const visitor = getOrCreateVisitorIdentity();
        const visitorId = mode === 'developer' ? activeSession!.visitorId || 'visitor' : visitor.id;
        const visitorName = mode === 'developer' ? activeSession!.visitorName || 'Visitor' : visitor.name;

        const channel = await streamService.getOrCreateSessionChannel(
          activeSession!.id,
          activeSession!.title,
          visitorId,
          visitorName
        );

        if (!isMounted) return;
        setCurrentChannel(channel);

        // Map existing messages
        const rawMessages = (channel.state as any)?.messages || [];
        const initialMsgs: ChatMessage[] = rawMessages.map((m: any) => ({
          id: m.id,
          text: m.text || '',
          senderId: m.user?.id || '',
          senderName: m.user?.name || (m.user?.id === KUNAL_USER_ID ? 'Kunal' : 'You'),
          createdAt: parseStreamDate(m.created_at),
          isKunal: m.user?.id === KUNAL_USER_ID,
          attachments: (m.attachments || []).map((att: any) => ({
            type: 'image',
            url: (att.asset_url || att.image_url || att.thumb_url) as string,
            name: att.title || 'image',
          })),
        }));

        setMessages(initialMsgs);
        setTimeout(scrollToBottom, 50);

        // Listen for incoming messages in real-time
        const listener = channel.on('message.new', (event: any) => {
          if (!event.message) return;
          const msg = event.message;
          const isFromKunal = msg.user?.id === KUNAL_USER_ID;

          const newChatMsg: ChatMessage = {
            id: msg.id,
            text: msg.text || '',
            senderId: msg.user?.id || '',
            senderName: msg.user?.name || (isFromKunal ? 'Kunal' : 'Visitor'),
            createdAt: parseStreamDate(msg.created_at || event.created_at),
            isKunal: isFromKunal,
            attachments: (msg.attachments || []).map((att: any) => ({
              type: 'image',
              url: (att.asset_url || att.image_url || att.thumb_url) as string,
              name: att.title || 'image',
            })),
          };

          setMessages((prev) => {
            if (prev.some((m) => m.id === newChatMsg.id)) return prev;
            return [...prev, newChatMsg];
          });

          // Play sound if incoming
          if (mode === 'client' && isFromKunal) {
            soundManager.playIncoming();
          } else if (mode === 'developer' && !isFromKunal) {
            soundManager.playAlert();
          }

          setTimeout(scrollToBottom, 50);
        });

        return () => {
          listener.unsubscribe();
        };
      } catch (err) {
        console.error('setupChannel error:', err);
      }
    }

    setupChannel();

    return () => {
      isMounted = false;
    };
  }, [activeSession?.id, mode]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Handle switching developer visitor channels
  const selectVisitorChannel = (channelSession: ChatSession) => {
    setActiveSession(channelSession);
  };

  // Handle starting a new chat session (Visitor)
  const handleNewChat = () => {
    const newSess = createNewSession();
    setSessions((prev) => [newSess, ...prev]);
    setActiveSession(newSess);
    setMessages([]);
    setInputText('');
    setPendingImage(null);
  };

  // Handle sending a message
  const handleSend = async (customText?: string) => {
    const text = (customText !== undefined ? customText : inputText).trim();
    if ((!text && !pendingImage) || isSending || !currentChannel) return;

    setIsSending(true);
    setInputText('');
    const imageToSend = pendingImage;
    setPendingImage(null);

    try {
      soundManager.playOutgoing();

      const attachments: ChatAttachment[] = imageToSend
        ? [{ type: 'image', url: imageToSend, name: 'image.png' }]
        : [];

      await streamService.sendMessage(currentChannel, text, attachments);

      // Auto update title for first message if default
      if (activeSession && activeSession.title === 'New conversation' && text) {
        const newTitle = text.slice(0, 30);
        updateSessionTitle(activeSession.id, newTitle);
        setSessions((prev) =>
          prev.map((s) => (s.id === activeSession.id ? { ...s, title: newTitle } : s))
        );
      }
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

  // Handle image upload from file picker
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Rename session
  const saveRename = (sessionId: string) => {
    if (editingTitle.trim()) {
      updateSessionTitle(sessionId, editingTitle.trim());
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, title: editingTitle.trim() } : s))
      );
      if (activeSession?.id === sessionId) {
        setActiveSession((prev) => (prev ? { ...prev, title: editingTitle.trim() } : null));
      }
    }
    setEditingSessionId(null);
  };

  // Delete session
  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteSession(sessionId);
    const updated = sessions.filter((s) => s.id !== sessionId);
    setSessions(updated);
    if (activeSession?.id === sessionId) {
      if (updated.length > 0) {
        setActiveSession(updated[0]);
        setActiveSessionId(updated[0].id);
      } else {
        handleNewChat();
      }
    }
  };

  const copyMessageText = (msgId: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const promptCards = [
    {
      icon: Briefcase,
      title: 'Discuss Collaboration',
      text: 'Hey Kunal, I would love to collaborate with you on a project.',
    },
    {
      icon: Laptop,
      title: 'Technical Consultation',
      text: 'Hi Kunal, I have a technical question regarding modern web architecture.',
    },
    {
      icon: Code2,
      title: 'App Feedback & Review',
      text: 'Hey Kunal, could you share your thoughts or review my recent project?',
    },
    {
      icon: Sparkles,
      title: 'Quick Hello',
      text: 'Hello Kunal! Just dropping by to say hi and connect.',
    },
  ];

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredVisitorChannels = visitorChannels.filter(
    (c) =>
      c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.visitorName && c.visitorName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex h-screen max-h-screen w-screen overflow-hidden bg-[#212121] text-neutral-100 font-sans antialiased selection:bg-neutral-600">
      {/* 1. Left Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[#171717] border-r border-[#2a2a2a] transition-all duration-300 md:static ${
          isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full md:w-0'
        }`}
      >
        <div className="flex flex-col h-full overflow-hidden p-3">
          {/* Top Header & New Chat Button */}
          <div className="flex items-center justify-between pb-3">
            <button
              onClick={handleNewChat}
              className="flex-1 flex items-center justify-between px-3 py-2 rounded-xl bg-[#212121] hover:bg-[#2a2a2a] border border-[#333333] text-sm font-medium text-neutral-200 transition group shadow-sm"
            >
              <div className="flex items-center space-x-2">
                <Plus className="w-4 h-4 text-neutral-400 group-hover:text-white" />
                <span>New chat</span>
              </div>
              <span className="text-[10px] text-neutral-500 bg-[#171717] px-1.5 py-0.5 rounded border border-[#333333]">
                +
              </span>
            </button>

            <button
              onClick={() => setIsSidebarOpen(false)}
              className="md:hidden ml-2 p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-[#262626]"
            >
              <PanelLeftClose className="w-5 h-5" />
            </button>
          </div>

          {/* Mode Indicator / Search in Sidebar */}
          <div className="mb-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={mode === 'developer' ? 'Search visitors...' : 'Search chats...'}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#212121] text-xs text-neutral-200 placeholder-neutral-500 border border-transparent focus:border-neutral-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Session / Channel List */}
          <div className="flex-1 overflow-y-auto space-y-1 py-1 pr-1 custom-scroll">
            {mode === 'developer' ? (
              // Developer Mode: All Visitor Channels
              <>
                <div className="px-2 py-1 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Visitor Inboxes</span>
                  <span className="bg-emerald-950 text-emerald-400 px-1.5 py-0.2 rounded text-[10px]">
                    {visitorChannels.length} Active
                  </span>
                </div>
                {filteredVisitorChannels.length === 0 ? (
                  <p className="px-2 py-4 text-xs text-neutral-500 text-center">
                    No visitor channels yet.
                  </p>
                ) : (
                  filteredVisitorChannels.map((ch) => {
                    const isSelected = activeSession?.id === ch.id;
                    return (
                      <button
                        key={ch.id}
                        onClick={() => selectVisitorChannel(ch)}
                        className={`w-full group flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition ${
                          isSelected
                            ? 'bg-[#2a2a2a] text-white font-medium'
                            : 'text-neutral-400 hover:bg-[#212121] hover:text-neutral-200'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <div className="w-6 h-6 rounded-full bg-emerald-600/30 text-emerald-400 flex items-center justify-center font-bold text-[10px] flex-shrink-0">
                            {ch.visitorName?.charAt(0).toUpperCase() || 'V'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-neutral-200">
                              {ch.visitorName || ch.title}
                            </p>
                            <p className="truncate text-[10px] text-neutral-500">
                              {ch.lastMessage || 'New message'}
                            </p>
                          </div>
                        </div>

                        {ch.unreadCount && ch.unreadCount > 0 ? (
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse flex-shrink-0" />
                        ) : null}
                      </button>
                    );
                  })
                )}
              </>
            ) : (
              // Client Mode: Visitor's Sessions
              <>
                <div className="px-2 py-1 text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                  Recent Chats
                </div>
                {filteredSessions.length === 0 ? (
                  <p className="px-2 py-4 text-xs text-neutral-500 text-center">No chats yet.</p>
                ) : (
                  filteredSessions.map((sess) => {
                    const isSelected = activeSession?.id === sess.id;
                    const isEditing = editingSessionId === sess.id;

                    return (
                      <div
                        key={sess.id}
                        onClick={() => {
                          setActiveSession(sess);
                          setActiveSessionId(sess.id);
                        }}
                        className={`group relative flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs transition ${
                          isSelected
                            ? 'bg-[#262626] text-white font-medium'
                            : 'text-neutral-400 hover:bg-[#202020] hover:text-neutral-200'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                          <MessageSquare className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                          {isEditing ? (
                            <input
                              type="text"
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveRename(sess.id);
                                if (e.key === 'Escape') setEditingSessionId(null);
                              }}
                              onBlur={() => saveRename(sess.id)}
                              autoFocus
                              className="bg-transparent border-b border-neutral-400 text-white focus:outline-none text-xs w-full"
                            />
                          ) : (
                            <span className="truncate">{sess.title}</span>
                          )}
                        </div>

                        {/* Hover actions: rename & delete */}
                        <div className="hidden group-hover:flex items-center space-x-1 pl-1 flex-shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingSessionId(sess.id);
                              setEditingTitle(sess.title);
                            }}
                            className="p-1 text-neutral-500 hover:text-neutral-200 rounded"
                            title="Rename"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteSession(sess.id, e)}
                            className="p-1 text-neutral-500 hover:text-rose-400 rounded"
                            title="Delete"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>

          {/* Bottom User Profile & Mode Switcher */}
          <div className="pt-3 border-t border-[#2a2a2a]">
            {mode === 'developer' ? (
              <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-500/20 mb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-bold text-emerald-300">Kunal (Developer)</span>
                  </div>
                  <button
                    onClick={() => setMode('client')}
                    className="text-[10px] text-neutral-400 hover:text-white underline"
                  >
                    Exit Dev Mode
                  </button>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between p-2 rounded-xl hover:bg-[#202020] transition">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-white text-xs flex-shrink-0">
                  {mode === 'developer' ? 'K' : 'U'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">
                    {mode === 'developer' ? 'Kunal' : getOrCreateVisitorIdentity().name}
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    {mode === 'developer' ? 'Admin • Real-time Stream' : 'Free Visitor Plan'}
                  </p>
                </div>
              </div>

              {mode === 'client' && (
                <button
                  onClick={() => setIsDevAuthOpen(true)}
                  className="p-1.5 text-neutral-500 hover:text-neutral-200 rounded-lg hover:bg-[#2a2a2a]"
                  title="Kunal Developer Login"
                >
                  <Shield className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* 2. Main ChatGPT Canvas */}
      <main className="flex-1 flex flex-col h-full min-w-0 relative bg-[#212121]">
        {/* Top Navbar */}
        <header className="h-14 flex items-center justify-between px-4 border-b border-[#2a2a2a]/40 bg-[#212121]/90 backdrop-blur z-20 flex-shrink-0">
          <div className="flex items-center space-x-2">
            {!isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-[#2a2a2a] transition"
                title="Open sidebar"
              >
                <PanelLeft className="w-5 h-5" />
              </button>
            )}

            {/* Model Pill (ChatGPT Style) */}
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl hover:bg-[#2a2a2a] cursor-pointer transition">
              <span className="font-semibold text-sm text-neutral-200">
                Chat with Kunal <span className="text-xs text-neutral-500 font-normal">v1.0</span>
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {/* Realtime Stream status indicator */}
            <div className="hidden sm:flex items-center space-x-1.5 text-xs text-neutral-400 bg-[#171717] px-2.5 py-1 rounded-full border border-[#333333]">
              <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
              <span>GetStream Live</span>
            </div>

            {mode === 'client' ? (
              <button
                onClick={() => setIsDevAuthOpen(true)}
                className="flex items-center space-x-1 text-xs px-2.5 py-1 rounded-lg bg-[#2a2a2a] hover:bg-[#333333] text-neutral-300 border border-[#3a3a3a] transition"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Developer</span>
              </button>
            ) : (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-600/20 text-emerald-300 border border-emerald-500/30">
                Developer Mode Active
              </span>
            )}
          </div>
        </header>

        {/* Chat Stream Area */}
        <section className="flex-1 overflow-y-auto px-4 py-6 md:px-0 custom-scroll">
          <div className="max-w-3xl mx-auto space-y-6">
            {messages.length === 0 ? (
              // Empty State / Welcome Hero (ChatGPT style)
              <div className="flex flex-col items-center justify-center min-h-[50vh] text-center pt-8">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-emerald-600 via-teal-500 to-indigo-600 flex items-center justify-center shadow-xl shadow-emerald-500/10 mb-4 border border-white/10">
                  <span className="text-2xl font-black text-white">K</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2 tracking-tight">
                  Message Kunal Directly
                </h1>
                <p className="text-sm text-neutral-400 max-w-md mb-8">
                  A direct, real-time messaging space built on GetStream. Ask questions, discuss
                  projects, or share ideas directly with Kunal.
                </p>

                {/* 4 Prompt Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl text-left">
                  {promptCards.map((card, i) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={i}
                        onClick={() => handleSend(card.text)}
                        className="p-3.5 rounded-2xl bg-[#171717] hover:bg-[#282828] border border-[#2e2e2e] hover:border-neutral-600 transition flex items-start space-x-3 group"
                      >
                        <div className="p-2 rounded-xl bg-[#262626] text-neutral-300 group-hover:text-white flex-shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-neutral-200">{card.title}</p>
                          <p className="text-[11px] text-neutral-400 truncate mt-0.5">{card.text}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              // Message Stream
              messages.map((msg) => {
                const isMe = mode === 'developer' ? msg.isKunal : !msg.isKunal;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-start space-x-3 animate-fade-in ${
                      isMe ? 'flex-row-reverse space-x-reverse' : 'flex-row'
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5 shadow ${
                        msg.isKunal
                          ? 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white'
                          : 'bg-neutral-700 text-neutral-200'
                      }`}
                    >
                      {msg.isKunal ? 'K' : <User className="w-4 h-4" />}
                    </div>

                    {/* Content Block */}
                    <div className={`max-w-[85%] sm:max-w-xl group`}>
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="text-xs font-semibold text-neutral-300">
                          {msg.isKunal ? 'Kunal' : msg.senderName || 'Visitor'}
                        </span>
                        <span className="text-[10px] text-neutral-500">
                          {(() => {
                            try {
                              const d = new Date(msg.createdAt);
                              return isNaN(d.getTime())
                                ? ''
                                : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                            } catch {
                              return '';
                            }
                          })()}
                        </span>
                      </div>

                      {/* Bubble */}
                      <div
                        className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isMe
                            ? 'bg-[#2f2f2f] text-neutral-100 rounded-tr-none border border-[#3e3e3e]'
                            : 'bg-[#181818] text-neutral-200 rounded-tl-none border border-[#2b2b2b]'
                        }`}
                      >
                        {/* Text with Markdown support */}
                        <div className="prose prose-invert prose-sm max-w-none break-words">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {msg.text}
                          </ReactMarkdown>
                        </div>

                        {/* Image Attachments */}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {msg.attachments.map((att, idx) => (
                              <img
                                key={idx}
                                src={att.url}
                                alt="Attachment"
                                onClick={() => setModalImage(att.url)}
                                className="max-h-48 max-w-full rounded-xl object-cover cursor-pointer hover:opacity-90 border border-neutral-700/60 transition"
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Copy message button */}
                      <div className="flex items-center space-x-2 mt-1 opacity-0 group-hover:opacity-100 transition text-[11px] text-neutral-500">
                        <button
                          onClick={() => copyMessageText(msg.id, msg.text)}
                          className="flex items-center space-x-1 hover:text-neutral-300"
                        >
                          {copiedMsgId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>
        </section>

        {/* 3. Bottom Floating Input Bar (Exact ChatGPT Style) */}
        <footer className="p-3 md:p-4 bg-gradient-to-t from-[#212121] via-[#212121] to-transparent flex-shrink-0 z-20">
          <div className="max-w-3xl mx-auto">
            {/* Image Preview Thumbnail if attached */}
            {pendingImage && (
              <div className="mb-2 inline-flex items-center p-1.5 rounded-xl bg-[#2a2a2a] border border-neutral-700 relative">
                <img
                  src={pendingImage}
                  alt="Pending upload"
                  className="w-14 h-14 object-cover rounded-lg"
                />
                <button
                  onClick={() => setPendingImage(null)}
                  className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-neutral-800 text-neutral-400 hover:text-white border border-neutral-600 shadow"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {/* Input Capsule */}
            <div className="flex items-end rounded-[26px] bg-[#2f2f2f] border border-[#3e3e3e] focus-within:border-neutral-500 px-3 py-2 shadow-lg transition">
              {/* Image upload trigger */}
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-neutral-400 hover:text-white rounded-full hover:bg-[#383838] transition mb-0.5"
                title="Attach image"
              >
                <Paperclip className="w-5 h-5" />
              </button>

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  mode === 'developer'
                    ? `Reply as Kunal to ${activeSession?.visitorName || 'visitor'}...`
                    : 'Message Kunal...'
                }
                className="flex-1 bg-transparent border-0 text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none resize-none px-2 py-2 max-h-36 custom-scroll"
              />

              {/* Send Button */}
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={(!inputText.trim() && !pendingImage) || isSending}
                className="p-2 rounded-full bg-white text-black hover:bg-neutral-200 disabled:bg-[#3a3a3a] disabled:text-neutral-500 transition mb-0.5 flex-shrink-0"
                title="Send message"
              >
                {isSending ? (
                  <div className="w-4 h-4 border-2 border-neutral-400 border-t-white rounded-full animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Disclaimer Footer */}
            <p className="text-[11px] text-center text-neutral-500 mt-2">
              Messages are delivered in real time to Kunal via GetStream. Only Kunal can view and reply.
            </p>
          </div>
        </footer>
      </main>

      {/* Lightbox Modal for high-res images */}
      <ImageModal imageUrl={modalImage} onClose={() => setModalImage(null)} />

      {/* Kunal Developer Passkey Modal */}
      <DeveloperAuthModal
        isOpen={isDevAuthOpen}
        onClose={() => setIsDevAuthOpen(false)}
        onSuccess={() => {
          setIsDevAuthOpen(false);
          setMode('developer');
        }}
      />
    </div>
  );
};
