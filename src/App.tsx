import React, { useState, useEffect } from 'react';
import { LandingPage } from './components/LandingPage';
import { ChatRoom } from './components/ChatRoom';
import { AdminPanel } from './components/AdminPanel';
import { InstallPwaModal } from './components/InstallPwaModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { Conversation, ViewState } from './types';
import { chatApi } from './lib/supabase';

export const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('landing');
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);

  // Register service worker on mount for PWA
  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register('/sw.js')
        .catch((err) => console.log('SW registration error:', err));
    }

    // Check query params for instant routing: e.g. ?code=KUNAL-1234 or ?admin=true
    const urlParams = new URLSearchParams(window.location.search);
    const queryCode = urlParams.get('code');
    const queryAdmin = urlParams.get('admin');

    if (queryAdmin === 'true') {
      const isAuth = sessionStorage.getItem('cwk_admin_auth') === 'true';
      if (isAuth) {
        setView('admin');
      } else {
        setIsAdminLoginOpen(true);
      }
    } else if (queryCode) {
      chatApi.getConversationByCode(queryCode).then((conv) => {
        if (conv) {
          setActiveConversation(conv);
          setView('chat');
        }
      });
    }
  }, []);

  const handleJoinChat = (conversation: Conversation) => {
    setActiveConversation(conversation);
    setView('chat');
    // Update URL without reload for easy bookmarking
    window.history.pushState({}, '', `?code=${conversation.code}`);
  };

  const handleLeaveChat = () => {
    setActiveConversation(null);
    setView('landing');
    window.history.pushState({}, '', '/');
  };

  const handleOpenAdminPortal = () => {
    const isAuth = sessionStorage.getItem('cwk_admin_auth') === 'true';
    if (isAuth) {
      setView('admin');
      window.history.pushState({}, '', '?admin=true');
    } else {
      setIsAdminLoginOpen(true);
    }
  };

  const handleAdminLoginSuccess = () => {
    setIsAdminLoginOpen(false);
    setView('admin');
    window.history.pushState({}, '', '?admin=true');
  };

  const handleAdminLogout = () => {
    sessionStorage.removeItem('cwk_admin_auth');
    setView('landing');
    window.history.pushState({}, '', '/');
  };

  return (
    <div className="min-h-screen bg-slate-950 font-sans selection:bg-indigo-500 selection:text-white">
      {view === 'landing' && (
        <LandingPage
          onJoinChat={handleJoinChat}
          onOpenAdmin={handleOpenAdminPortal}
          onOpenInstallModal={() => setIsInstallModalOpen(true)}
        />
      )}

      {view === 'chat' && activeConversation && (
        <ChatRoom
          conversation={activeConversation}
          onBack={handleLeaveChat}
          onOpenInstallModal={() => setIsInstallModalOpen(true)}
        />
      )}

      {view === 'admin' && (
        <AdminPanel
          onLogout={handleAdminLogout}
          onOpenInstallModal={() => setIsInstallModalOpen(true)}
        />
      )}

      {/* PWA Install Guide Modal */}
      <InstallPwaModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
      />

      {/* Admin Protected Login Modal */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onSuccess={handleAdminLoginSuccess}
      />
    </div>
  );
};

export default App;
