import { useCallback, useEffect, useRef, useState } from 'react';
import { API_ENABLED } from '../config/env.js';
import {
  loadSession,
  loginUser,
  logoutRemote,
  logoutUser,
  registerUser,
  restoreSession,
} from '../services/auth.js';
import {
  clearLocalProgress,
  initialProgress,
  loadProgress,
  loadRemoteProgress,
  saveProgress,
  saveRemoteProgress,
} from '../services/progress.js';

function createFreshProgress() {
  return {
    ...initialProgress,
    studyDays: [],
    dailyMinutes: {},
    completedUnits: [],
    unitScores: {},
    learnedWords: [],
    reviews: {},
    scores: [],
  };
}

export function useAuthProgress({ notify } = {}) {
  const [progress, setProgressState] = useState(loadProgress);
  const [account, setAccount] = useState(() => (API_ENABLED ? null : loadSession()));
  const [authReady, setAuthReady] = useState(!API_ENABLED);
  const remoteReady = useRef(!API_ENABLED);
  const skipNextSyncRef = useRef(false);

  const setProgress = useCallback((update) => {
    setProgressState((previous) => {
      const next = typeof update === 'function' ? update(previous) : update;
      saveProgress(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!API_ENABLED) return undefined;
    let cancelled = false;

    (async () => {
      try {
        const session = await restoreSession();
        if (cancelled) return;
        setAccount(session);
        if (session) {
          try {
            const remote = await loadRemoteProgress();
            if (!cancelled && remote) {
              saveProgress(remote);
              skipNextSyncRef.current = true;
              setProgressState(remote);
            }
          } catch {
            if (!cancelled) {
              notify?.('Không tải được tiến độ từ máy chủ.');
            }
          }
        }
      } finally {
        if (!cancelled) {
          remoteReady.current = true;
          setAuthReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [notify]);

  useEffect(() => {
    if (!API_ENABLED || !authReady || !account || !remoteReady.current) return undefined;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return undefined;
    }
    const timer = window.setTimeout(() => {
      saveRemoteProgress(progress).catch(() => {
        notify?.('Tiến độ lưu trên thiết bị nhưng chưa đồng bộ được với máy chủ.');
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [progress, account, authReady, notify]);

  const submitAuth = useCallback(
    async (mode, credentials) => {
      const session =
        mode === 'register'
          ? await registerUser(credentials)
          : await loginUser(credentials);

      let syncFailed = false;
      if (API_ENABLED) {
        remoteReady.current = false;
        try {
          const remote = await loadRemoteProgress();
          if (remote) {
            saveProgress(remote);
            skipNextSyncRef.current = true;
            setProgressState(remote);
          } else {
            const local = loadProgress();
            await saveRemoteProgress(local);
            skipNextSyncRef.current = true;
          }
        } catch {
          syncFailed = true;
        } finally {
          remoteReady.current = true;
        }
      }

      setAccount(session);
      if (syncFailed) {
        notify?.('Đăng nhập thành công nhưng chưa đồng bộ được tiến độ từ máy chủ.');
      } else {
        notify?.(`Xin chào, ${session.name}!`);
      }
      return session;
    },
    [notify],
  );

  const handleLogout = useCallback(async () => {
    try {
      await logoutRemote();
    } catch {
      notify?.('Đăng xuất máy chủ thất bại. Hãy thử lại.');
      return false;
    }

    logoutUser();
    clearLocalProgress();
    const fresh = createFreshProgress();
    setProgressState(fresh);
    setAccount(null);
    remoteReady.current = true;
    notify?.('Bạn đã đăng xuất khỏi tài khoản.');
    return true;
  }, [notify]);

  return {
    account,
    authReady,
    progress,
    setProgress,
    submitAuth,
    handleLogout,
  };
}
