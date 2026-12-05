import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Pasta de dados: SIDETHREADS_DATA_DIR, ou ~/.sidethreads em produção, ou <repo>/.data no desenvolvimento. */
export function dataDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.SIDETHREADS_DATA_DIR) return path.resolve(env.SIDETHREADS_DATA_DIR);
  return env.NODE_ENV === 'production' ? path.join(os.homedir(), '.sidethreads') : path.join(repoRoot, '.data');
}

export const dbFile = (env: NodeJS.ProcessEnv = process.env) => path.join(dataDir(env), 'sidethreads.db');

/** Build do web servido pela 4317: SIDETHREADS_WEB_DIR, ou <repo>/web/dist em produção; no desenvolvimento quem serve é o Vite. */
export function webDir(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.SIDETHREADS_WEB_DIR) return path.resolve(env.SIDETHREADS_WEB_DIR);
  return env.NODE_ENV === 'production' ? path.join(repoRoot, 'web', 'dist') : undefined;
}

/** Pasta de trabalho fixa e vazia do CLI (o CLI roda sem ferramentas, então nada entra nela). */
export const runDir = (env: NodeJS.ProcessEnv = process.env) => path.join(dataDir(env), 'run');
