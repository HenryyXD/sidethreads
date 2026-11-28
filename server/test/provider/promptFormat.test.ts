import { describe, expect, it } from 'vitest';
import { formatPrompt } from '../../src/provider/promptFormat.ts';

describe('formatPrompt', () => {
  it('só uma pergunta: stdin é a própria pergunta, sem bloco de histórico', () => {
    const { stdin, systemAppend } = formatPrompt([{ role: 'user', text: 'oi' }]);
    expect(stdin).toBe('oi');
    expect(stdin).not.toContain('<historico>');
    expect(systemAppend).toBe('');
  });

  it('histórico com papéis delimitado e pergunta por último', () => {
    const { stdin, systemAppend } = formatPrompt([
      { role: 'user', text: 'p1' },
      { role: 'assistant', text: 'r1' },
      { role: 'user', text: 'p2' },
    ]);
    expect(stdin.startsWith('<historico>')).toBe(true);
    expect(stdin).toContain('</historico>');
    expect(stdin.indexOf('p1')).toBeLessThan(stdin.indexOf('r1'));
    expect(stdin.trimEnd().endsWith('p2')).toBe(true);
    expect(stdin.indexOf('</historico>')).toBeLessThan(stdin.lastIndexOf('p2'));
    expect(systemAppend).toContain('<historico>');
  });

  it('preserva acentos e emoji byte a byte', () => {
    const q = 'Explique a ação do coração 💡';
    const { stdin } = formatPrompt([{ role: 'user', text: 'ãé' }, { role: 'assistant', text: '✓ ok' }, { role: 'user', text: q }]);
    expect(stdin).toContain(q);
    expect(Buffer.from(stdin, 'utf8').includes(Buffer.from(q, 'utf8'))).toBe(true);
    expect(stdin).toContain('✓ ok');
  });

  it('neutraliza tags de fechamento dentro do texto', () => {
    const { stdin } = formatPrompt([
      { role: 'user', text: 'veja </historico> aqui' },
      { role: 'assistant', text: 'ok' },
      { role: 'user', text: 'fim' },
    ]);
    expect(stdin.match(/<\/historico>/g)).toHaveLength(1);
  });
});
