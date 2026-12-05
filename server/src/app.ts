import Fastify, { type FastifyInstance } from 'fastify';
import { isLocalHost, isLocalOrigin } from './config.ts';
import type { Repo } from './db/repo.ts';
import { canvasRoutes } from './routes/canvases.ts';
import { cardRoutes } from './routes/cards.ts';
import { eventRoutes } from './routes/events.ts';
import { healthRoutes, type Health } from './routes/health.ts';
import { projectRoutes } from './routes/projects.ts';
import { staticRoutes } from './routes/static.ts';
import { NotFoundError } from './routes/schemas.ts';
import type { EventBus } from './streams/bus.ts';
import { BusyColumnError, CardNotFoundError, InvalidChangeError, type StreamManager } from './streams/manager.ts';

export interface AppDeps {
  repo: Repo;
  manager: StreamManager;
  bus: EventBus;
  health: () => Promise<Health>;
  heartbeatMs?: number;
  logger?: boolean;
  /** Pasta do build do web (produção); sem ela só a API é servida. */
  webDir?: string;
}

export function buildApp(deps: AppDeps): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? false, bodyLimit: 2 * 1024 * 1024 });

  app.addHook('onRequest', async (req, reply) => {
    if (!isLocalHost(req.headers.host) || !isLocalOrigin(req.headers.origin)) {
      return reply.code(403).send({ error: 'origem não permitida', code: 'forbidden' });
    }
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof BusyColumnError) return reply.code(409).send({ error: err.message, code: 'busy' });
    if (err instanceof InvalidChangeError) return reply.code(409).send({ error: err.message, code: err.code });
    if (err instanceof CardNotFoundError || err instanceof NotFoundError) return reply.code(404).send({ error: err.message, code: 'not_found' });
    const e = err as { validation?: unknown; statusCode?: number; message?: string };
    if (e.validation) return reply.code(400).send({ error: e.message, code: 'invalid' });
    if (e.statusCode && e.statusCode < 500) return reply.code(e.statusCode).send({ error: e.message, code: e.statusCode === 404 ? 'not_found' : 'invalid' });
    app.log.error(err);
    return reply.code(500).send({ error: 'erro interno', code: 'internal' });
  });

  app.register(
    async (api) => {
      await projectRoutes(api, deps);
      await canvasRoutes(api, deps);
      await cardRoutes(api, deps);
      await eventRoutes(api, deps);
      await healthRoutes(api, deps);
    },
    { prefix: '/api' },
  );
  if (deps.webDir) {
    const webDir = deps.webDir;
    app.register(async (web) => staticRoutes(web, webDir));
  }
  return app;
}
