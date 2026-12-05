import type { ContextMessage } from '@sidethreads/shared';

export type AuthSource = 'plan' | 'api-key' | 'unknown';
export type ProviderErrorKind = 'not-installed' | 'not-logged-in' | 'rate-limited' | 'api-key-env' | 'unknown';

/** O que o CLI informa no fim (linha `result`). */
export interface RunUsage {
  model?: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd?: number;
}

export type ProviderEvent =
  | { type: 'meta'; model?: string; authSource: AuthSource }
  | { type: 'delta'; text: string }
  | { type: 'done'; usage?: RunUsage }
  | { type: 'error'; kind: ProviderErrorKind; message: string };

export interface StreamRequest {
  messages: ContextMessage[];
  model: string;
  signal: AbortSignal;
}

export interface ModelProvider {
  id: string;
  stream(req: StreamRequest): AsyncIterable<ProviderEvent>;
}
