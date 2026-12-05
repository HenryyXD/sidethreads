import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { classifyError, parseStreamLine } from '../../src/provider/streamEvents.ts';
import type { ProviderEvent } from '../../src/provider/types.ts';

function fixture(name: string): string[] {
  const file = fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url));
  return readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim());
}
const parseAll = (lines: string[]): ProviderEvent[] => lines.flatMap((l) => parseStreamLine(l));

describe('parseStreamLine (stream real)', () => {
  const lines = fixture('stream-ok.jsonl');
  const events = parseAll(lines);

  it('concatenação dos deltas = texto do result', () => {
    const text = events.flatMap((e) => (e.type === 'delta' ? [e.text] : [])).join('');
    const result = JSON.parse(lines.find((l) => l.includes('"type":"result"'))!).result;
    expect(text).toBe(result);
    expect(text.length).toBeGreaterThan(0);
  });

  it('tem meta com authSource plan e o modelo', () => {
    const meta = events.find((e) => e.type === 'meta');
    expect(meta).toMatchObject({ type: 'meta', authSource: 'plan' });
    expect(meta && meta.type === 'meta' && meta.model).toBeTruthy();
  });

  it('o último evento é done, com o uso informado pelo CLI (C4)', () => {
    expect(events.at(-1)).toEqual({
      type: 'done',
      usage: { model: 'claude-haiku-5-5', inputTokens: 2, outputTokens: 26, cacheReadTokens: 649, cacheWriteTokens: 3367, costUsd: 0.0006930900000000002 },
    });
    expect(events.filter((e) => e.type === 'done')).toHaveLength(1);
  });
});

describe('uso no result (C4)', () => {
  it('com mais de um modelo, fica o que gerou mais saída', () => {
    const line = JSON.stringify({
      type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.005,
      usage: { input_tokens: 2, output_tokens: 105, cache_read_input_tokens: 0, cache_creation_input_tokens: 1023 },
      modelUsage: { 'modelo-pequeno': { outputTokens: 12 }, 'modelo-grande': { outputTokens: 105 } },
    });
    expect(parseStreamLine(line)).toEqual([
      { type: 'done', usage: { model: 'modelo-grande', inputTokens: 2, outputTokens: 105, cacheReadTokens: 0, cacheWriteTokens: 1023, costUsd: 0.005 } },
    ]);
  });

  it('sem usage, done sem uso', () => {
    expect(parseStreamLine('{"type":"result","subtype":"success"}')).toEqual([{ type: 'done' }]);
  });
});

describe('parseStreamLine (entradas ruins)', () => {
  it('linha inválida → []', () => expect(parseStreamLine('lixo{')).toEqual([]));
  it('tipo desconhecido → []', () => expect(parseStreamLine('{"type":"novo_tipo"}')).toEqual([]));
  it('linha vazia → []', () => expect(parseStreamLine('   ')).toEqual([]));
  it('JSON não-objeto → []', () => expect(parseStreamLine('42')).toEqual([]));
});

describe('apiKeySource', () => {
  const init = (src: string) => JSON.stringify({ type: 'system', subtype: 'init', model: 'm', apiKeySource: src });
  it('none → plan', () => expect(parseStreamLine(init('none'))).toEqual([{ type: 'meta', model: 'm', authSource: 'plan' }]));
  it('ANTHROPIC_API_KEY → api-key', () => expect(parseStreamLine(init('ANTHROPIC_API_KEY'))[0]).toMatchObject({ authSource: 'api-key' }));
  it('/login managed key → api-key (cobrança de Console)', () => expect(parseStreamLine(init('/login managed key'))[0]).toMatchObject({ authSource: 'api-key' }));
  it('ausente → unknown', () => expect(parseStreamLine('{"type":"system","subtype":"init"}')[0]).toMatchObject({ authSource: 'unknown' }));
});

describe('erros', () => {
  it('limite do plano → rate-limited', () => {
    const events = parseAll(fixture('stream-rate-limit.jsonl'));
    const err = events.find((e) => e.type === 'error');
    expect(err).toMatchObject({ type: 'error', kind: 'rate-limited' });
    expect(events.some((e) => e.type === 'done')).toBe(false);
    expect(events.some((e) => e.type === 'delta')).toBe(false);
  });

  it('deslogado → not-logged-in', () => {
    const events = parseAll(fixture('stream-not-logged.jsonl'));
    expect(events.find((e) => e.type === 'error')).toMatchObject({ kind: 'not-logged-in', message: 'Not logged in · Please run /login' });
  });

  it('classifyError por texto', () => {
    expect(classifyError("'claude' não é reconhecido como um comando interno")).toBe('not-installed');
    expect(classifyError('spawn claude ENOENT')).toBe('not-installed');
    expect(classifyError('Invalid API key · Please run /login')).toBe('not-logged-in');
    expect(classifyError('Claude AI usage limit reached|1795899600')).toBe('rate-limited');
    expect(classifyError('algo estranho')).toBe('unknown');
  });
});
