import { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

interface PWAInstallButtonProps {
  label?: string;
  variant?: 'primary' | 'secondary';
  showFallbackGuide?: boolean;
}

export function PWAInstallButton({
  label = 'Install App',
  variant = 'primary',
  showFallbackGuide = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClasses =
    variant === 'primary'
      ? 'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#D1D5DB] bg-white text-[#111827] text-xs sm:text-sm font-medium hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClasses}>
        <Download className="w-4 h-4" />
        <span>{label}</span>
      </button>
    );
  }

  if (!isIOS && !showFallbackGuide) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuideModal(true)}
        className={buttonClasses}
      >
        <Smartphone className="w-4 h-4" />
        <span>{isIOS ? 'Install on iPhone' : label}</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-guide-title"
            className="w-full max-w-md rounded-xl bg-white border border-[#E2E6EC] p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3
                id="install-guide-title"
                className="font-display text-lg font-semibold text-[#111827]"
              >
                Install Apex Funnel as an app
              </h3>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowGuideModal(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-[#F7F8FA] hover:text-[#111827] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-[#4B5563] list-decimal pl-5 leading-relaxed">
                <li>
                  Open the <strong className="text-[#111827]">Apex Funnel</strong> link directly in{' '}
                  <strong className="text-[#111827]">Safari</strong> (outside the preview frame).
                </li>
                <li>
                  Tap the <strong className="text-[#111827]">Share</strong> icon in Safari&apos;s
                  toolbar.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <strong className="text-[#111827]">Add to Home Screen</strong>, then confirm{' '}
                  <strong className="text-[#111827]">Add</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-[#4B5563] list-decimal pl-5 leading-relaxed">
                <li>
                  Open the <strong className="text-[#111827]">Apex Funnel</strong> link in its own
                  browser tab (Chrome, Edge, or Brave).
                </li>
                <li>
                  Tap the browser menu (<strong className="text-[#111827]">⋮</strong>) or address
                  bar install icon and choose{' '}
                  <strong className="text-[#111827]">Install App</strong> /{' '}
                  <strong className="text-[#111827]">Add to Home screen</strong>.
                </li>
                <li>
                  Or download the standalone <strong className="text-[#111827]">Apex Funnel App ZIP</strong>{' '}
                  and upload it to Netlify Drop or GitHub Pages to own your own permanent app link.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
