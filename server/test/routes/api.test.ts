import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { serverConfig } from '../../src/config.ts';
import { openDb } from '../../src/db/open.ts';
import { Repo } from '../../src/db/repo.ts';
import { buildChildEnv } from '../../src/provider/cliArgs.ts';
import { EventBus } from '../../src/streams/bus.ts';
import { StreamManager } from '../../src/streams/manager.ts';
import { FakeProvider } from '../helpers/fakeProvider.ts';
import type { CardEvent } from '@sidethreads/shared';

let app: FastifyInstance;
let repo: Repo;
let provider: FakeProvider;
let bus: EventBus;

function make(removedEnv: string[] = []) {
  repo = new Repo(openDb(':memory:'));
  provider = new FakeProvider();
  bus = new EventBus();
  const manager = new StreamManager(repo, provider, bus, { flushMs: 10 });
  return buildApp({
    repo,
    manager,
    bus,
    health: async () => ({ cli: { path: 'C:\\x\\claude.exe', version: '2.1.332' }, removedEnv, dataDir: 'D:\\dados' }),
  });
}

beforeEach(() => {
  app = make();
});
afterEach(() => app.close());

const json = async (method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object) => {
  const r = await app.inject({ method, url, payload, headers: { host: '127.0.0.1:4317' } });
  return { status: r.statusCode, body: r.body ? r.json() : null };
};

async function newCanvas() {
  const p = (await json('POST', '/api/projects', { name: 'Física' })).body;
  const c = (await json('POST', `/api/projects/${p.id}/canvases`, { name: 'Céu' })).body;
  return { p, c };
}

describe('projetos e canvas', () => {
  it('canvas novo usa o modelo padrão pedido, ou sonnet', async () => {
    const p = (await json('POST', '/api/projects', { name: 'Física' })).body;
    expect((await json('POST', `/api/projects/${p.id}/canvases`, { name: 'a' })).body.model).toBe('sonnet');
    expect((await json('POST', `/api/projects/${p.id}/canvases`, { name: 'b', model: 'opus' })).body.model).toBe('opus');
    expect((await json('POST', `/api/projects/${p.id}/canvases`, { name: 'c', model: '--tools' })).status).toBe(400);
  });

  it('CRUD de projeto', async () => {
    const created = await json('POST', '/api/projects', { name: 'Física' });
    expect(created.status).toBe(201);
    expect((await json('GET', '/api/projects')).body.map((p: { name: string }) => p.name)).toEqual(['Física']);
    expect((await json('PATCH', `/api/projects/${created.body.id}`, { name: 'Óptica' })).status).toBe(200);
    expect((await json('GET', '/api/projects')).body[0].name).toBe('Óptica');
    expect((await json('DELETE', `/api/projects/${created.body.id}`)).status).toBe(204);
    expect((await json('GET', '/api/projects')).body).toEqual([]);
    expect((await json('DELETE', `/api/projects/${created.body.id}`)).status).toBe(404);
  });

  it('valida o corpo', async () => {
    expect((await json('POST', '/api/projects', {})).status).toBe(400);
    expect((await json('POST', '/api/projects', { name: '' })).status).toBe(400);
  });

  it('CRUD de canvas, modelo, viewport e posição', async () => {
    const { p, c } = await newCanvas();
    expect((await json('GET', `/api/projects/${p.id}/canvases`)).body).toHaveLength(1);
    expect((await json('PATCH', `/api/canvases/${c.id}`, { name: 'Rayleigh', model: 'haiku' })).status).toBe(200);
    expect((await json('PATCH', `/api/canvases/${c.id}`, { model: '--bare' })).status).toBe(400);
    expect((await json('PUT', `/api/canvases/${c.id}/viewport`, { x: 1, y: 2, zoom: 0.5 })).status).toBe(204);
    const g = (await json('GET', `/api/canvases/${c.id}/graph`)).body;
    expect(g.canvas).toMatchObject({ name: 'Rayleigh', model: 'haiku', viewport: { x: 1, y: 2, zoom: 0.5 } });
    expect(g.columns).toHaveLength(1);
    expect((await json('GET', '/api/canvases/nada/graph')).status).toBe(404);
    expect((await json('DELETE', `/api/canvases/${c.id}`)).status).toBe(204);
  });
});

