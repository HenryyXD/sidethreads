// `npm start`: gera o build do web e sobe o servidor em 127.0.0.1:4317 servindo tudo, com os dados em ~/.sidethreads.
import { spawn, spawnSync } from 'node:child_process';

// Argumentos fixos, sem texto do usuário: shell só para achar o npm.cmd/npx.cmd no Windows.
const build = spawnSync('npm run build -w web', { stdio: 'inherit', shell: true });
if (build.status !== 0) process.exit(build.status ?? 1);

const server = spawn('npx tsx server/src/main.ts', {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, NODE_ENV: 'production' },
});
server.on('exit', (code) => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.kill(sig));
