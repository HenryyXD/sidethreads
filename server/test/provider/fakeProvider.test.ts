import { describe, expect, it } from 'vitest';
import { FakeProvider } from '../../src/provider/fakeProvider.ts';
import type { ProviderEvent } from '../../src/provider/types.ts';

async function run(question: string, signal = new AbortController().signal) {
  const out: ProviderEvent[] = [];
  for await (const e of new FakeProvider(0).stream({ messages: [{ role: 'user', text: question }], model: 'sonnet', signal })) out.push(e);
  return out;
}
const text = (evs: ProviderEvent[]) => evs.flatMap((e) => (e.type === 'delta' ? [e.text] : [])).join('');

describe('FakeProvider', () => {
  it('responde com a pergunta repetida, avisa o plano e termina com uso', async () => {
    const evs = await run('Olá?');
    expect(evs[0]).toMatchObject({ type: 'meta', authSource: 'plan' });
    expect(text(evs)).toContain('Olá?');
    expect(evs.at(-1)).toMatchObject({ type: 'done', usage: { outputTokens: expect.any(Number) } });
  });
  it('[long] traz bloco de código; [error] falha', async () => {
    expect(text(await run('x [long]'))).toContain('```ts');
    expect((await run('x [error]')).at(-1)).toMatchObject({ type: 'error' });
  });
  it('para quando o sinal aborta', async () => {
    const ac = new AbortController();
    const out: ProviderEvent[] = [];
    for await (const e of new FakeProvider(0).stream({ messages: [{ role: 'user', text: '[slow]' }], model: 'sonnet', signal: ac.signal })) {
      out.push(e);
      if (out.length === 3) ac.abort();
    }
    expect(out.some((e) => e.type === 'done')).toBe(false);
    expect(out.length).toBeLessThan(10);
  });
});
