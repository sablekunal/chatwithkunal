import { ChatSession } from '../types';

const STORAGE_VISITOR_ID = 'cwk_visitor_id';
const STORAGE_VISITOR_NAME = 'cwk_visitor_name';
const STORAGE_SESSIONS = 'cwk_chat_sessions';
const STORAGE_ACTIVE_SESSION_ID = 'cwk_active_session_id';

export function getOrCreateVisitorIdentity(): { id: string; name: string } {
  let id = localStorage.getItem(STORAGE_VISITOR_ID);
  let name = localStorage.getItem(STORAGE_VISITOR_NAME);

  if (!id) {
    const randomHex = Math.random().toString(36).substring(2, 8);
    id = `user_${randomHex}`;
    name = `Guest_${randomHex.toUpperCase()}`;
    localStorage.setItem(STORAGE_VISITOR_ID, id);
    localStorage.setItem(STORAGE_VISITOR_NAME, name);
  }

  return { id, name: name || 'Guest User' };
}

export function setVisitorName(name: string) {
  localStorage.setItem(STORAGE_VISITOR_NAME, name);
}

export function getLocalSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_SESSIONS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveLocalSessions(sessions: ChatSession[]) {
  localStorage.setItem(STORAGE_SESSIONS, JSON.stringify(sessions));
}

export function createNewSession(title = 'New conversation'): ChatSession {
  const { id: visitorId, name: visitorName } = getOrCreateVisitorIdentity();
  const sessionId = `chat_${visitorId}_${Date.now()}`;
  const newSession: ChatSession = {
    id: sessionId,
    title,
    createdAt: Date.now(),
    lastMessage: 'Conversation initialized',
    lastMessageAt: Date.now(),
    visitorId,
    visitorName,
  };

  const sessions = getLocalSessions();
  const updated = [newSession, ...sessions];
  saveLocalSessions(updated);
  setActiveSessionId(newSession.id);
  return newSession;
}

export function getActiveSessionId(): string | null {
  return localStorage.getItem(STORAGE_ACTIVE_SESSION_ID);
}

export function setActiveSessionId(id: string) {
  localStorage.setItem(STORAGE_ACTIVE_SESSION_ID, id);
}

export function updateSessionTitle(sessionId: string, title: string) {
  const sessions = getLocalSessions();
  const updated = sessions.map((s) => (s.id === sessionId ? { ...s, title } : s));
  saveLocalSessions(updated);
}

export function deleteSession(sessionId: string) {
  const sessions = getLocalSessions();
  const updated = sessions.filter((s) => s.id !== sessionId);
  saveLocalSessions(updated);
}
