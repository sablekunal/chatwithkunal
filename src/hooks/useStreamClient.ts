import { useState, useEffect } from 'react';
import type { StreamChat } from 'stream-chat';
import { getStreamClient, disconnectStreamClient } from '../lib/stream';

export function useStreamClient(userId: string | null, userName: string | null) {
  const [client, setClient] = useState<StreamChat | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !userName) return;
    let cancelled = false;

    async function connect() {
      setConnecting(true);
      setError(null);
      try {
        const c = await getStreamClient(userId!, userName!);
        if (!cancelled) setClient(c);
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'Connection failed');
      } finally {
        if (!cancelled) setConnecting(false);
      }
    }

    connect();
    return () => { cancelled = true; };
  }, [userId, userName]);

  return { client, connecting, error };
}
