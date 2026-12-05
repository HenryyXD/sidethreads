import type { FastifyInstance } from 'fastify';
import type { CardDetails } from '@sidethreads/shared';
import type { AppDeps } from '../app.ts';
import { NotFoundError, idParams, type IdParams } from './schemas.ts';

const positionBody = {
  type: 'object',
  required: ['x', 'y'],
  additionalProperties: false,
  properties: { x: { type: 'number' }, y: { type: 'number' }, pinned: { type: 'boolean' } },
} as const;

export async function cardRoutes(api: FastifyInstance, { repo, manager, bus }: AppDeps) {
  // Exclui o card e os descendentes: para as respostas deles antes, depois avisa as abas abertas.
  api.delete<{ Params: IdParams }>('/cards/:id', { schema: { params: idParams } }, async (req) => {
    const card = repo.getCard(req.params.id);
    if (!card) throw new NotFoundError();
    const cardIds = repo.cardSubtree(card.id);
    manager.stopCards(cardIds);
    repo.deleteCard(card.id);
    bus.emit({ cardId: card.id, canvasId: card.canvasId, kind: 'removed', cardIds });
    return { removed: cardIds };
  });

  // Detalhes do card (C4): execuções e os cards que foram de contexto. Carregado só quando o painel abre.
  api.get<{ Params: IdParams }>('/cards/:id/details', { schema: { params: idParams } }, async (req): Promise<CardDetails> => {
    const card = repo.getCard(req.params.id);
    if (!card) throw new NotFoundError();
    const runs = repo.listRuns(card.id);
    const context = (runs[0]?.contextCardIds ?? []).map((id) => ({ id, question: repo.getCard(id)?.question ?? null }));
    return { cardId: card.id, createdAt: card.createdAt, runs, context };
  });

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
