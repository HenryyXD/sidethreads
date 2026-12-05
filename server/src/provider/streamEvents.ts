import type { AuthSource, ProviderErrorKind, ProviderEvent, RunUsage } from './types.ts';

export function classifyError(text: string): ProviderErrorKind {
  if (/not recognized|não é reconhecido|ENOENT|command not found|cannot find/i.test(text)) return 'not-installed';
  if (/not logged in|\/login|invalid api key|authentication|unauthori[sz]ed|oauth token/i.test(text)) return 'not-logged-in';
  if (/usage limit|hit your limit|limit reached|rate.?limit|\b429\b/i.test(text)) return 'rate-limited';
  return 'unknown';
}

function authFrom(apiKeySource: unknown): AuthSource {
  if (typeof apiKeySource !== 'string') return 'unknown';
  // "none" = sem API key: o CLI usa o login do plano (OAuth).
  return apiKeySource === 'none' ? 'plan' : 'api-key';
}

const ERROR_CODES: Record<string, ProviderErrorKind> = {
  authentication_failed: 'not-logged-in',
  rate_limit: 'rate-limited',
};

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function messageText(msg: unknown): string {
  if (!isObj(msg) || !Array.isArray(msg.content)) return '';
  return msg.content
    .map((b) => (isObj(b) && b.type === 'text' && typeof b.text === 'string' ? b.text : ''))
    .join('');
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * Palpite do modelo pelo `modelUsage`, só para quando faltar o `init`: o CLI também lista chamadas internas
 * (um Haiku que às vezes gera mais saída que a resposta), então o modelo certo é o do `init`.
 */
function mainModel(mu: unknown): string | undefined {
  if (!isObj(mu)) return undefined;
  let best: string | undefined;
  let bestOut = -1;
  for (const [name, v] of Object.entries(mu)) {
    const out = isObj(v) ? num(v.outputTokens) : 0;
    if (out > bestOut) {
      best = name;
      bestOut = out;
    }
  }
  return best;
}

function usageFrom(o: Record<string, unknown>): RunUsage | undefined {
  const u = o.usage;
  if (!isObj(u)) return undefined;
  const cost = o.total_cost_usd;
  const model = mainModel(o.modelUsage);
  return {
    ...(model ? { model } : {}),
    inputTokens: num(u.input_tokens),
    outputTokens: num(u.output_tokens),
    cacheReadTokens: num(u.cache_read_input_tokens),
    cacheWriteTokens: num(u.cache_creation_input_tokens),
    ...(typeof cost === 'number' && Number.isFinite(cost) ? { costUsd: cost } : {}),
  };
}

/** Traduz uma linha do `--output-format stream-json` em eventos do provider. Nunca lança. */
export function parseStreamLine(line: string): ProviderEvent[] {
  if (!line.trim()) return [];
  let o: unknown;
  try {
    o = JSON.parse(line);
  } catch {
    return [];
  }
  if (!isObj(o)) return [];

  switch (o.type) {
    case 'system': {
      if (o.subtype !== 'init') return [];
      const model = typeof o.model === 'string' ? o.model : undefined;
      return [{ type: 'meta', ...(model ? { model } : {}), authSource: authFrom(o.apiKeySource) }];
    }
    case 'stream_event': {
      if (o.parent_tool_use_id) return [];
      const ev = o.event;
      if (!isObj(ev) || ev.type !== 'content_block_delta') return [];
      const d = ev.delta;
      if (isObj(d) && d.type === 'text_delta' && typeof d.text === 'string' && d.text) return [{ type: 'delta', text: d.text }];
      return [];
    }
    case 'assistant': {
      if (typeof o.error !== 'string') return [];
      const message = messageText(o.message) || o.error;
      return [{ type: 'error', kind: ERROR_CODES[o.error] ?? classifyError(message), message }];
    }
    case 'result': {
      if (o.is_error === true || (typeof o.subtype === 'string' && o.subtype.startsWith('error'))) {
        const message = typeof o.result === 'string' && o.result ? o.result : String(o.subtype ?? 'erro');
        return [{ type: 'error', kind: classifyError(message), message }];
      }
      const usage = usageFrom(o);
      return [usage ? { type: 'done', usage } : { type: 'done' }];
    }
    default:
      return [];
  }
}
