import { useState, useEffect } from 'react';

interface Toast {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

let toastListeners: Array<(t: Toast) => void> = [];

export function showToast(message: string, type: Toast['type'] = 'info') {
  const toast: Toast = { id: `${Date.now()}`, message, type };
  toastListeners.forEach(fn => fn(toast));
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    function handler(t: Toast) {
      setToasts(prev => [...prev.slice(-3), t]);
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== t.id)), 4000);
    }
    toastListeners.push(handler);
    return () => { toastListeners = toastListeners.filter(fn => fn !== handler); };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-xl text-sm font-medium shadow-xl backdrop-blur-md border animate-slide-up ${
            t.type === 'success' ? 'bg-emerald-900/90 border-emerald-700 text-emerald-100' :
            t.type === 'error'   ? 'bg-red-900/90 border-red-700 text-red-100' :
                                   'bg-zinc-800/90 border-zinc-600 text-zinc-100'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
