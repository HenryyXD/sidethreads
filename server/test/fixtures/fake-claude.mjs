// CLI falso para testar o ClaudeCodeCliProvider sem chamar o Claude Code de verdade.
// Modo em FAKE_MODE: ok | apikey | nometa | sleep | notlogged. Relatório (cwd, argv, pid, env) em FAKE_REPORT.
import { writeFileSync } from 'node:fs';

const mode = process.env.FAKE_MODE ?? 'ok';
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
const chunks = [];
process.stdin.on('data', (c) => chunks.push(c));
process.stdin.on('end', () => {
  const stdin = Buffer.concat(chunks).toString('utf8');
  if (process.env.FAKE_REPORT) {
    writeFileSync(
      process.env.FAKE_REPORT,
      JSON.stringify({ cwd: process.cwd(), argv: process.argv.slice(2), pid: process.pid, hasApiKey: 'ANTHROPIC_API_KEY' in process.env, stdin }),
    );
  }
  if (mode === 'notlogged') {
    process.stderr.write('Invalid API key · Please run /login\n');
    process.exit(1);
  }
  if (mode !== 'nometa') out({ type: 'system', subtype: 'init', apiKeySource: mode === 'apikey' ? 'ANTHROPIC_API_KEY' : 'none', model: 'fake' });
  out({ type: 'stream_event', event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: `eco:${stdin.slice(-40)}` } } });
  if (mode === 'sleep') {
    setTimeout(() => out({ type: 'result', subtype: 'success', is_error: false, result: 'tarde' }), 30_000);
    return;
  }
  out({ type: 'result', subtype: 'success', is_error: false, result: 'ok' });
});
