import { buildApp } from './app.ts';
import { serverConfig } from './config.ts';
import { openDb } from './db/open.ts';
import { Repo } from './db/repo.ts';
import { existsSync } from 'node:fs';
import { dataDir, dbFile, runDir, webDir } from './paths.ts';
import { ClaudeCodeCliProvider, removedEnvAtBoot } from './provider/claudeCli.ts';
import { FakeProvider } from './provider/fakeProvider.ts';
import { EventBus } from './streams/bus.ts';
import { StreamManager } from './streams/manager.ts';

const config = serverConfig();
const web = webDir();
if (web && !existsSync(web)) {
  console.error(`Não achei o build do web em ${web}. Rode "npm start" na raiz (ele gera o build) ou "npm run build".`);
  process.exit(1);
}
const repo = new Repo(openDb(dbFile()));
const interrupted = repo.markInterruptedOnBoot();
// SIDETHREADS_PROVIDER=fake: respostas fixas, sem CLI (testes ponta a ponta). Qualquer outro valor usa o CLI real.
const useFake = process.env.SIDETHREADS_PROVIDER === 'fake';
const cliProvider = new ClaudeCodeCliProvider({ runDir: runDir() });
const provider = useFake ? new FakeProvider() : cliProvider;
if (useFake) console.warn('SIDETHREADS_PROVIDER=fake: as respostas são de mentira (só para testes).');
const bus = new EventBus();
const manager = new StreamManager(repo, provider, bus);

const app = buildApp({
  repo,
  manager,
  bus,
  logger: true,
  webDir: web,
  health: async () => {
    if (useFake) return { cli: { path: 'fake', version: 'fake' }, removedEnv: [], dataDir: dataDir() };
    const cli = await cliProvider.locate();
    return { cli: cli && { path: cli.path, version: cli.version }, removedEnv: removedEnvAtBoot, dataDir: dataDir() };
  },
});

if (interrupted) app.log.info(`${interrupted} card(s) interrompido(s) na última execução marcados como parados`);
if (removedEnvAtBoot.length) {
  app.log.warn(`Removidas do ambiente do CLI: ${removedEnvAtBoot.join(', ')}. As perguntas usam o login do plano, não a API.`);
}

const shutdown = async () => {
  await app.close();
  repo.db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ host: config.host, port: config.port });
if (web) console.log(`
SideThreads: http://${config.host}:${config.port}  (dados em ${dataDir()})
`);
