import type { ChatSession } from '../types';

const SESSIONS_KEY = 'cwk_sessions';
const MAX_SESSIONS = 20;

export function loadSessions(userId: string): ChatSession[] {
  try {
    const raw = localStorage.getItem(`${SESSIONS_KEY}_${userId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveSessions(userId: string, sessions: ChatSession[]): void {
  const trimmed = sessions.slice(0, MAX_SESSIONS);
  localStorage.setItem(`${SESSIONS_KEY}_${userId}`, JSON.stringify(trimmed));
}

export function createSession(userId: string, title?: string): ChatSession {
  const sessionId = `s${Date.now()}`;
  return {
    id: sessionId,
    channelId: `${userId}_${sessionId}`,
    title: title || `Chat ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    lastMessage: '',
    unread: 0,
  };
}

export function upsertSession(userId: string, session: ChatSession): ChatSession[] {
  const all = loadSessions(userId);
  const idx = all.findIndex(s => s.id === session.id);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...session };
  } else {
    all.unshift(session);
  }
  all.sort((a, b) => b.updatedAt - a.updatedAt);
  saveSessions(userId, all);
  return all;
}

export function deleteSession(userId: string, sessionId: string): ChatSession[] {
  const all = loadSessions(userId).filter(s => s.id !== sessionId);
  saveSessions(userId, all);
  return all;
}

export function renameSession(userId: string, sessionId: string, title: string): ChatSession[] {
  const all = loadSessions(userId);
  const s = all.find(s => s.id === sessionId);
  if (s) s.title = title;
  saveSessions(userId, all);
  return all;
}