describe('perguntas', () => {
  it('ask → 201 e o graph mostra o card; posição do card', async () => {
    const { c } = await newCanvas();
    const r = await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: null, question: 'Explique a ação do coração 💡', quote: null });
    expect(r.status).toBe(201);
    const g = (await json('GET', `/api/canvases/${c.id}/graph`)).body;
    expect(g.cards).toHaveLength(1);
    expect(g.cards[0]).toMatchObject({ id: r.body.cardId, question: 'Explique a ação do coração 💡' });
    expect(typeof g.eventSeq).toBe('number');
    expect(g.eventSeq).toBeGreaterThanOrEqual(1);
    expect((await json('PUT', `/api/cards/${r.body.cardId}/position`, { x: 5, y: 6 })).status).toBe(204);
    expect((await json('GET', `/api/canvases/${c.id}/graph`)).body.cards[0]).toMatchObject({ x: 5, y: 6, pinned: true });
    expect((await json('PUT', `/api/cards/${r.body.cardId}/position`, { x: 7, y: 8, pinned: false })).status).toBe(204);
    expect((await json('GET', `/api/canvases/${c.id}/graph`)).body.cards[0]).toMatchObject({ x: 7, y: 8, pinned: false });
  });

  it('ask no mesmo card em streaming → 409; stop e retry', async () => {
    const { c } = await newCanvas();
    const a = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: null, question: 'a', quote: null })).body;
    await vi.waitFor(() => expect(repo.getCard(a.cardId)!.status).toBe('streaming'));
    expect((await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: a.cardId, question: 'b', quote: null })).status).toBe(409);
    expect((await json('POST', `/api/cards/${a.cardId}/retry`)).status).toBe(409);
    expect((await json('POST', `/api/cards/${a.cardId}/stop`)).status).toBe(204);
    await vi.waitFor(() => expect(repo.getCard(a.cardId)!.status).toBe('stopped'));
    provider.auto = [{ type: 'delta', text: 'ok' }, { type: 'done' }];
    expect((await json('POST', `/api/cards/${a.cardId}/retry`)).status).toBe(204);
    await vi.waitFor(() => expect(repo.getCard(a.cardId)!.status).toBe('done'));
  });

  it('apagar canvas para o stream dele (revisão final #3)', async () => {
    const { c } = await newCanvas();
    await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: null, question: 'a', quote: null });
    await vi.waitFor(() => expect(provider.calls).toHaveLength(1));
    expect((await json('DELETE', `/api/canvases/${c.id}`)).status).toBe(204);
    expect(provider.calls[0]!.req.signal.aborted).toBe(true);
  });

  it('apagar projeto para os streams e tira da fila os cards dos canvas dele (revisão final #3)', async () => {
    const p = (await json('POST', '/api/projects', { name: 'Física' })).body;
    const cs = [];
    for (const n of ['a', 'b', 'c', 'd']) cs.push((await json('POST', `/api/projects/${p.id}/canvases`, { name: n })).body);
    for (const c of cs) await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: null, question: 'q', quote: null });
    await vi.waitFor(() => expect(provider.calls).toHaveLength(3)); // o 4º fica na fila (limite global)
    expect((await json('DELETE', `/api/projects/${p.id}`)).status).toBe(204);
    expect(provider.calls.every((call) => call.req.signal.aborted)).toBe(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(provider.calls).toHaveLength(3); // o da fila não começou depois de apagado
  });

  it('excluir card leva os descendentes e para a resposta em andamento (C2)', async () => {
    const { c } = await newCanvas();
    const events: CardEvent[] = [];
    bus.subscribe(c.id, (e) => events.push(e));
    provider.auto = [{ type: 'delta', text: 'ok' }, { type: 'done' }];
    const a = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: null, question: 'a', quote: null })).body;
    await vi.waitFor(() => expect(repo.getCard(a.cardId)!.status).toBe('done'));
    const b = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: a.cardId, question: 'b', quote: null })).body;
    await vi.waitFor(() => expect(repo.getCard(b.cardId)!.status).toBe('done'));
    const r = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: a.cardId, question: 'ramo', quote: 'trecho', branch: true })).body;
    await vi.waitFor(() => expect(repo.getCard(r.cardId)!.status).toBe('done'));
    provider.auto = null; // a próxima fica respondendo até ser parada
    const s = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: r.cardId, question: 'sub', quote: null })).body;
    await vi.waitFor(() => expect(repo.getCard(s.cardId)!.status).toBe('streaming'));

    const del = await json('DELETE', `/api/cards/${r.cardId}`);
    expect(del.status).toBe(200);
    expect(new Set(del.body.removed)).toEqual(new Set([r.cardId, s.cardId]));
    expect(provider.calls.at(-1)!.req.signal.aborted).toBe(true);
    const g = (await json('GET', `/api/canvases/${c.id}/graph`)).body;
    expect(g.cards.map((x: { id: string }) => x.id).sort()).toEqual([a.cardId, b.cardId].sort());
    expect(g.columns.some((col: { anchorCardId: string | null }) => col.anchorCardId === a.cardId)).toBe(false);
    expect(events.some((e) => e.kind === 'removed' && e.cardId === r.cardId)).toBe(true);
    // a resposta parada não manda status de um card que já saiu
    await new Promise((res) => setTimeout(res, 30));
    expect(events.some((e) => e.kind === 'status' && e.cardId === s.cardId && e.status === 'stopped')).toBe(false);
    expect((await json('DELETE', `/api/cards/${r.cardId}`)).status).toBe(404);
  });

  it('detalhes do card: execuções com tokens, custo e o contexto usado (C4)', async () => {
    const { c } = await newCanvas();
    const usage = { model: 'modelo-x', inputTokens: 5, outputTokens: 40, cacheReadTokens: 900, cacheWriteTokens: 300, costUsd: 0.0012 };
    // o init diz o modelo da resposta; o modelUsage pode trazer outro (chamada interna do CLI)
    provider.auto = [{ type: 'meta', model: 'modelo-x', authSource: 'plan' }, { type: 'delta', text: 'ok' }, { type: 'done', usage: { ...usage, model: 'modelo-interno' } }];
    const a = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: null, question: 'primeira', quote: null })).body;
    await vi.waitFor(() => expect(repo.getCard(a.cardId)!.status).toBe('done'));
    const b = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: a.cardId, question: 'segunda', quote: null })).body;
    await vi.waitFor(() => expect(repo.getCard(b.cardId)!.status).toBe('done'));

    const d = await json('GET', `/api/cards/${b.cardId}/details`);
    expect(d.status).toBe(200);
    expect(d.body.runs).toHaveLength(1);
    expect(d.body.runs[0]).toMatchObject({ status: 'done', model: 'modelo-x', inputTokens: 5, outputTokens: 40, cacheReadTokens: 900, cacheWriteTokens: 300, costUsd: 0.0012, contextCardIds: [a.cardId] });
    expect(d.body.runs[0].durationMs).toBeGreaterThanOrEqual(0);
    expect(d.body.context).toEqual([{ id: a.cardId, question: 'primeira' }]);

    // parada: registra a execução sem tokens
    provider.auto = null;
    const s2 = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: b.cardId, question: 'terceira', quote: null })).body;
    await vi.waitFor(() => expect(repo.getCard(s2.cardId)!.status).toBe('streaming'));
    await json('POST', `/api/cards/${s2.cardId}/stop`);
    await vi.waitFor(() => expect(repo.getCard(s2.cardId)!.status).toBe('stopped'));
    const d2 = (await json('GET', `/api/cards/${s2.cardId}/details`)).body;
    expect(d2.runs[0]).toMatchObject({ status: 'stopped', inputTokens: null, costUsd: null, contextCardIds: [a.cardId, b.cardId] });
    expect((await json('GET', '/api/cards/nada/details')).status).toBe(404);
  });

  it('ask valida pergunta e card de origem', async () => {
    const { c } = await newCanvas();
    expect((await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: null, question: '   ', quote: null })).status).toBe(400);
    expect((await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: 'nada', question: 'x', quote: null })).status).toBe(404);
    expect((await json('POST', '/api/canvases/nada/ask', { fromCardId: null, question: 'x', quote: null })).status).toBe(404);
  });
});

