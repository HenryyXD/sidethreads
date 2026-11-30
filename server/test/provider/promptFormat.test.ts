import { describe, expect, it } from 'vitest';
import { formatPrompt, SYSTEM_PROMPT } from '../../src/provider/promptFormat.ts';

describe('formatPrompt', () => {
  it('só uma pergunta: stdin é a própria pergunta, sem bloco de histórico', () => {
    const { stdin } = formatPrompt([{ role: 'user', text: 'oi' }]);
    expect(stdin).toBe('oi');
    expect(stdin).not.toContain('<historico>');
  });

  it('histórico com papéis delimitado e pergunta por último', () => {
    const { stdin } = formatPrompt([
      { role: 'user', text: 'p1' },
      { role: 'assistant', text: 'r1' },
      { role: 'user', text: 'p2' },
    ]);
    expect(stdin.startsWith('<historico>')).toBe(true);
    expect(stdin).toContain('</historico>');
    expect(stdin.indexOf('p1')).toBeLessThan(stdin.indexOf('r1'));
    expect(stdin.trimEnd().endsWith('p2')).toBe(true);
    expect(stdin.indexOf('</historico>')).toBeLessThan(stdin.lastIndexOf('p2'));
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

describe('SYSTEM_PROMPT', () => {
  it('diz que não há ferramentas, explica o <historico> e pede Markdown', () => {
    expect(SYSTEM_PROMPT).toMatch(/no tools/i);
    expect(SYSTEM_PROMPT).toMatch(/cannot run commands/i);
    expect(SYSTEM_PROMPT).toContain('<historico>');
    expect(SYSTEM_PROMPT).toContain('<usuario>');
    expect(SYSTEM_PROMPT).toContain('<assistente>');
    expect(SYSTEM_PROMPT).toMatch(/Markdown/);
  });

  it('é fixo e passa intacto pelo cmd.exe do shim (sem " % ^ !)', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/["%^!]/);
    expect(SYSTEM_PROMPT).not.toMatch(/d{4}-d{2}-d{2}/); // nada que mude por execução, como datas
  });
});
