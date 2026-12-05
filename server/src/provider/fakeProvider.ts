import type { ModelProvider, ProviderEvent, StreamRequest } from './types.ts';

/**
 * Provider de mentira para os testes ponta a ponta (SIDETHREADS_PROVIDER=fake): responde com texto fixo,
 * sem chamar o CLI nem a rede, para os testes rodarem em qualquer máquina e no CI.
 * O comportamento vem de marcas na pergunta:
 *   [slow]  responde devagar (dá tempo de apertar Parar)
 *   [long]  resposta longa, com título, lista e bloco de código (o card cresce enquanto chega)
 *   [error] falha com erro do provider
 * Sem marca: uma resposta curta em Markdown que repete a pergunta.
 */
export class FakeProvider implements ModelProvider {
  readonly id = 'fake';
  constructor(private chunkDelayMs = 15) {}

  async *stream(req: StreamRequest): AsyncIterable<ProviderEvent> {
    const question = req.messages.at(-1)?.text ?? '';
    yield { type: 'meta', model: `fake-${req.model}`, authSource: 'plan' };
    if (question.includes('[error]')) {
      yield { type: 'error', kind: 'unknown', message: 'fake provider error' };
      return;
    }
    const slow = question.includes('[slow]');
    const chunks = slow ? Array.from({ length: 200 }, (_, i) => `palavra${i} `) : chunksOf(answerFor(question), 24);
    const delay = slow ? 100 : this.chunkDelayMs;
    for (const text of chunks) {
      if (req.signal.aborted) return;
      yield { type: 'delta', text };
      await sleep(delay, req.signal);
    }
    const out = chunks.join('').length;
    yield { type: 'done', usage: { model: `fake-${req.model}`, inputTokens: 120, outputTokens: Math.ceil(out / 4), cacheReadTokens: 800, cacheWriteTokens: 0, costUsd: 0.0123 } };
  }
}

function answerFor(question: string): string {
  const quoted = question.replace(/\s+/g, ' ').trim();
  if (question.includes('[long]')) {
    const para = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
    return [
      `## Long answer`,
      `You asked: ${quoted}`,
      para,
      '- first point',
      '- second point',
      '- third point',
      '```ts\nexport function add(a: number, b: number): number {\n  return a + b;\n}\n```',
      para,
      para,
      para,
    ].join('\n\n');
  }
  return `Fake answer to: **${quoted}**\n\nThis is a canned reply with a [link](https://example.com), \`inline code\` and a list:\n\n- one\n- two`;
}

function chunksOf(text: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(done, ms);
    function done() {
      signal.removeEventListener('abort', done);
      clearTimeout(t);
      resolve();
    }
    signal.addEventListener('abort', done, { once: true });
  });
}
