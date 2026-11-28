import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb } from '../../src/db/open.ts';
import { Repo } from '../../src/db/repo.ts';

let repo: Repo;
beforeEach(() => {
  repo = new Repo(openDb(':memory:'));
});

function seedColumn(canvasId: string, n: number) {
  const main = repo.getCanvasGraph(canvasId)!.columns[0]!;
  const ids: string[] = [];
  let parent: string | null = null;
  for (let i = 0; i < n; i++) {
    const c = repo.insertCard({ canvasId, columnId: main.id, parentId: parent, question: `q${i}`, model: 'haiku', status: 'done' });
    ids.push(c.id);
    parent = c.id;
  }
  return { main, ids };
}

describe('projetos e canvas', () => {
  it('CRUD de projeto', () => {
    const p = repo.createProject('Física');
    expect(repo.listProjects().map((x) => x.name)).toEqual(['Física']);
    repo.renameProject(p.id, 'Óptica');
    expect(repo.listProjects()[0]).toMatchObject({ id: p.id, name: 'Óptica', syncMode: 'off' });
    repo.deleteProject(p.id);
    expect(repo.listProjects()).toEqual([]);
  });

  it('CRUD de canvas, modelo e viewport', () => {
    const p = repo.createProject('P');
    const c = repo.createCanvas(p.id, 'Céu azul');
    repo.renameCanvas(c.id, 'Rayleigh');
    repo.setCanvasModel(c.id, 'sonnet');
    repo.saveViewport(c.id, { x: 10, y: -20, zoom: 0.8 });
    const list = repo.listCanvases(p.id);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: 'Rayleigh', model: 'sonnet', viewport: { x: 10, y: -20, zoom: 0.8 } });
    repo.deleteCanvas(c.id);
    expect(repo.listCanvases(p.id)).toEqual([]);
  });

  it('createCanvas cria a coluna principal vazia', () => {
    const c = repo.createCanvas(repo.createProject('P').id, 'C');
    const g = repo.getCanvasGraph(c.id)!;
    expect(g.canvas.id).toBe(c.id);
    expect(g.columns).toHaveLength(1);
    expect(g.columns[0]).toMatchObject({ anchorCardId: null, quoteText: null });
    expect(g.cards).toEqual([]);
  });

  it('deleteProject apaga em cascata canvas, colunas e cards', () => {
    const p = repo.createProject('P');
    const c = repo.createCanvas(p.id, 'C');
    seedColumn(c.id, 2);
    repo.deleteProject(p.id);
    const db = repo.db;
    for (const t of ['canvases', 'columns', 'cards']) {
      expect((db.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number }).n).toBe(0);
    }
  });
});

describe('resolveAsk', () => {
  let canvasId: string;
  beforeEach(() => {
    canvasId = repo.createCanvas(repo.createProject('P').id, 'C').id;
  });

  it('sem card de origem num canvas vazio → coluna principal, sem pai', () => {
    const main = repo.getCanvasGraph(canvasId)!.columns[0]!;
    expect(repo.resolveAsk(canvasId, null, null)).toEqual({ columnId: main.id, parentId: null, createdColumn: false });
  });

  it('sem card de origem com a principal cheia → fim da principal', () => {
    const { main, ids } = seedColumn(canvasId, 2);
    expect(repo.resolveAsk(canvasId, null, null)).toEqual({ columnId: main.id, parentId: ids[1], createdColumn: false });
  });

  it('no último card → mesma coluna', () => {
    const { main, ids } = seedColumn(canvasId, 3);
    expect(repo.resolveAsk(canvasId, ids[2]!, null)).toEqual({ columnId: main.id, parentId: ids[2], createdColumn: false });
  });

  it('num card do meio → nova coluna ancorada nele', () => {
    const { main, ids } = seedColumn(canvasId, 3);
    const r = repo.resolveAsk(canvasId, ids[1]!, null);
    expect(r.createdColumn).toBe(true);
    expect(r.parentId).toBe(ids[1]);
    expect(r.columnId).not.toBe(main.id);
    const col = repo.getCanvasGraph(canvasId)!.columns.find((c) => c.id === r.columnId)!;
    expect(col).toMatchObject({ anchorCardId: ids[1], quoteText: null });
  });

  it('com branch=true no último card → nova coluna sem citação (atalho B)', () => {
    const { main, ids } = seedColumn(canvasId, 2);
    const r = repo.resolveAsk(canvasId, ids[1]!, null, true);
    expect(r.createdColumn).toBe(true);
    expect(r.columnId).not.toBe(main.id);
    const col = repo.getCanvasGraph(canvasId)!.columns.find((c) => c.id === r.columnId)!;
    expect(col).toMatchObject({ anchorCardId: ids[1], quoteText: null });
  });

  it('com citação no último card → nova coluna (citação sempre abre ramo)', () => {
    const { ids } = seedColumn(canvasId, 2);
    const r = repo.resolveAsk(canvasId, ids[1]!, '1/λ⁴');
    expect(r.createdColumn).toBe(true);
    const col = repo.getCanvasGraph(canvasId)!.columns.find((c) => c.id === r.columnId)!;
    expect(col).toMatchObject({ anchorCardId: ids[1], quoteText: '1/λ⁴' });
  });

  it('card de outro canvas → erro', () => {
    const other = repo.createCanvas(repo.createProject('Q').id, 'D').id;
    const { ids } = seedColumn(other, 1);
    expect(() => repo.resolveAsk(canvasId, ids[0]!, null)).toThrow(/card not found/);
  });
});

