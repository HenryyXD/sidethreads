import type { FastifyInstance } from 'fastify';
import type { AppDeps } from '../app.ts';

export interface Health {
  cli: { path: string; version: string } | null;
  removedEnv: string[];
  dataDir: string;
}

export async function healthRoutes(api: FastifyInstance, { health }: AppDeps) {
  api.get('/health', async () => health());
}
