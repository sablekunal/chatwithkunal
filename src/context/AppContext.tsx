import React, { createContext, useContext, useState, useEffect } from 'react';
import type { UserIdentity } from '../types';
import { toStreamUserId, disconnectStreamClient } from '../lib/stream';

const DEV_PASSKEY = 'kunal2026';
const DEV_SESSION_KEY = 'cwk_dev_auth';
const USER_IDENTITY_KEY = 'cwk_user_identity';

interface AppContextValue {
  user: UserIdentity | null;
  isDevAuthenticated: boolean;
  loginWithId: (rawId: string) => UserIdentity;
  logoutUser: () => void;
  authenticateDev: (passkey: string) => boolean;
  logoutDev: () => void;
}

const AppContext = createContext<AppContextValue>(null!);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserIdentity | null>(() => {
    const raw = localStorage.getItem(USER_IDENTITY_KEY);
    if (raw) {
      try { return JSON.parse(raw); } catch {}
    }
    return null;
  });

  const [isDevAuthenticated, setIsDevAuthenticated] = useState(() => {
    return sessionStorage.getItem(DEV_SESSION_KEY) === 'true';
  });

  useEffect(() => {
    // Keep dev auth synced if needed
    if (sessionStorage.getItem(DEV_SESSION_KEY) === 'true') {
      setIsDevAuthenticated(true);
    }
  }, []);

  function loginWithId(rawId: string): UserIdentity {
    const displayId = rawId.trim();
    const identity: UserIdentity = {
      displayId,
      userId: toStreamUserId(displayId),
      createdAt: Date.now(),
    };
    setUser(identity);
    localStorage.setItem(USER_IDENTITY_KEY, JSON.stringify(identity));
    return identity;
  }

  function logoutUser() {
    localStorage.removeItem(USER_IDENTITY_KEY);
    setUser(null);
    disconnectStreamClient();
  }

  function authenticateDev(passkey: string): boolean {
    if (passkey === DEV_PASSKEY) {
      sessionStorage.setItem(DEV_SESSION_KEY, 'true');
      setIsDevAuthenticated(true);
      return true;
    }
    return false;
  }

  function logoutDev() {
    sessionStorage.removeItem(DEV_SESSION_KEY);
    setIsDevAuthenticated(false);
    disconnectStreamClient();
  }

  return (
    <AppContext.Provider value={{
      user,
      isDevAuthenticated,
      loginWithId,
      logoutUser,
      authenticateDev,
      logoutDev,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}
