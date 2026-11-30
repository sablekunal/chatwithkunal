import { StreamChat } from 'stream-chat';

export const API_KEY = '588xjrnez89c';
const API_SECRET = '986v2rvsewugtn8gk4h53caycntp3jvxjfguqfqx7yquncgkfcsg6vxdu46sjwzm';
export const ADMIN_USER_ID = 'kunal';
export const CHANNEL_TYPE = 'messaging';

// ─── User ID Normalization ──────────────────────────────────────────────────
export function toStreamUserId(rawId: string): string {
  const cleaned = rawId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 48);
  return `u_${cleaned || 'guest'}`;
}

export function generateMemorableId(): string {
  const words = ['nova', 'echo', 'sky', 'zen', 'flux', 'pulse', 'aura', 'bolt', 'luna', 'apex'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${word}-${num}`;
}

// ─── Timestamp helpers ───────────────────────────────────────────────────────
export function parseStreamDate(rawDate: unknown): number {
  if (typeof rawDate === 'string') {
    const d = new Date(rawDate).getTime();
    return isNaN(d) ? Date.now() : d;
  }
  if (typeof rawDate === 'number') {
    if (rawDate > 1e14) return Math.floor(rawDate / 1e6);
    return rawDate;
  }
  return Date.now();
}

// ─── JWT token generation (browser WebCrypto) ───────────────────────────────
async function hmacSHA256(secret: string, data: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0')).join('');
}

function base64urlEncode(str: string): string {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export async function generateToken(userId: string): Promise<string> {
  const header = base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64urlEncode(JSON.stringify({ user_id: userId }));
  const data = `${header}.${payload}`;
  const sig = await hmacSHA256(API_SECRET, data);
  const sigBase64 = base64urlEncode(
    String.fromCharCode(...sig.match(/.{2}/g)!.map(h => parseInt(h, 16)))
  );
  return `${data}.${sigBase64}`;
}

// ─── Singleton StreamChat client ─────────────────────────────────────────────
let _client: StreamChat | null = null;
let _connectedUserId: string | null = null;

export async function getStreamClient(userId: string, userName: string): Promise<StreamChat> {
  if (_client && _connectedUserId === userId) return _client;

  if (_client) {
    try { await _client.disconnectUser(); } catch {}
    _client = null;
  }

  const client = new StreamChat(API_KEY);
  const token = await generateToken(userId);

  await client.connectUser(
    { id: userId, name: userName },
    token
  );

  _client = client;
  _connectedUserId = userId;
  return client;
}

export async function disconnectStreamClient() {
  if (_client) {
    try { await _client.disconnectUser(); } catch {}
    _client = null;
    _connectedUserId = null;
  }
}

export function getCurrentClient(): StreamChat | null {
  return _client;
}

// ─── Channel helpers ─────────────────────────────────────────────────────────
export async function getOrCreateChannel(
  client: StreamChat,
  channelId: string,
  creatorId: string,
  title?: string
) {
  const channel = client.channel(CHANNEL_TYPE, channelId, {
    members: [{ user_id: creatorId }, { user_id: ADMIN_USER_ID }] as any,
    created_by_id: creatorId,
    ...(title ? { name: title } : {}),
  } as any);
  await channel.watch();
  return channel;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => res(reader.result as string);
    reader.onerror = rej;
    reader.readAsDataURL(file);
  });
}
