import { execFile } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export interface CliLocation {
  /** Executável a chamar com `spawn(..., { shell: false })`. */
  path: string;
  /** Argumentos que vão antes dos nossos (ex.: o script .js quando `path` é o node). */
  prefixArgs: string[];
  /** true quando só achamos um shim .cmd que não deu para resolver (exige cmd.exe). */
  viaCmdShim: boolean;
  version: string;
}

const isWin = process.platform === 'win32';

function isFile(p: string): boolean {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
}

/** Procura `name` no PATH, respeitando a ordem de extensões no Windows. */
export function whichAll(name: string, env: NodeJS.ProcessEnv = process.env): string[] {
  const dirs = (env.PATH ?? env.Path ?? '').split(path.delimiter).filter(Boolean);
  const exts = isWin ? ['.exe', '.cmd', '.bat'] : [''];
  const found: string[] = [];
  for (const ext of exts) {
    for (const dir of dirs) {
      const p = path.join(dir.replace(/^"|"$/g, ''), name + ext);
      if (isFile(p) && !found.includes(p)) found.push(p);
    }
  }
  return found;
}

/**
 * Resolve o alvo real de um shim .cmd do npm, para não passar pelo cmd.exe
 * (que reinterpretaria `<`, `>`, `&` nos argumentos).
 */
export function resolveCmdShim(cmdPath: string, content: string): { path: string; prefixArgs: string[] } | null {
  const dp0 = path.dirname(cmdPath);
  const expand = (s: string) => path.normalize(s.replace(/%~?dp0%?\\?/gi, dp0 + path.sep));
  for (const m of content.matchAll(/"([^"]*?\.exe)"/gi)) {
    if (/(^|[\\/])node\.exe$/i.test(m[1]!)) continue;
    const target = expand(m[1]!);
    if (existsSync(target)) return { path: target, prefixArgs: [] };
  }
  for (const m of content.matchAll(/"([^"]*?\.(?:c|m)?js)"/gi)) {
    const target = expand(m[1]!);
    if (existsSync(target)) return { path: process.execPath, prefixArgs: [target] };
  }
  return null;
}

/**
 * Linha de comando literal para `cmd.exe` rodar um shim .cmd (usar com `windowsVerbatimArguments`).
 * Com /s o cmd tira só o primeiro e o último `"`; dentro, o caminho e os argumentos vazios ou com
 * espaço/metacaracteres vão entre aspas. Os argumentos são flags fixas do app, nunca texto do usuário.
 */
export function cmdShimCommandLine(file: string, args: string[]): string {
  const q = (a: string) => (a === '' || /[\s&|<>^()"]/.test(a) ? `"${a}"` : a);
  return `/d /s /c "${[`"${file}"`, ...args.map(q)].join(' ')}"`;
}

function run(file: string, args: string[], verbatim = false): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, timeout: 15000, windowsVerbatimArguments: verbatim }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

export async function locateCli(env: NodeJS.ProcessEnv = process.env): Promise<CliLocation | null> {
  for (const candidate of whichAll('claude', env)) {
    let loc: Omit<CliLocation, 'version'>;
    if (isWin && /\.(cmd|bat)$/i.test(candidate)) {
      const resolved = resolveCmdShim(candidate, readFileSync(candidate, 'utf8'));
      loc = resolved ? { ...resolved, viaCmdShim: false } : { path: candidate, prefixArgs: [], viaCmdShim: true };
    } else {
      loc = { path: candidate, prefixArgs: [], viaCmdShim: false };
    }
    try {
      const out = loc.viaCmdShim
        ? await run(env.ComSpec ?? 'cmd.exe', [cmdShimCommandLine(loc.path, ['--version'])], true)
        : await run(loc.path, [...loc.prefixArgs, '--version']);
      return { ...loc, version: out.trim().split(/\s+/)[0] ?? '' };
    } catch {
      // tenta o próximo candidato
    }
  }
  return null;
}
