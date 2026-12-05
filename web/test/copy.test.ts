import { describe, expect, it } from 'vitest';
import { copyText } from '../src/components/copy.ts';

describe('copyText (B4)', () => {
  it('copia pelo clipboard', async () => {
    let got = '';
    const r = await copyText('olá', { clipboard: { writeText: async (t) => void (got = t) } });
    expect(r).toBe('copied');
    expect(got).toBe('olá');
  });

  it('clipboard negado (NotAllowedError) cai no plano B', async () => {
    const denied = { writeText: async () => { throw new DOMException('negado', 'NotAllowedError'); } };
    expect(await copyText('x', { clipboard: denied, fallback: () => true })).toBe('copied');
  });

  it('sem clipboard e sem plano B → failed, sem lançar', async () => {
    const denied = { writeText: async () => { throw new Error('negado'); } };
    expect(await copyText('x', { clipboard: denied })).toBe('failed');
    expect(await copyText('x', {})).toBe('failed');
    expect(await copyText('x', { fallback: () => { throw new Error('sem document'); } })).toBe('failed');
    expect(await copyText('x', { fallback: () => false })).toBe('failed');
  });
});
