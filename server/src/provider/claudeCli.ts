import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { buildChildEnv, buildCliArgs } from './cliArgs.ts';
import { cmdShimCommandLine, locateCli, type CliLocation } from './locateCli.ts';
import { formatPrompt, SYSTEM_PROMPT } from './promptFormat.ts';
import { classifyError, parseStreamLine } from './streamEvents.ts';
import type { ModelProvider, ProviderEvent, StreamRequest } from './types.ts';

/** Variáveis de API key encontradas no ambiente do servidor ao subir (a UI avisa). */
export const removedEnvAtBoot: string[] = buildChildEnv(process.env).removed;

const TASKKILL_TIMEOUT_MS = 5000;
const SIGKILL_AFTER_MS = 2000;

/**
 * Mata o processo do CLI e tudo o que ele abriu. Windows: `taskkill /T /F`, com tempo limite (se travar ou
 * falhar, mata ao menos o processo direto). POSIX: o filho roda num grupo próprio (`detached`), então o sinal
 * vai para o grupo todo (`-pid`); se ainda estiver vivo depois de um tempo, vem o SIGKILL.
 */
export function killTree(child: ChildProcess): void {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode !== null) return;
  const pid = child.pid;
  const direct = (signal: NodeJS.Signals) => {
    try {
      child.kill(signal);
    } catch {
      // já saiu
    }
  };
  if (process.platform === 'win32') {
    const tk = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore', timeout: TASKKILL_TIMEOUT_MS });
    tk.on('error', () => direct('SIGKILL'));
    tk.on('close', (code) => {
      if (code !== 0) direct('SIGKILL');
    });
    return;
  }
  const group = (signal: NodeJS.Signals) => {
    try {
      process.kill(-pid, signal);
    } catch {
      direct(signal);
    }
  };
  group('SIGTERM');
  setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) group('SIGKILL');
  }, SIGKILL_AFTER_MS).unref();
}

type Item = ProviderEvent | { type: 'exit'; code: number | null; spawnError?: string };

/** Fila assíncrona simples para transformar callbacks em AsyncIterable. */
class Channel<T> {
  private items: T[] = [];
  private waiters: ((r: IteratorResult<T, undefined>) => void)[] = [];
  private closed = false;
  push(item: T) {
    if (this.closed) return;
    const w = this.waiters.shift();
    if (w) w({ value: item, done: false });
    else this.items.push(item);
  }
  close() {
    this.closed = true;
    for (const w of this.waiters.splice(0)) w({ value: undefined, done: true });
  }
  next(): Promise<IteratorResult<T, undefined>> {
    if (this.items.length) return Promise.resolve({ value: this.items.shift()!, done: false });
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((r) => this.waiters.push(r));
  }
}

export interface ClaudeCliOptions {
  locate?: () => Promise<CliLocation | null>;
  env?: NodeJS.ProcessEnv;
  /**
   * Pasta de trabalho do CLI: fixa e vazia (sem ferramentas, nada é lido nem escrito nela).
   * Fixa para o prompt não mudar a cada pergunta; várias perguntas em paralelo podem dividi-la.
   */
  runDir?: string;
}

export class ClaudeCodeCliProvider implements ModelProvider {
  readonly id = 'claude-code-cli';
  private cli: Promise<CliLocation | null> | null = null;
  constructor(private opts: ClaudeCliOptions = {}) {}

  locate(): Promise<CliLocation | null> {
    if (!this.cli) {
      this.cli = (this.opts.locate ?? (() => locateCli(this.opts.env)))().then((c) => {
        if (!c) this.cli = null; // tenta de novo na próxima pergunta
        return c;
      });
    }
    return this.cli;
  }

  async *stream(req: StreamRequest): AsyncIterable<ProviderEvent> {
    const cli = await this.locate();
    if (!cli) {
      yield { type: 'error', kind: 'not-installed', message: 'Claude Code CLI não encontrado no PATH.' };
      return;
    }
    const { stdin: input } = formatPrompt(req.messages);
    const viaShim = cli.viaCmdShim;
    // Pelo shim .cmd os argumentos passam pelo cmd.exe: o prompt de sistema é texto fixo e sem metacaracteres.
    const args = buildCliArgs(req.model, SYSTEM_PROMPT);
    const { env } = buildChildEnv(this.opts.env ?? process.env);

    const runDir = this.opts.runDir ?? path.join(os.tmpdir(), 'sidethreads-run');
    await mkdir(runDir, { recursive: true });
    // Pelo cmd.exe a linha vai pronta e literal (windowsVerbatimArguments): assim um caminho com espaço funciona.
    const [file, fullArgs]: [string, string[]] = viaShim
      ? [env.ComSpec ?? 'cmd.exe', [cmdShimCommandLine(cli.path, args)]]
      : [cli.path, [...cli.prefixArgs, ...args]];
    const child = spawn(file, fullArgs, {
      cwd: runDir,
      windowsVerbatimArguments: viaShim,
      env,
      shell: false,
      windowsHide: true,
      detached: process.platform !== 'win32',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const chan = new Channel<Item>();
    let stderr = '';
    child.stderr!.setEncoding('utf8').on('data', (d: string) => {
      if (stderr.length < 8000) stderr += d;
    });
    const rl = createInterface({ input: child.stdout!, crlfDelay: Infinity });
    rl.on('line', (line) => {
      for (const ev of parseStreamLine(line)) chan.push(ev);
    });
    const stdoutClosed = new Promise<void>((r) => rl.once('close', () => r()));
    let exited = false;
    child.on('error', (e) => {
      exited = true;
      chan.push({ type: 'exit', code: null, spawnError: e.message });
      chan.close();
    });
    child.on('close', (code) => {
      exited = true;
      void stdoutClosed.then(() => {
        chan.push({ type: 'exit', code });
        chan.close();
      });
    });

    const onAbort = () => killTree(child);
    if (req.signal.aborted) onAbort();
    else req.signal.addEventListener('abort', onAbort, { once: true });

    child.stdin!.on('error', () => {});
    child.stdin!.end(Buffer.from(input, 'utf8'));

    let finished = false;
    let planOk = false; // só deixa passar texto depois que o CLI confirmou o login do plano
    try {
      for (;;) {
        const { value, done } = await chan.next();
        if (done) break;
        if (value.type === 'exit') {
          if (!finished && !req.signal.aborted) {
            const msg = value.spawnError ?? (stderr.trim() || `o CLI saiu com código ${value.code} sem resposta`);
            finished = true;
            yield { type: 'error', kind: classifyError(msg), message: msg };
          }
          break;
        }
        if (finished || req.signal.aborted) continue;
        if (value.type === 'meta' && value.authSource === 'plan') planOk = true;
        const unknownSource = !planOk && (value.type === 'delta' || value.type === 'done');
        if ((value.type === 'meta' && value.authSource !== 'plan') || unknownSource) {
          finished = true;
          killTree(child);
          const source = value.type === 'meta' ? value.authSource : 'desconhecida';
          yield {
            type: 'error',
            kind: 'api-key-env',
            message: `O CLI não está usando o login do plano (origem da chave: ${source}). A pergunta foi interrompida para não gerar cobrança de API.`,
          };
          continue;
        }
        if (value.type === 'done' || value.type === 'error') finished = true;
        yield value;
      }
    } finally {
      req.signal.removeEventListener('abort', onAbort);
      if (!exited) killTree(child);
      rl.close();
    }
  }
}
