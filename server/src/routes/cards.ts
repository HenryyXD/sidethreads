import type { FastifyInstance } from 'fastify';
import type { AppDeps } from '../app.ts';
import { NotFoundError, idParams, type IdParams } from './schemas.ts';

const positionBody = {
  type: 'object',
  required: ['x', 'y'],
  additionalProperties: false,
  properties: { x: { type: 'number' }, y: { type: 'number' }, pinned: { type: 'boolean' } },
} as const;

export async function cardRoutes(api: FastifyInstance, { repo, manager }: AppDeps) {
  api.put<{ Params: IdParams; Body: { x: number; y: number; pinned?: boolean } }>(
    '/cards/:id/position',
    { schema: { params: idParams, body: positionBody } },
    async (req, reply) => {
      if (!repo.setCardPosition(req.params.id, req.body.x, req.body.y, req.body.pinned ?? true)) throw new NotFoundError();
      return reply.code(204).send();
    },
  );

  api.post<{ Params: IdParams }>('/cards/:id/stop', { schema: { params: idParams } }, async (req, reply) => {
    if (!repo.getCard(req.params.id)) throw new NotFoundError();
    manager.stop(req.params.id);
    return reply.code(204).send();
  });

  api.post<{ Params: IdParams }>('/cards/:id/retry', { schema: { params: idParams } }, async (req, reply) => {
    manager.retry(req.params.id);
    return reply.code(204).send();
  });
}
