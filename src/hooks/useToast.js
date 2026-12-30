import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_DURATION_MS = 3500;

export function useToast(durationMs = DEFAULT_DURATION_MS) {
  const [notice, setNotice] = useState('');
  const timerRef = useRef(null);

  const clearNotice = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setNotice('');
  }, []);

  const notify = useCallback(
    (text) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setNotice(text);
      if (text) {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setNotice('');
        }, durationMs);
      }
    },
    [durationMs],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  return { notice, notify, clearNotice };
}
