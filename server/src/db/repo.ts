import { randomUUID } from 'node:crypto';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { CanvasGraph, CanvasRow, CardRow, CardRun, CardStatus, ColumnRow, Origin, ProjectRow, Viewport } from '@sidethreads/shared';

export type { CanvasGraph, CanvasRow, CardRow, ColumnRow, ProjectRow, Viewport } from '@sidethreads/shared';

export interface NewCard {
  canvasId: string;
  columnId: string;
  parentId: string | null;
  question: string;
  model: string;
  status: CardStatus;
}

export interface AskTarget {
  columnId: string;
  parentId: string | null;
  createdColumn: boolean;
}

type Raw = Record<string, SQLInputValue>;

const project = (r: Raw): ProjectRow => ({
  id: r.id as string,
  name: r.name as string,
  sort: Number(r.sort),
  syncMode: r.sync_mode as ProjectRow['syncMode'],
  createdAt: Number(r.created_at),
  updatedAt: Number(r.updated_at),
});

const canvas = (r: Raw): CanvasRow => ({
  id: r.id as string,
  projectId: r.project_id as string,
  name: r.name as string,
  model: r.model as string,
  viewport: r.viewport_json ? (JSON.parse(r.viewport_json as string) as Viewport) : null,
  createdAt: Number(r.created_at),
  updatedAt: Number(r.updated_at),
});

const column = (r: Raw): ColumnRow => ({
  id: r.id as string,
  canvasId: r.canvas_id as string,
  anchorCardId: (r.anchor_card_id as string | null) ?? null,
  quoteText: (r.quote_text as string | null) ?? null,
  origin: r.origin as Origin,
  collapsed: Number(r.collapsed) === 1,
  title: (r.title as string | null) ?? null,
  createdAt: Number(r.created_at),
});

const card = (r: Raw): CardRow => ({
  id: r.id as string,
  canvasId: r.canvas_id as string,
  columnId: r.column_id as string,
  parentId: (r.parent_id as string | null) ?? null,
  seq: Number(r.seq),
  question: r.question as string,
  answer: r.answer as string,
  status: r.status as CardStatus,
  errorText: (r.error_text as string | null) ?? null,
  model: r.model as string,
  toolSummary: (r.tool_summary as string | null) ?? null,
  origin: r.origin as Origin,
  x: r.x === null ? null : Number(r.x),
  y: r.y === null ? null : Number(r.y),
  pinned: Number(r.pinned) === 1,
  createdAt: Number(r.created_at),
});

export class Repo {
  constructor(readonly db: DatabaseSync) {}

  private all(sql: string, ...params: SQLInputValue[]): Raw[] {
    return this.db.prepare(sql).all(...params) as Raw[];
  }
  private get(sql: string, ...params: SQLInputValue[]): Raw | undefined {
    return this.db.prepare(sql).get(...params) as Raw | undefined;
  }
  private run(sql: string, ...params: SQLInputValue[]): number {
    return Number(this.db.prepare(sql).run(...params).changes);
  }

  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  // Projetos
  createProject(name: string): ProjectRow {
    const now = Date.now();
    const id = randomUUID();
    const { s } = this.get('SELECT coalesce(max(sort), -1) + 1 AS s FROM projects') as { s: number };
    this.run('INSERT INTO projects (id, name, sort, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', id, name, s, now, now);
    return this.getProject(id)!;
  }
  getProject(id: string): ProjectRow | null {
    const r = this.get('SELECT * FROM projects WHERE id = ?', id);
    return r ? project(r) : null;
  }
  renameProject(id: string, name: string): boolean {
    return this.run('UPDATE projects SET name = ?, updated_at = ? WHERE id = ?', name, Date.now(), id) > 0;
  }
  deleteProject(id: string): boolean {
    return this.run('DELETE FROM projects WHERE id = ?', id) > 0;
  }
  listProjects(): ProjectRow[] {
    return this.all('SELECT * FROM projects ORDER BY sort, created_at').map(project);
  }

