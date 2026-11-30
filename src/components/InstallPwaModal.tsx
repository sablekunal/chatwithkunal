import React, { useState, useEffect } from 'react';
import { Download, Smartphone, Monitor, X, CheckCircle, Share2, PlusSquare } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallPwaModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [activeTab, setActiveTab] = useState<'android' | 'ios' | 'desktop'>('android');

  useEffect(() => {
    // Check if already in standalone mode
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md p-6 overflow-hidden rounded-2xl glass-panel border border-slate-700/60 shadow-2xl bg-slate-900/95 text-slate-100">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-200 rounded-full hover:bg-slate-800 transition"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3 mb-5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-400 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Download className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">Install App</h3>
            <p className="text-xs text-slate-400">Add to your Home Screen for instant access</p>
          </div>
        </div>

        {isInstalled ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center mb-4">
            <CheckCircle className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-emerald-300">App is already installed!</p>
            <p className="text-xs text-slate-400 mt-1">You can open it from your device home screen or app launcher.</p>
          </div>
        ) : (
          <>
            {deferredPrompt && (
              <button
                onClick={handleInstallClick}
                className="w-full py-3 px-4 mb-5 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 font-semibold text-white shadow-lg shadow-indigo-500/25 transition flex items-center justify-center space-x-2"
              >
                <Download className="w-5 h-5" />
                <span>1-Click Install Now</span>
              </button>
            )}

            {/* Platform selector tabs */}
            <div className="flex rounded-lg bg-slate-800/80 p-1 mb-4 text-xs font-medium">
              <button
                onClick={() => setActiveTab('android')}
                className={`flex-1 py-1.5 rounded-md flex items-center justify-center space-x-1.5 transition ${
                  activeTab === 'android' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android</span>
              </button>
              <button
                onClick={() => setActiveTab('ios')}
                className={`flex-1 py-1.5 rounded-md flex items-center justify-center space-x-1.5 transition ${
                  activeTab === 'ios' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>iPhone / iPad</span>
              </button>
              <button
                onClick={() => setActiveTab('desktop')}
                className={`flex-1 py-1.5 rounded-md flex items-center justify-center space-x-1.5 transition ${
                  activeTab === 'desktop' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop / PC</span>
              </button>
            </div>

            {/* Platform instructions */}
            <div className="text-xs text-slate-300 bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-2.5">
              {activeTab === 'android' && (
                <>
                  <p className="font-semibold text-indigo-300 flex items-center space-x-1">
                    <span>How to install on Android (Chrome / Brave / Edge):</span>
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-400 pl-1">
                    <li>Tap the <strong>three dots (⋮)</strong> menu in top-right.</li>
                    <li>Select <strong>"Add to Home screen"</strong> or <strong>"Install app"</strong>.</li>
                    <li>Tap <strong>Install</strong> to add Chat with Kunal to your app drawer.</li>
                  </ol>
                </>
              )}

              {activeTab === 'ios' && (
                <>
                  <p className="font-semibold text-indigo-300 flex items-center space-x-1">
                    <span>How to install on iOS (Safari):</span>
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-400 pl-1">
                    <li className="flex items-center space-x-1">
                      <span>Tap the <strong>Share</strong> button</span>
                      <Share2 className="w-3.5 h-3.5 inline text-indigo-400" />
                      <span>at the bottom of Safari.</span>
                    </li>
                    <li className="flex items-center space-x-1">
                      <span>Scroll and tap <strong>"Add to Home Screen"</strong></span>
                      <PlusSquare className="w-3.5 h-3.5 inline text-indigo-400" />
                    </li>
                    <li>Tap <strong>Add</strong> in the top-right corner.</li>
                  </ol>
                </>
              )}

              {activeTab === 'desktop' && (
                <>
                  <p className="font-semibold text-indigo-300">How to install on Desktop (Chrome / Edge):</p>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-400 pl-1">
                    <li>Look for the <strong>Install App icon (⊕)</strong> on the right side of the URL address bar.</li>
                    <li>Click <strong>Install</strong> to launch as a standalone desktop application.</li>
                  </ol>
                </>
              )}
            </div>
          </>
        )}

        <button
          onClick={onClose}
          className="w-full mt-4 py-2.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition text-center"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};
