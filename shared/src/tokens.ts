import type { ContextMessage } from './types.ts';

/** Heurística: ~4 caracteres por token. */
export function estimateTokens(msgs: ContextMessage[]): number {
  let chars = 0;
  for (const m of msgs) chars += m.text.length;
  return Math.ceil(chars / 4);
}