  // Canvas
  createCanvas(projectId: string, name: string, model = 'sonnet'): CanvasRow {
    return this.transaction(() => {
      const now = Date.now();
      const id = randomUUID();
      this.run(
        'INSERT INTO canvases (id, project_id, name, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        id, projectId, name, model, now, now,
      );
      this.run('INSERT INTO columns (id, canvas_id, created_at) VALUES (?, ?, ?)', randomUUID(), id, now);
      return this.getCanvas(id)!;
    });
  }
  getCanvas(id: string): CanvasRow | null {
    const r = this.get('SELECT * FROM canvases WHERE id = ?', id);
    return r ? canvas(r) : null;
  }
  renameCanvas(id: string, name: string): boolean {
    return this.run('UPDATE canvases SET name = ?, updated_at = ? WHERE id = ?', name, Date.now(), id) > 0;
  }
  deleteCanvas(id: string): boolean {
    return this.run('DELETE FROM canvases WHERE id = ?', id) > 0;
  }
  listCanvases(projectId: string): CanvasRow[] {
    return this.all('SELECT * FROM canvases WHERE project_id = ? ORDER BY updated_at DESC, created_at DESC', projectId).map(canvas);
  }
  setCanvasModel(id: string, model: string): boolean {
    return this.run('UPDATE canvases SET model = ?, updated_at = ? WHERE id = ?', model, Date.now(), id) > 0;
  }
  saveViewport(id: string, v: Viewport): boolean {
    const json = JSON.stringify({ x: v.x, y: v.y, zoom: v.zoom });
    return this.run('UPDATE canvases SET viewport_json = ? WHERE id = ?', json, id) > 0;
  }
  getCanvasGraph(canvasId: string): CanvasGraph | null {
    const c = this.getCanvas(canvasId);
    if (!c) return null;
    return {
      canvas: c,
      columns: this.all('SELECT * FROM columns WHERE canvas_id = ? ORDER BY created_at, rowid', canvasId).map(column),
      cards: this.all('SELECT * FROM cards WHERE canvas_id = ? ORDER BY created_at, rowid', canvasId).map(card),
    };
  }

  // Cards
  /** Ids do card e de todos os descendentes (pelos pais; ramos ancorados neles entram também). */
  cardSubtree(id: string): string[] {
    return this.all(
      'WITH RECURSIVE t(id) AS (SELECT id FROM cards WHERE id = ? UNION SELECT c.id FROM cards c JOIN t ON c.parent_id = t.id) SELECT id FROM t',
      id,
    ).map((r) => String(r.id));
  }
  /** Exclui o card; o banco leva junto os descendentes e as colunas ancoradas neles (ON DELETE CASCADE). */
  deleteCard(id: string): boolean {
    return this.transaction(() => {
      const c = this.getCard(id);
      if (!c) return false;
      this.run('DELETE FROM cards WHERE id = ?', id);
      // Um ramo que ficou sem cards some também (a coluna principal fica, mesmo vazia).
      this.run(
        'DELETE FROM columns WHERE canvas_id = ? AND anchor_card_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM cards WHERE cards.column_id = columns.id)',
        c.canvasId,
      );
      return true;
    });
  }
  getCard(id: string): CardRow | null {
    const r = this.get('SELECT * FROM cards WHERE id = ?', id);
    return r ? card(r) : null;
  }
  /** pinned=true quando o usuário arrastou; false na colocação automática da criação. */
  setCardPosition(id: string, x: number, y: number, pinned = true): boolean {
    return this.run('UPDATE cards SET x = ?, y = ?, pinned = ? WHERE id = ?', x, y, pinned ? 1 : 0, id) > 0;
  }

  private lastCardId(columnId: string): string | null {
    const r = this.get('SELECT id FROM cards WHERE column_id = ? ORDER BY seq DESC LIMIT 1', columnId);
    return r ? (r.id as string) : null;
  }

  /** Decide onde entra uma pergunta nova. Cria a coluna do ramo quando preciso. */
  resolveAsk(canvasId: string, fromCardId: string | null, quote: string | null, branch = false): AskTarget {
    return this.transaction(() => {
      if (fromCardId === null) {
        const main = this.get('SELECT id FROM columns WHERE canvas_id = ? AND anchor_card_id IS NULL ORDER BY created_at, rowid LIMIT 1', canvasId);
        if (!main) throw new Error('canvas not found');
        const columnId = main.id as string;
        return { columnId, parentId: this.lastCardId(columnId), createdColumn: false };
      }
      const from = this.get('SELECT id, column_id FROM cards WHERE id = ? AND canvas_id = ?', fromCardId, canvasId);
      if (!from) throw new Error('card not found');
      const columnId = from.column_id as string;
      const quoteText = quote && quote.trim() ? quote : null;
      if (!quoteText && !branch && this.lastCardId(columnId) === fromCardId) {
        return { columnId, parentId: fromCardId, createdColumn: false };
      }
      const id = randomUUID();
      this.run(
        'INSERT INTO columns (id, canvas_id, anchor_card_id, quote_text, created_at) VALUES (?, ?, ?, ?, ?)',
        id, canvasId, fromCardId, quoteText, Date.now(),
      );
      return { columnId: id, parentId: fromCardId, createdColumn: true };
    });
  }

