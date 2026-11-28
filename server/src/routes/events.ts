import type { FastifyInstance } from 'fastify';
import type { AppDeps } from '../app.ts';
import { NotFoundError, idParams, type IdParams } from './schemas.ts';

export async function eventRoutes(api: FastifyInstance, { repo, bus, heartbeatMs = 15_000 }: AppDeps) {
  api.get<{ Params: IdParams }>('/canvases/:id/events', { schema: { params: idParams } }, async (req, reply) => {
    const canvasId = req.params.id;
    if (!repo.getCanvas(canvasId)) throw new NotFoundError();
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    res.write(': conectado\n\n');
    const unsubscribe = bus.subscribe(canvasId, (e) => {
      res.write(`event: card\ndata: ${JSON.stringify(e)}\n\n`);
    });
    const ping = setInterval(() => res.write(': ping\n\n'), heartbeatMs);
    const cleanup = () => {
      clearInterval(ping);
      unsubscribe();
    };
    req.raw.on('close', cleanup);
    res.on('close', cleanup);
  });
}
