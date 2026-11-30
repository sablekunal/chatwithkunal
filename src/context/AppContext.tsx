import React, { createContext, useContext, useState, useEffect } from 'react';
import type { AppMode, VisitorIdentity, ChatSession } from '../types';

const DEV_PASSKEY = 'kunal2026';
const DEV_SESSION_KEY = 'cwk_dev_auth';
const VISITOR_KEY = 'cwk_visitor_identity';

interface AppContextValue {
  mode: AppMode;
  visitor: VisitorIdentity | null;
  isDevAuthenticated: boolean;
  activeChatSession: ChatSession | null;

  setMode: (m: AppMode) => void;
  setVisitor: (v: VisitorIdentity) => void;
  setActiveChatSession: (s: ChatSession | null) => void;
  authenticateDev: (passkey: string) => boolean;
  logoutDev: () => void;
}

const AppContext = createContext<AppContextValue>(null!);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<AppMode>('client');
  const [visitor, setVisitorState] = useState<VisitorIdentity | null>(null);
  const [isDevAuthenticated, setIsDevAuthenticated] = useState(false);
  const [activeChatSession, setActiveChatSession] = useState<ChatSession | null>(null);

  // Restore visitor identity
  useEffect(() => {
    const raw = localStorage.getItem(VISITOR_KEY);
    if (raw) {
      try { setVisitorState(JSON.parse(raw)); } catch {}
    }

    // Restore dev auth
    if (sessionStorage.getItem(DEV_SESSION_KEY) === 'true') {
      setIsDevAuthenticated(true);
      setMode('developer');
    }
  }, []);

  function setVisitor(v: VisitorIdentity) {
    setVisitorState(v);
    localStorage.setItem(VISITOR_KEY, JSON.stringify(v));
  }

  function authenticateDev(passkey: string): boolean {
    if (passkey === DEV_PASSKEY) {
      sessionStorage.setItem(DEV_SESSION_KEY, 'true');
      setIsDevAuthenticated(true);
      setMode('developer');
      return true;
    }
    return false;
  }

  function logoutDev() {
    sessionStorage.removeItem(DEV_SESSION_KEY);
    setIsDevAuthenticated(false);
    setMode('client');
  }

  return (
    <AppContext.Provider value={{
      mode, visitor, isDevAuthenticated, activeChatSession,
      setMode, setVisitor, setActiveChatSession,
      authenticateDev, logoutDev,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}