  insertCard(n: NewCard): CardRow {
    const id = randomUUID();
    const { s } = this.get('SELECT coalesce(max(seq), 0) + 1 AS s FROM cards WHERE column_id = ?', n.columnId) as { s: number };
    const now = Date.now();
    this.run(
      'INSERT INTO cards (id, canvas_id, column_id, parent_id, seq, question, status, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, n.canvasId, n.columnId, n.parentId, s, n.question, n.status, n.model, now,
    );
    this.run('UPDATE canvases SET updated_at = ? WHERE id = ?', now, n.canvasId);
    return this.getCard(id)!;
  }
  appendAnswer(id: string, text: string): void {
    this.run('UPDATE cards SET answer = answer || ? WHERE id = ?', text, id);
  }
  setStatus(id: string, status: CardStatus, errorText: string | null = null): void {
    this.run('UPDATE cards SET status = ?, error_text = ? WHERE id = ?', status, errorText, id);
  }
  /** Zera a resposta e devolve o card para a fila (Tentar de novo). */
  resetForRetry(id: string): void {
    this.run("UPDATE cards SET answer = '', error_text = NULL, status = 'queued' WHERE id = ?", id);
  }
  /** Troca a pergunta e devolve o card para a fila (Editar > Substituir). */
  replaceQuestion(id: string, question: string, model: string): void {
    this.run("UPDATE cards SET question = ?, model = ?, answer = '', error_text = NULL, status = 'queued' WHERE id = ?", question, model, id);
  }
  /**
   * Muda o pai do card (C3): ele e tudo o que vem depois dele na coluna passam para uma coluna nova ancorada em
   * `newParentId`. Se ele abre a própria coluna, é a coluna inteira que muda de âncora (a citação, que era do pai
   * antigo, sai). Quem se mexeu volta ao layout automático (pinned = 0).
   */
  moveCard(id: string, newParentId: string): void {
    this.transaction(() => {
      const c = this.getCard(id)!;
      const col = this.get('SELECT * FROM columns WHERE id = ?', c.columnId)!;
      const opensColumn = c.parentId === ((col.anchor_card_id as string | null) ?? null);
      const moving = this.all('SELECT id FROM cards WHERE column_id = ? AND seq >= ? ORDER BY seq', c.columnId, c.seq).map((r) => String(r.id));
      if (opensColumn) {
        this.run('UPDATE columns SET anchor_card_id = ?, quote_text = NULL WHERE id = ?', newParentId, c.columnId);
      } else {
        const colId = randomUUID();
        this.run('INSERT INTO columns (id, canvas_id, anchor_card_id, quote_text, created_at) VALUES (?, ?, ?, NULL, ?)', colId, c.canvasId, newParentId, Date.now());
        moving.forEach((cid, i) => this.run('UPDATE cards SET column_id = ?, seq = ? WHERE id = ?', colId, i + 1, cid));
      }
      this.run('UPDATE cards SET parent_id = ? WHERE id = ?', newParentId, id);
      for (const cid of this.cardSubtree(id)) this.run('UPDATE cards SET pinned = 0 WHERE id = ?', cid);
    });
  }
  insertRun(cardId: string, r: CardRun): void {
    this.run(
      'INSERT INTO card_runs (card_id, started_at, duration_ms, status, model, input_tokens, output_tokens, cache_read, cache_write, cost_usd, context_card_ids_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      cardId, r.startedAt, r.durationMs, r.status, r.model, r.inputTokens, r.outputTokens, r.cacheReadTokens, r.cacheWriteTokens, r.costUsd,
      JSON.stringify(r.contextCardIds),
    );
  }
  /** Execuções do card, mais recente primeiro. */
  listRuns(cardId: string): CardRun[] {
    const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    return this.all('SELECT * FROM card_runs WHERE card_id = ? ORDER BY started_at DESC, id DESC', cardId).map((r) => {
      let ids: string[] = [];
      try {
        const parsed: unknown = JSON.parse(String(r.context_card_ids_json));
        if (Array.isArray(parsed)) ids = parsed.filter((x): x is string => typeof x === 'string');
      } catch {
        // linha antiga ou corrompida: sem contexto
      }
      return {
        startedAt: Number(r.started_at),
        durationMs: Number(r.duration_ms),
        status: String(r.status) as CardRun['status'],
        model: String(r.model),
        inputTokens: n(r.input_tokens),
        outputTokens: n(r.output_tokens),
        cacheReadTokens: n(r.cache_read),
        cacheWriteTokens: n(r.cache_write),
        costUsd: n(r.cost_usd),
        contextCardIds: ids,
      };
    });
  }
  /** Ao subir o servidor: nada está rodando, então streaming/queued viram stopped. */
  markInterruptedOnBoot(): number {
    return this.run("UPDATE cards SET status = 'stopped' WHERE status IN ('streaming','queued')");
  }
}
