import type { FastifyInstance } from 'fastify';
import type { AppDeps } from '../app.ts';
import type { Viewport } from '../db/repo.ts';
import { NotFoundError, idParams, MODEL_PATTERN, nameBody, type IdParams } from './schemas.ts';

const patchBody = {
  type: 'object',
  additionalProperties: false,
  minProperties: 1,
  properties: {
    name: nameBody.properties.name,
    model: { type: 'string', pattern: MODEL_PATTERN },
  },
} as const;

/** Criar canvas: nome e, opcionalmente, o modelo (o padrão escolhido nas Configurações). */
const createBody = {
  type: 'object',
  required: ['name'],
  additionalProperties: false,
  properties: {
    name: nameBody.properties.name,
    model: { type: 'string', pattern: MODEL_PATTERN },
  },
} as const;

const viewportBody = {
  type: 'object',
  required: ['x', 'y', 'zoom'],
  additionalProperties: false,
  properties: {
    x: { type: 'number' },
    y: { type: 'number' },
    zoom: { type: 'number', exclusiveMinimum: 0, maximum: 10 },
  },
} as const;

const askBody = {
  type: 'object',
  required: ['question'],
  additionalProperties: false,
  properties: {
    fromCardId: { type: ['string', 'null'], maxLength: 64 },
    question: { type: 'string', minLength: 1, maxLength: 100_000, pattern: '\\S' },
    quote: { type: ['string', 'null'], maxLength: 20_000 },
    branch: { type: 'boolean' },
  },
} as const;

export async function canvasRoutes(api: FastifyInstance, { repo, manager, bus }: AppDeps) {
  api.get<{ Params: IdParams }>('/projects/:id/canvases', { schema: { params: idParams } }, async (req) => {
    if (!repo.getProject(req.params.id)) throw new NotFoundError();
    return repo.listCanvases(req.params.id);
  });

  api.post<{ Params: IdParams; Body: { name: string; model?: string } }>(
    '/projects/:id/canvases',
    { schema: { params: idParams, body: createBody } },
    async (req, reply) => {
      if (!repo.getProject(req.params.id)) throw new NotFoundError();
      return reply.code(201).send(repo.createCanvas(req.params.id, req.body.name.trim(), req.body.model));
    },
  );

  api.patch<{ Params: IdParams; Body: { name?: string; model?: string } }>(
    '/canvases/:id',
    { schema: { params: idParams, body: patchBody } },
    async (req) => {
      const { id } = req.params;
      if (!repo.getCanvas(id)) throw new NotFoundError();
      if (req.body.name !== undefined) repo.renameCanvas(id, req.body.name.trim());
      if (req.body.model !== undefined) repo.setCanvasModel(id, req.body.model);
      return repo.getCanvas(id);
    },
  );

  api.delete<{ Params: IdParams }>('/canvases/:id', { schema: { params: idParams } }, async (req, reply) => {
    manager.stopCanvases([req.params.id]);
    if (!repo.deleteCanvas(req.params.id)) throw new NotFoundError();
    return reply.code(204).send();
  });

  api.get<{ Params: IdParams }>('/canvases/:id/graph', { schema: { params: idParams } }, async (req) => {
    // Grava o texto pendente e lê o banco no mesmo tique: o retrato reflete exatamente os eventos até eventSeq.
    manager.flushPending();
    const g = repo.getCanvasGraph(req.params.id);
    if (!g) throw new NotFoundError();
    return { ...g, eventSeq: bus.lastSeq };
  });

  api.put<{ Params: IdParams; Body: Viewport }>(
    '/canvases/:id/viewport',
    { schema: { params: idParams, body: viewportBody } },
    async (req, reply) => {
      if (!repo.saveViewport(req.params.id, req.body)) throw new NotFoundError();
      return reply.code(204).send();
    },
  );

  api.post<{ Params: IdParams; Body: { fromCardId?: string | null; question: string; quote?: string | null; branch?: boolean } }>(
    '/canvases/:id/ask',
    { schema: { params: idParams, body: askBody } },
    async (req, reply) => {
      const r = manager.ask({
        canvasId: req.params.id,
        fromCardId: req.body.fromCardId ?? null,
        question: req.body.question.trim(),
        quote: req.body.quote ?? null,
        branch: req.body.branch === true,
      });
      return reply.code(201).send(r);
    },
  );
}
