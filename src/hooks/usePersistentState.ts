import { useEffect, useState } from 'react';

/**
 * Petite persistance localStorage pour le layout de l'éditeur.
 * Les valeurs sont stockées en JSON et relues au premier rendu, ce qui permet
 * de retrouver le même agencement après un refresh ou une nouvelle session.
 */
export function readStoredLayout<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStoredLayout<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / mode privé : on ignore */
  }
}

export function usePersistentState<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    const fallback = typeof initial === 'function' ? (initial as () => T)() : initial;
    return readStoredLayout(key, fallback);
  });

  useEffect(() => {
    writeStoredLayout(key, value);
  }, [key, value]);

  return [value, setValue] as const;
}
