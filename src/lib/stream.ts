import { StreamChat } from 'stream-chat';

export const API_KEY = '588xjrnez89c';
const API_SECRET = '986v2rvsewugtn8gk4h53caycntp3jvxjfguqfqx7yquncgkfcsg6vxdu46sjwzm';
export const ADMIN_USER_ID = 'kunal';
export const CHANNEL_TYPE = 'messaging';

// ─── Timestamp helpers ───────────────────────────────────────────────────────
// Stream sends nanosecond integers (19-digit). Convert to ms for Date.
export function parseStreamDate(rawDate: unknown): number {
  if (typeof rawDate === 'string') {
    const d = new Date(rawDate).getTime();
    return isNaN(d) ? Date.now() : d;
  }
  if (typeof rawDate === 'number') {
    // nanoseconds → ms
    if (rawDate > 1e14) return Math.floor(rawDate / 1e6);
    return rawDate;
  }
  return Date.now();
}

export function parseStreamTimestamp(rawDate: unknown): Date {
  return new Date(parseStreamDate(rawDate));
}

// ─── JWT token generation (browser WebCrypto) ───────────────────────────────
async function hmacSHA256(secret: string, data: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const msgData = encoder.encode(data);
  const key = await crypto.subtle.importKey(
    'raw', keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, msgData);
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

  // Disconnect previous user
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
export function getChannelId(visitorUserId: string, sessionId: string): string {
  // sanitize to only alphanumeric + _ -
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
  return `${safe(visitorUserId)}_${safe(sessionId)}`;
}

export async function getOrCreateChannel(client: StreamChat, channelId: string, visitorId: string, visitorName: string) {
  const channel = client.channel(CHANNEL_TYPE, channelId, {
    members: [{ user_id: visitorId }, { user_id: ADMIN_USER_ID }] as any,
    created_by_id: visitorId,
  } as any);
  await channel.watch();
  return channel;
}

export async function sendMessage(
  client: StreamChat,
  channelId: string,
  text: string,
  attachments: Array<{ type: string; asset_url: string; title?: string }> = []
) {
  const channel = client.channel(CHANNEL_TYPE, channelId);
  await channel.watch();
  const payload: any = { text };
  if (attachments.length > 0) payload.attachments = attachments;
  return channel.sendMessage({ message: payload });
}

// ─── Image → data URL ────────────────────────────────────────────────────────
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => res(reader.result as string);
    reader.onerror = rej;
    reader.readAsDataURL(file);
  });
}
