import type { FastifyInstance } from 'fastify';
import type { AppDeps } from '../app.ts';
import { NotFoundError, idParams, nameBody, type IdParams } from './schemas.ts';

export async function projectRoutes(api: FastifyInstance, { repo }: AppDeps) {
  api.get('/projects', async () => repo.listProjects());

  api.post<{ Body: { name: string } }>('/projects', { schema: { body: nameBody } }, async (req, reply) => {
    return reply.code(201).send(repo.createProject(req.body.name.trim()));
  });

  api.patch<{ Params: IdParams; Body: { name: string } }>('/projects/:id', { schema: { params: idParams, body: nameBody } }, async (req) => {
    if (!repo.renameProject(req.params.id, req.body.name.trim())) throw new NotFoundError();
    return repo.getProject(req.params.id);
  });

  api.delete<{ Params: IdParams }>('/projects/:id', { schema: { params: idParams } }, async (req, reply) => {
    if (!repo.deleteProject(req.params.id)) throw new NotFoundError();
    return reply.code(204).send();
  });
}
