import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import ptBR from '../src/i18n/pt-BR.json';
import { createTranslator } from '../src/i18n/index.ts';

describe('i18n', () => {
  it('pt-BR e en têm as mesmas chaves', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ptBR).sort());
  });

  it('nenhuma tradução vazia', () => {
    for (const dict of [en, ptBR]) for (const v of Object.values(dict)) expect(String(v).trim()).not.toBe('');
  });

  it('as variáveis {x} são as mesmas nos dois idiomas', () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const k of Object.keys(ptBR) as (keyof typeof ptBR)[]) expect(vars(en[k])).toEqual(vars(ptBR[k]));
  });

  it('t interpola variáveis e cai para a chave se faltar', () => {
    const t = createTranslator('pt-BR');
    expect(t('health.removedEnv', { vars: 'ANTHROPIC_API_KEY' })).toContain('ANTHROPIC_API_KEY');
    expect(t('nao.existe' as never)).toBe('nao.existe');
  });
});