describe('SSE', () => {
  it('entrega status e delta', async () => {
    const { c } = await newCanvas();
    await app.listen({ host: '127.0.0.1', port: 0 });
    const addr = app.server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const ctrl = new AbortController();
    const res = await fetch(`http://127.0.0.1:${port}/api/canvases/${c.id}/events`, { signal: ctrl.signal });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let text = '';
    const readUntil = async (pred: () => boolean) => {
      while (!pred()) {
        const { value, done } = await reader.read();
        if (done) break;
        text += dec.decode(value, { stream: true });
      }
    };
    await readUntil(() => text.includes(': conectado'));
    provider.auto = [{ type: 'delta', text: 'Olá 💡' }, { type: 'done' }];
    await fetch(`http://127.0.0.1:${port}/api/canvases/${c.id}/ask`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fromCardId: null, question: 'oi', quote: null }),
    });
    await readUntil(() => text.includes('"status":"done"'));
    ctrl.abort();
    const events = text.split('\n\n').filter((b) => b.startsWith('event: card')).map((b) => JSON.parse(b.split('\ndata: ')[1]!));
    expect(events.map((e) => (e.kind === 'status' ? e.status : `delta:${e.text}`))).toEqual(['queued', 'streaming', 'delta:Olá 💡', 'done']);
  });
});

