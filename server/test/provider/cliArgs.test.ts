import { describe, expect, it } from 'vitest';
import { buildChildEnv, buildCliArgs } from '../../src/provider/cliArgs.ts';
import { SYSTEM_PROMPT } from '../../src/provider/promptFormat.ts';

const pairAfter = (args: string[], flag: string) => args[args.indexOf(flag) + 1];

describe('buildCliArgs', () => {
  it('contém as flags do plano e nunca --bare', () => {
    const args = buildCliArgs('sonnet', SYSTEM_PROMPT);
    for (const f of ['-p', '--include-partial-messages', '--verbose', '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands']) {
      expect(args).toContain(f);
    }
    expect(pairAfter(args, '--output-format')).toBe('stream-json');
    expect(pairAfter(args, '--tools')).toBe('');
    expect(pairAfter(args, '--setting-sources')).toBe('');
    expect(pairAfter(args, '--model')).toBe('sonnet');
    expect(args).not.toContain('--bare');
  });

  it('substitui o prompt de sistema (--system-prompt) e nunca só acrescenta', () => {
    const args = buildCliArgs('haiku', 'prompt X');
    expect(pairAfter(args, '--system-prompt')).toBe('prompt X');
    expect(args.some((a) => a.startsWith('--append-system-prompt'))).toBe(false);
  });
});

describe('buildChildEnv', () => {
  it('remove chaves de API e mantém o resto', () => {
    const { env, removed } = buildChildEnv({ ANTHROPIC_API_KEY: 'x', ANTHROPIC_AUTH_TOKEN: 'y', PATH: 'p' });
    expect(env).toEqual({ PATH: 'p' });
    expect(removed).toEqual(['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']);
  });

  it('remove Bedrock/Vertex e mantém CLAUDE_CONFIG_DIR', () => {
    const { env, removed } = buildChildEnv({ CLAUDE_CODE_USE_BEDROCK: '1', CLAUDE_CODE_USE_VERTEX: '1', CLAUDE_CONFIG_DIR: 'c' });
    expect(env).toEqual({ CLAUDE_CONFIG_DIR: 'c' });
    expect(removed).toEqual(['CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX']);
  });

  it('não modifica o objeto recebido', () => {
    const src = { ANTHROPIC_API_KEY: 'x' };
    buildChildEnv(src);
    expect(src).toEqual({ ANTHROPIC_API_KEY: 'x' });
  });
});
