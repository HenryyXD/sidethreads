import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClaudeCodeCliProvider } from '../../src/provider/claudeCli.ts';
import { cmdShimCommandLine, resolveCmdShim } from '../../src/provider/locateCli.ts';
import { SYSTEM_PROMPT } from '../../src/provider/promptFormat.ts';
import type { ProviderEvent } from '../../src/provider/types.ts';

const fake = fileURLToPath(new URL('../fixtures/fake-claude.mjs', import.meta.url));
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
function scratch() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'st test ')); // com espaço de propósito
  dirs.push(d);
  return d;
}

function provider(mode: string, report: string, runDir = path.join(scratch(), 'run')) {
  return new ClaudeCodeCliProvider({
    runDir,
    locate: async () => ({ path: process.execPath, prefixArgs: [fake], viaCmdShim: false, version: 'fake' }),
    env: { ...process.env, FAKE_MODE: mode, FAKE_REPORT: report, ANTHROPIC_API_KEY: 'sk-test-nao-usar' },
  });
}

async function collect(p: ClaudeCodeCliProvider, question: string, signal = new AbortController().signal) {
  const evs: ProviderEvent[] = [];
  for await (const e of p.stream({ messages: [{ role: 'user', text: question }], model: 'haiku', signal })) evs.push(e);
  return evs;
}

describe('ClaudeCodeCliProvider (CLI falso)', () => {
  it('acentos e emoji chegam intactos no stdin; flags certas; sem API key; pasta de trabalho fixa', async () => {
    const report = path.join(scratch(), 'r.json');
    const runDir = path.join(scratch(), 'run');
    const evs = await collect(provider('ok', report, runDir), 'Explique a ação do coração 💡');
    const r = JSON.parse(readFileSync(report, 'utf8'));
    expect(r.stdin).toContain('Explique a ação do coração 💡');
    expect(evs.filter((e) => e.type === 'delta').map((e) => e.type === 'delta' && e.text).join('')).toContain('coração 💡');
    expect(evs.at(-1)).toEqual({ type: 'done' });
    expect(r.argv).not.toContain('--bare');
    expect(r.argv).toEqual(expect.arrayContaining(['-p', '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands']));
    expect(r.argv[r.argv.indexOf('--tools') + 1]).toBe('');
    expect(r.hasApiKey).toBe(false);
    expect(r.argv[r.argv.indexOf('--system-prompt') + 1]).toBe(SYSTEM_PROMPT);
    expect(r.argv).not.toContain('--append-system-prompt');
    // macOS reports /var/... as /private/var/... (symlink), so compare real paths.
    expect(realpathSync(r.cwd)).toBe(realpathSync(runDir));
    expect(readdirSync(runDir)).toEqual([]);
  });

  it('origem da chave ≠ plano → erro api-key-env', async () => {
    const evs = await collect(provider('apikey', path.join(scratch(), 'r.json')), 'oi');
    expect(evs.some((e) => e.type === 'delta')).toBe(false);
    expect(evs.at(-1)).toMatchObject({ type: 'error', kind: 'api-key-env' });
  });

  it('sem evento init (origem desconhecida) → interrompe antes de qualquer texto (revisão final #4)', async () => {
    const evs = await collect(provider('nometa', path.join(scratch(), 'r.json')), 'oi');
    expect(evs.some((e) => e.type === 'delta' || e.type === 'done')).toBe(false);
    expect(evs.at(-1)).toMatchObject({ type: 'error', kind: 'api-key-env' });
  });

  it('deslogado → erro not-logged-in legível', async () => {
    const evs = await collect(provider('notlogged', path.join(scratch(), 'r.json')), 'oi');
    expect(evs.at(-1)).toMatchObject({ type: 'error', kind: 'not-logged-in' });
  });

  it('parar mata o processo e encerra o stream sem erro', async () => {
    const report = path.join(scratch(), 'r.json');
    const ac = new AbortController();
    const p = provider('sleep', report);
    const evs: ProviderEvent[] = [];
    const run = (async () => {
      for await (const e of p.stream({ messages: [{ role: 'user', text: 'oi' }], model: 'haiku', signal: ac.signal })) {
        evs.push(e);
        if (e.type === 'delta') ac.abort();
      }
    })();
    await run;
    const r = JSON.parse(readFileSync(report, 'utf8'));
    expect(evs.some((e) => e.type === 'error' || e.type === 'done')).toBe(false);
    await vi.waitFor(() => expect(() => process.kill(r.pid, 0)).toThrow(), { timeout: 5000 });
  }, 15000);
});

describe('shim .cmd com espaço no caminho (revisão final #2)', () => {
  it.runIf(process.platform === 'win32')('resolveCmdShim acha o .js do npm num caminho com espaço', () => {
    const dir = scratch();
    const js = path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
    mkdirSync(path.dirname(js), { recursive: true });
    writeFileSync(js, '');
    const shim = path.join(dir, 'claude.cmd');
    const content = String.raw`@ECHO off
"%_prog%"  "%dp0%\node_modules\@anthropic-ai\claude-code\cli.js" %*
`;
    expect(resolveCmdShim(shim, content)).toEqual({ path: process.execPath, prefixArgs: [js] });
  });

  it('linha do cmd.exe: caminho com espaço e argumentos vazios entre aspas, dentro de um par externo', () => {
    const line = cmdShimCommandLine(String.raw`C:\Users\Jane Doe\AppData\Roaming\npm\claude.cmd`, ['-p', '--tools', '', '--model', 'haiku']);
    expect(line).toBe(String.raw`/d /s /c ""C:\Users\Jane Doe\AppData\Roaming\npm\claude.cmd" -p --tools "" --model haiku"`);
  });
});

describe('killTree', () => {
  it('mata o processo e o neto que ele abriu', async () => {
    const { spawn } = await import('node:child_process');
    const { killTree } = await import('../../src/provider/claudeCli.ts');
    const parent = spawn(
      process.execPath,
      [
        '-e',
        "const {spawn}=require('node:child_process');const g=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});console.log(g.pid);setInterval(()=>{},1000)",
      ],
      { stdio: ['ignore', 'pipe', 'ignore'], detached: process.platform !== 'win32', windowsHide: true },
    );
    const grandchild = await new Promise<number>((resolve) => parent.stdout!.once('data', (d: Buffer) => resolve(Number(String(d).trim()))));
    const exited = new Promise<void>((resolve) => parent.once('close', () => resolve()));
    killTree(parent);
    await exited;
    const alive = (pid: number) => {
      try {
        process.kill(pid, 0);
        return true;
      } catch {
        return false;
      }
    };
    await vi.waitFor(() => expect(alive(grandchild)).toBe(false), { timeout: 5000 });
  }, 15_000);
});