describe('health e segurança', () => {
  it('/health reporta removedEnv quando há ANTHROPIC_API_KEY', async () => {
    await app.close();
    app = make(buildChildEnv({ ANTHROPIC_API_KEY: 'x', PATH: 'p' }).removed);
    const h = await json('GET', '/api/health');
    expect(h.body).toEqual({ cli: { path: 'C:\\x\\claude.exe', version: '2.1.332' }, removedEnv: ['ANTHROPIC_API_KEY'], dataDir: 'D:\\dados' });
  });

  it('recusa Host de fora (DNS rebinding) e Origin de outro site', async () => {
    const evil = await app.inject({ method: 'GET', url: '/api/projects', headers: { host: 'evil.example:4317' } });
    expect(evil.statusCode).toBe(403);
    const csrf = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: { name: 'x' },
      headers: { host: '127.0.0.1:4317', origin: 'https://evil.example' },
    });
    expect(csrf.statusCode).toBe(403);
    const ok = await app.inject({
      method: 'POST',
      url: '/api/projects',
      payload: { name: 'x' },
      headers: { host: 'localhost:5173', origin: 'http://localhost:5173' },
    });
    expect(ok.statusCode).toBe(201);
  });

  it('serverConfig só aceita 127.0.0.1', () => {
    expect(serverConfig({})).toEqual({ host: '127.0.0.1', port: 4317 });
    expect(serverConfig({ SIDETHREADS_PORT: '5000' })).toEqual({ host: '127.0.0.1', port: 5000 });
    expect(() => serverConfig({ SIDETHREADS_HOST: '0.0.0.0' })).toThrow(/127\.0\.0\.1/);
    expect(() => serverConfig({ SIDETHREADS_PORT: 'abc' })).toThrow();
  });
});

