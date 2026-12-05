/** Variáveis que fariam o CLI cobrar por API em vez do plano. */
export const STRIPPED_ENV = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_USE_BEDROCK',
  'CLAUDE_CODE_USE_VERTEX',
] as const;

/**
 * Flags do modo "só conversa" (spec §8). Nunca `--bare`: ele pula o login do plano.
 * `--system-prompt` substitui o prompt de agente do Claude Code; nunca `--append-system-prompt`.
 */
export function buildCliArgs(model: string, systemPrompt: string): string[] {
  const args = [
    '-p',
    '--output-format', 'stream-json',
    '--include-partial-messages',
    '--verbose',
    '--no-session-persistence',
    '--tools', '',
    '--setting-sources', '',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--model', model,
    '--system-prompt', systemPrompt,
  ];
  return args;
}

export function buildChildEnv(env: NodeJS.ProcessEnv): { env: NodeJS.ProcessEnv; removed: string[] } {
  const out: NodeJS.ProcessEnv = { ...env };
  const removed: string[] = [];
  const strip = new Set<string>(STRIPPED_ENV);
  for (const key of Object.keys(out)) {
    // No Windows o nome da variável não diferencia maiúsculas.
    if (strip.has(key.toUpperCase()) && out[key] !== undefined) {
      removed.push(key);
      delete out[key];
    }
  }
  return { env: out, removed };
}
