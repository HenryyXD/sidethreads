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

const editBody = {
  type: 'object',
  required: ['question', 'mode'],
  additionalProperties: false,
  properties: {
    question: { type: 'string', minLength: 1, maxLength: 100_000, pattern: '\\S' },
    mode: { enum: ['branch', 'replace'] },
  },
} as const;

const moveBody = {
  type: 'object',
  required: ['parentId'],
  additionalProperties: false,
  properties: { parentId: { type: 'string', minLength: 1, maxLength: 64 } },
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

  // Editar a pergunta (C1): ramo irmão com a pergunta nova, ou substituir no lugar (só sem filhos).
  api.post<{ Params: IdParams; Body: { question: string; mode: 'branch' | 'replace' } }>(
    '/cards/:id/edit',
    { schema: { params: idParams, body: editBody } },
    async (req, reply) => reply.code(201).send(manager.editQuestion(req.params.id, req.body.question.trim(), req.body.mode)),
  );

  // Mover para outro pai (C3).
  api.post<{ Params: IdParams; Body: { parentId: string } }>(
    '/cards/:id/move',
    { schema: { params: idParams, body: moveBody } },
    async (req, reply) => {
      manager.moveCard(req.params.id, req.body.parentId);
      return reply.code(204).send();
    },
  );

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
