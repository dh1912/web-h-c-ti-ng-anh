import { useCallback, useEffect, useState } from 'react';

const INSTALL_RECORDED_KEY = 'lingua-install-recorded';

function isStandaloneMode() {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.navigator.standalone === true ||
      Boolean(window.matchMedia?.('(display-mode: standalone)').matches)
    );
  } catch {
    return false;
  }
}

function detectIosInstallable() {
  if (typeof window === 'undefined') return false;
  try {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !isStandaloneMode();
  } catch {
    return false;
  }
}

function getInitialInstallRecorded() {
  if (isStandaloneMode()) return true;
  try {
    return localStorage.getItem(INSTALL_RECORDED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function usePwaInstall({ notify } = {}) {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [iosInstall] = useState(detectIosInstallable);
  const [installRecorded, setInstallRecorded] = useState(getInitialInstallRecorded);

  const persistInstalled = useCallback(() => {
    setInstallRecorded(true);
    try {
      localStorage.setItem(INSTALL_RECORDED_KEY, 'true');
    } catch {
      // Storage unavailable
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (isStandaloneMode()) {
      try {
        localStorage.setItem(INSTALL_RECORDED_KEY, 'true');
      } catch {
        // Storage unavailable
      }
    }

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const handleAppInstalled = () => {
      persistInstalled();
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [persistInstalled]);

  const openInstallHelp = useCallback(() => setInstallHelpOpen(true), []);
  const closeInstallHelp = useCallback(() => setInstallHelpOpen(false), []);

  const triggerInstall = useCallback(async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
      return;
    }
    setInstallHelpOpen(true);
  }, [installPrompt]);

  const markIosInstalled = useCallback(() => {
    persistInstalled();
    setInstallHelpOpen(false);
    notify?.('Đã ghi nhận bạn đã thêm Lingua vào Màn hình chính.');
  }, [notify, persistInstalled]);

  return {
    installPrompt,
    iosInstall,
    installRecorded,
    installHelpOpen,
    setInstallHelpOpen,
    openInstallHelp,
    closeInstallHelp,
    triggerInstall,
    markIosInstalled,
  };
}
