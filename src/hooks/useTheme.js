import { useCallback, useEffect, useState } from 'react';

const THEME_KEY = 'lingua-theme';
const TEXT_SCALE_KEY = 'lingua-text-scale';
const VALID_SCALES = new Set(['normal', 'large', 'larger']);

function getInitialDark() {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Storage unavailable
  }
  return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
}

function getInitialThemeExplicit() {
  try {
    return localStorage.getItem(THEME_KEY) !== null;
  } catch {
    return true;
  }
}

function getInitialTextScale() {
  try {
    const saved = localStorage.getItem(TEXT_SCALE_KEY);
    return saved && VALID_SCALES.has(saved) ? saved : 'normal';
  } catch {
    return 'normal';
  }
}

export function useTheme() {
  const [dark, setDark] = useState(getInitialDark);
  const [themeExplicit, setThemeExplicit] = useState(getInitialThemeExplicit);
  const [textScale, setTextScaleState] = useState(getInitialTextScale);

  const toggleDark = useCallback(() => {
    setThemeExplicit(true);
    setDark((previous) => !previous);
  }, []);

  const setTextScale = useCallback((nextScale) => {
    const normalized = VALID_SCALES.has(nextScale) ? nextScale : 'normal';
    setTextScaleState(normalized);
  }, []);

  useEffect(() => {
    if (!themeExplicit) return;
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      // Storage unavailable
    }
  }, [dark, themeExplicit]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (!themeExplicit) {
        setDark(media.matches);
      }
    };
    media.addEventListener?.('change', handleChange);
    return () => media.removeEventListener?.('change', handleChange);
  }, [themeExplicit]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.textScale = textScale;
    }
    try {
      localStorage.setItem(TEXT_SCALE_KEY, textScale);
    } catch {
      // Storage unavailable
    }
  }, [textScale]);

  return {
    dark,
    toggleDark,
    textScale,
    setTextScale,
  };
}
