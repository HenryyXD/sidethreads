import type { FastifyInstance } from 'fastify';
import type { AppDeps } from '../app.ts';

export type { Health } from '@sidethreads/shared';
import type { Health } from '@sidethreads/shared';

export async function healthRoutes(api: FastifyInstance, { health }: AppDeps) {
  api.get('/health', async () => health());
}
