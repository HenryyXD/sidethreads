// Starts the production build of SideThreads with the fake provider and a throwaway data folder.
import { spawn, spawnSync } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dataDir = resolve(root, 'test-results', 'e2e-data');
const shell = process.platform === 'win32';

rmSync(dataDir, { recursive: true, force: true });
mkdirSync(dataDir, { recursive: true });

if (!process.env.E2E_SKIP_BUILD) {
  const b = spawnSync('npm', ['run', 'build', '-w', 'web'], { cwd: root, stdio: 'inherit', shell });
  if (b.status !== 0) process.exit(b.status ?? 1);
}

const child = spawn('npx', ['tsx', 'server/src/main.ts'], {
  cwd: root,
  stdio: 'inherit',
  shell,
  env: {
    ...process.env,
    NODE_ENV: 'production',
    SIDETHREADS_PROVIDER: 'fake',
    SIDETHREADS_PORT: process.env.E2E_PORT ?? '4391',
    SIDETHREADS_DATA_DIR: dataDir,
  },
});
const stop = () => child.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
