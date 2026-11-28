import { useSyncExternalStore } from 'react';
import en from './en.json';
import ptBR from './pt-BR.json';

export type Locale = 'pt-BR' | 'en';
export type MessageKey = keyof typeof ptBR;
export type Vars = Record<string, string | number>;
export type Translate = (key: MessageKey, vars?: Vars) => string;

const dictionaries: Record<Locale, Record<string, string>> = { 'pt-BR': ptBR, en };
const STORAGE_KEY = 'sidethreads.locale';

export function createTranslator(locale: Locale): Translate {
  const dict = dictionaries[locale];
  return (key, vars) => {
    const template = dict[key] ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
  };
}

function detectLocale(): Locale {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (saved === 'pt-BR' || saved === 'en') return saved;
  } catch {
    // sem localStorage
  }
  const nav = globalThis.navigator?.language ?? 'pt-BR';
  return nav.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en';
}

let current: Locale = detectLocale();
let translate = createTranslator(current);
const listeners = new Set<() => void>();

export const t: Translate = (key, vars) => translate(key, vars);
export const getLocale = () => current;

export function setLocale(locale: Locale) {
  current = locale;
  translate = createTranslator(locale);
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // ignora
  }
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Hook: re-renderiza quando o idioma muda. */
export function useT(): Translate {
  useSyncExternalStore(subscribe, getLocale, getLocale);
  return t;
}
