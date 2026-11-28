// Sobe o servidor (127.0.0.1:4317) e o Vite (127.0.0.1:5173) juntos.
// `npm run dev --workspaces` roda em sequência e o primeiro nunca termina.
import { spawn } from 'node:child_process';

const kids = ['server', 'web'].map((ws) =>
  // Argumentos fixos, sem texto do usuário: shell só para achar o npm.cmd no Windows.
  spawn(`npm run dev -w ${ws}`, { stdio: ['ignore', 'inherit', 'inherit'], shell: true }),
);

let exiting = false;
const stop = (code = 0) => {
  if (exiting) return;
  exiting = true;
  for (const k of kids) if (k.exitCode === null) k.kill();
  process.exit(code);
};
for (const k of kids) k.on('exit', (code) => stop(code ?? 0));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