describe('editar pergunta (C1) e mover card (C3)', () => {
  const ask = async (canvasId: string, fromCardId: string | null, question: string, extra: object = {}) => {
    const r = (await json('POST', `/api/canvases/${canvasId}/ask`, { fromCardId, question, ...extra })).body;
    await vi.waitFor(() => expect(repo.getCard(r.cardId)!.status).toBe('done'));
    return r as { cardId: string; columnId: string };
  };
  const graph = async (canvasId: string) => (await json('GET', `/api/canvases/${canvasId}/graph`)).body;

  beforeEach(() => {
    provider.auto = [{ type: 'delta', text: 'ok' }, { type: 'done' }];
  });

  it('ramo: cria um irmão com a pergunta editada e mantém o original', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const b = await ask(c.id, a.cardId, 'b');
    const e = await json('POST', `/api/cards/${b.cardId}/edit`, { question: 'b editada', mode: 'branch' });
    expect(e.status).toBe(201);
    await vi.waitFor(() => expect(repo.getCard(e.body.cardId)!.status).toBe('done'));
    const g = await graph(c.id);
    const novo = g.cards.find((x: { id: string }) => x.id === e.body.cardId);
    expect(novo).toMatchObject({ question: 'b editada', parentId: a.cardId });
    expect(novo.columnId).not.toBe(b.columnId);
    expect(g.cards.find((x: { id: string }) => x.id === b.cardId).question).toBe('b');
    expect(g.columns.find((x: { id: string }) => x.id === novo.columnId)).toMatchObject({ anchorCardId: a.cardId, quoteText: null });
  });

  it('ramo de um card que abria um ramo com citação herda a citação', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const r = await ask(c.id, a.cardId, 'sobre o trecho', { quote: 'azul' });
    const e = await json('POST', `/api/cards/${r.cardId}/edit`, { question: 'outra', mode: 'branch' });
    const g = await graph(c.id);
    const col = g.columns.find((x: { id: string }) => x.id === repo.getCard(e.body.cardId)!.columnId);
    expect(col).toMatchObject({ anchorCardId: a.cardId, quoteText: 'azul' });
  });

  it('a primeira pergunta não tem de onde ramificar (409 root_card)', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const e = await json('POST', `/api/cards/${a.cardId}/edit`, { question: 'x', mode: 'branch' });
    expect(e.status).toBe(409);
    expect(e.body.code).toBe('root_card');
  });

  it('substituir: responde de novo no lugar, só sem filhos', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const b = await ask(c.id, a.cardId, 'b');
    const blocked = await json('POST', `/api/cards/${a.cardId}/edit`, { question: 'x', mode: 'replace' });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('has_children');
    provider.auto = [{ type: 'delta', text: 'nova resposta' }, { type: 'done' }];
    expect((await json('POST', `/api/cards/${b.cardId}/edit`, { question: 'b2', mode: 'replace' })).status).toBe(201);
    await vi.waitFor(() => expect(repo.getCard(b.cardId)!.answer).toBe('nova resposta'));
    expect(repo.getCard(b.cardId)).toMatchObject({ question: 'b2', status: 'done' });
    expect((await graph(c.id)).cards).toHaveLength(2);
  });

  it('não edita pergunta vazia nem card respondendo', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    expect((await json('POST', `/api/cards/${a.cardId}/edit`, { question: '  ', mode: 'replace' })).status).toBe(400);
    expect((await json('POST', `/api/cards/nada/edit`, { question: 'x', mode: 'replace' })).status).toBe(404);
    provider.auto = null;
    const b = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: a.cardId, question: 'b' })).body;
    await vi.waitFor(() => expect(repo.getCard(b.cardId)!.status).toBe('streaming'));
    expect((await json('POST', `/api/cards/${b.cardId}/edit`, { question: 'x', mode: 'replace' })).status).toBe(409);
  });

  it('mover: card do meio leva o resto da coluna para uma coluna nova no novo pai', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const b = await ask(c.id, a.cardId, 'b');
    const d = await ask(c.id, b.cardId, 'd');
    const e = await ask(c.id, d.cardId, 'e');
    const m = await json('POST', `/api/cards/${d.cardId}/move`, { parentId: a.cardId });
    expect(m.status).toBe(204);
    const g = await graph(c.id);
    const card = (id: string) => g.cards.find((x: { id: string }) => x.id === id);
    expect(card(d.cardId)).toMatchObject({ parentId: a.cardId, seq: 1 });
    expect(card(e.cardId)).toMatchObject({ parentId: d.cardId, seq: 2, columnId: card(d.cardId).columnId });
    expect(card(b.cardId)).toMatchObject({ parentId: a.cardId, columnId: b.columnId });
    expect(g.columns.find((x: { id: string }) => x.id === card(d.cardId).columnId)).toMatchObject({ anchorCardId: a.cardId });
    expect(g.cards).toHaveLength(4);
  });

  it('mover o primeiro card de um ramo muda a âncora da coluna e tira a citação', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const b = await ask(c.id, a.cardId, 'b');
    const r = await ask(c.id, a.cardId, 'ramo', { quote: 'trecho' });
    expect((await json('POST', `/api/cards/${r.cardId}/move`, { parentId: b.cardId })).status).toBe(204);
    const g = await graph(c.id);
    expect(g.cards.find((x: { id: string }) => x.id === r.cardId)).toMatchObject({ parentId: b.cardId, columnId: r.columnId });
    expect(g.columns.find((x: { id: string }) => x.id === r.columnId)).toMatchObject({ anchorCardId: b.cardId, quoteText: null });
  });

  it('o contexto das próximas perguntas segue o novo pai', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'pergunta a');
    const b = await ask(c.id, a.cardId, 'pergunta b');
    const d = await ask(c.id, b.cardId, 'pergunta d');
    await json('POST', `/api/cards/${d.cardId}/move`, { parentId: a.cardId });
    provider.calls.length = 0;
    await ask(c.id, d.cardId, 'pergunta e');
    const sent = JSON.stringify(provider.calls[0]!.req.messages);
    expect(sent).toContain('pergunta a');
    expect(sent).toContain('pergunta d');
    expect(sent).not.toContain('pergunta b');
  });

  it('mover: proíbe ciclo, a raiz, o mesmo pai, card respondendo e outro canvas', async () => {
    const { p, c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const b = await ask(c.id, a.cardId, 'b');
    const d = await ask(c.id, b.cardId, 'd');
    const r = await ask(c.id, d.cardId, 'ramo', { branch: true });
    const move = (id: string, parentId: string) => json('POST', `/api/cards/${id}/move`, { parentId });
    for (const target of [b.cardId, d.cardId, r.cardId]) {
      const res = await move(b.cardId, target);
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('cycle');
    }
    expect((await move(a.cardId, b.cardId)).body.code).toBe('root_card');
    expect((await move(b.cardId, a.cardId)).body.code).toBe('same_parent');
    const c2 = (await json('POST', `/api/projects/${p.id}/canvases`, { name: 'outro' })).body;
    const z = await ask(c2.id, null, 'z');
    expect((await move(b.cardId, z.cardId)).body.code).toBe('other_canvas');
    expect((await move('nada', a.cardId)).status).toBe(404);
    expect((await move(d.cardId, 'nada')).status).toBe(404);
    expect((await graph(c.id)).cards.find((x: { id: string }) => x.id === b.cardId).parentId).toBe(a.cardId); // nada mudou
    provider.auto = null;
    const live = (await json('POST', `/api/canvases/${c.id}/ask`, { fromCardId: r.cardId, question: 'vivo' })).body;
    await vi.waitFor(() => expect(repo.getCard(live.cardId)!.status).toBe('streaming'));
    expect((await move(d.cardId, a.cardId)).status).toBe(409); // o card movido tem descendente respondendo
  });

  it('mover e editar avisam as outras abas (evento changed)', async () => {
    const { c } = await newCanvas();
    const a = await ask(c.id, null, 'a');
    const b = await ask(c.id, a.cardId, 'b');
    const d = await ask(c.id, b.cardId, 'd');
    const events: CardEvent[] = [];
    bus.subscribe(c.id, (e) => events.push(e));
    await json('POST', `/api/cards/${d.cardId}/move`, { parentId: a.cardId });
    expect(events.some((e) => e.kind === 'changed')).toBe(true);
  });
});