describe('cards', () => {
  let canvasId: string;
  beforeEach(() => {
    canvasId = repo.createCanvas(repo.createProject('P').id, 'C').id;
  });

  it('appendAnswer e setStatus', () => {
    const { ids } = seedColumn(canvasId, 1);
    repo.setStatus(ids[0]!, 'streaming');
    repo.appendAnswer(ids[0]!, 'Olá');
    repo.appendAnswer(ids[0]!, ', mundo');
    repo.setStatus(ids[0]!, 'error', 'falhou');
    expect(repo.getCard(ids[0]!)).toMatchObject({ answer: 'Olá, mundo', status: 'error', errorText: 'falhou' });
  });

  it('seq cresce dentro da coluna', () => {
    seedColumn(canvasId, 3);
    expect(repo.getCanvasGraph(canvasId)!.cards.map((c) => c.seq)).toEqual([1, 2, 3]);
  });

  it('acentos e emoji persistem iguais', () => {
    const main = repo.getCanvasGraph(canvasId)!.columns[0]!;
    const q = 'Explique a ação do coração 💡';
    const c = repo.insertCard({ canvasId, columnId: main.id, parentId: null, question: q, model: 'haiku', status: 'queued' });
    expect(repo.getCard(c.id)!.question).toBe(q);
  });

  it('markInterruptedOnBoot: streaming e queued viram stopped', () => {
    const main = repo.getCanvasGraph(canvasId)!.columns[0]!;
    const a = repo.insertCard({ canvasId, columnId: main.id, parentId: null, question: 'a', model: 'm', status: 'done' });
    const b = repo.insertCard({ canvasId, columnId: main.id, parentId: a.id, question: 'b', model: 'm', status: 'streaming' });
    const c = repo.insertCard({ canvasId, columnId: main.id, parentId: b.id, question: 'c', model: 'm', status: 'queued' });
    expect(repo.markInterruptedOnBoot()).toBe(2);
    expect([a, b, c].map((x) => repo.getCard(x.id)!.status)).toEqual(['done', 'stopped', 'stopped']);
  });
});

describe('persistência em disco', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), 'sidethreads-db-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('reabrir restaura posições dos cards e viewport', () => {
    const file = path.join(dir, 'st.db');
    const db1 = openDb(file);
    const r1 = new Repo(db1);
    const canvasId = r1.createCanvas(r1.createProject('P').id, 'C').id;
    const main = r1.getCanvasGraph(canvasId)!.columns[0]!;
    const card = r1.insertCard({ canvasId, columnId: main.id, parentId: null, question: 'q', model: 'm', status: 'done' });
    r1.setCardPosition(card.id, 120.5, -40);
    r1.saveViewport(canvasId, { x: 1, y: 2, zoom: 1.25 });
    db1.close();

    const r2 = new Repo(openDb(file));
    const g = r2.getCanvasGraph(canvasId)!;
    expect(g.cards[0]).toMatchObject({ x: 120.5, y: -40, pinned: true });
    expect(g.canvas.viewport).toEqual({ x: 1, y: 2, zoom: 1.25 });
    // posição automática (colocação na criação) não fixa o card
    const c2 = r2.insertCard({ canvasId, columnId: main.id, parentId: card.id, question: 'q2', model: 'm', status: 'done' });
    r2.setCardPosition(c2.id, 0, 400, false);
    expect(r2.getCard(c2.id)).toMatchObject({ x: 0, y: 400, pinned: false });
    r2.db.close();
  });

  it('migrations são idempotentes ao reabrir', () => {
    const file = path.join(dir, 'st.db');
    openDb(file).close();
    const db = openDb(file);
    expect((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBeGreaterThan(0);
    expect((db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number }).foreign_keys).toBe(1);
    db.close();
  });
});
