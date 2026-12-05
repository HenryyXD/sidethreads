import { useSyncExternalStore } from 'react';

/** Preferências guardadas no navegador: tema e modelo padrão de canvas novo. */

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;
const store = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

// Mesmo formato aceito pelo servidor em --model (nunca começa com '-').
const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._[\]-]{0,63}$/;
const MODEL_KEY = 'sidethreads.defaultModel';
export const FALLBACK_MODEL = 'sonnet';

export function readDefaultModel(s: Storage | null = store()): string {
  try {
    const v = s?.getItem(MODEL_KEY);
    return v && MODEL_RE.test(v) ? v : FALLBACK_MODEL;
  } catch {
    return FALLBACK_MODEL;
  }
}

export function writeDefaultModel(model: string, s: Storage | null = store()): boolean {
  if (!MODEL_RE.test(model)) return false;
  try {
    s?.setItem(MODEL_KEY, model);
  } catch {
    // ignora
  }
  emit();
  return true;
}

export type Theme = 'dark' | 'light';
const THEME_KEY = 'sidethreads.theme';

export const getTheme = (): Theme => (globalThis.document?.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    store()?.setItem(THEME_KEY, theme);
  } catch {
    // ignora
  }
  emit();
}

const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export const useTheme = () => useSyncExternalStore(subscribe, getTheme);
export const useDefaultModel = () => useSyncExternalStore(subscribe, () => readDefaultModel());
