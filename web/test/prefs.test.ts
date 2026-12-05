import { describe, expect, it } from 'vitest';
import { FALLBACK_MODEL, readDefaultModel, writeDefaultModel } from '../src/settings/prefs.ts';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('modelo padrão de canvas novo', () => {
  it('sem nada salvo, usa sonnet', () => {
    expect(readDefaultModel(mem())).toBe(FALLBACK_MODEL);
    expect(readDefaultModel(null)).toBe(FALLBACK_MODEL);
  });

  it('salva e lê o modelo escolhido', () => {
    const s = mem();
    expect(writeDefaultModel('opus', s)).toBe(true);
    expect(readDefaultModel(s)).toBe('opus');
  });

  it('recusa nomes que o servidor recusaria (ex.: começando com -)', () => {
    const s = mem();
    expect(writeDefaultModel('--tools', s)).toBe(false);
    s.setItem('sidethreads.defaultModel', '--tools');
    expect(readDefaultModel(s)).toBe(FALLBACK_MODEL);
  });
});
