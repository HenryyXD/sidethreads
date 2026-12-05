import { buildContext, contextPath, type CardNode, type ColumnInfo } from '@sidethreads/shared';
import type { CardRow, Repo } from '../db/repo.ts';
import type { ModelProvider, ProviderErrorKind, RunUsage } from '../provider/types.ts';
import type { EventBus } from './bus.ts';

export class BusyColumnError extends Error {
  constructor() {
    super('a coluna ainda está respondendo');
    this.name = 'BusyColumnError';
  }
}

export class CardNotFoundError extends Error {
  constructor(what = 'card not found') {
    super(what);
    this.name = 'CardNotFoundError';
  }
}

/** Edição ou movimento que não vale para este card (tem filhos, é a raiz, cria ciclo...). */
export class InvalidChangeError extends Error {
  constructor(
    readonly code: 'has_children' | 'root_card' | 'cycle' | 'same_parent' | 'other_canvas',
    message: string,
  ) {
    super(message);
    this.name = 'InvalidChangeError';
  }
}

export interface AskInput {
  canvasId: string;
  fromCardId: string | null;
  question: string;
  quote: string | null;
  /** Abre um ramo mesmo a partir do último card da coluna (atalho B). */
  branch?: boolean;
}

interface Active {
  cardId: string;
  canvasId: string;
  columnId: string;
  controller: AbortController;
  /** Texto já emitido no bus e ainda não gravado no banco. */
  pending: string;
}

const isBusy = (c: CardRow | null) => !!c && (c.status === 'queued' || c.status === 'streaming');

export class StreamManager {
  private queue: string[] = [];
  private active = new Map<string, Active>(); // por cardId
  private maxGlobal: number;
  private flushMs: number;

  constructor(
    private repo: Repo,
    private provider: ModelProvider,
    private bus: EventBus,
    opts: { maxGlobal?: number; flushMs?: number } = {},
  ) {
    this.maxGlobal = opts.maxGlobal ?? 3;
    this.flushMs = opts.flushMs ?? 500;
  }

  activeCount(): number {
    return this.active.size;
  }

  /** Grava agora o texto pendente de todos os streams (antes de servir o graph). */
  flushPending(): void {
    for (const a of this.active.values()) {
      if (!a.pending) continue;
      try {
        this.repo.appendAnswer(a.cardId, a.pending);
      } catch {
        // canvas apagado: nada a gravar
      }
      a.pending = '';
    }
  }

  ask(input: AskInput): { cardId: string; columnId: string } {
    const canvas = this.repo.getCanvas(input.canvasId);
    if (!canvas) throw new CardNotFoundError('canvas not found');
    if (input.fromCardId !== null) {
      const from = this.repo.getCard(input.fromCardId);
      if (!from || from.canvasId !== input.canvasId) throw new CardNotFoundError();
      if (isBusy(from)) throw new BusyColumnError();
    } else {
      const main = this.repo.getCanvasGraph(input.canvasId)!.columns.find((c) => c.anchorCardId === null);
      const last = main ? this.repo.getCanvasGraph(input.canvasId)!.cards.filter((c) => c.columnId === main.id).at(-1) : undefined;
      if (last && isBusy(last)) throw new BusyColumnError();
    }
    const target = this.repo.resolveAsk(input.canvasId, input.fromCardId, input.quote, input.branch === true);
    const card = this.repo.insertCard({
      canvasId: input.canvasId,
      columnId: target.columnId,
      parentId: target.parentId,
      question: input.question,
      model: canvas.model,
      status: 'queued',
    });
    this.enqueue(card);
    return { cardId: card.id, columnId: card.columnId };
  }

  /**
   * Editar pergunta (C1). 'branch': cria um card irmão numa coluna nova, com a pergunta editada, e o original fica.
   * 'replace': troca a pergunta no lugar e responde de novo, só para card sem filhos.
   */
  editQuestion(cardId: string, question: string, mode: 'branch' | 'replace'): { cardId: string; columnId: string } {
    const card = this.repo.getCard(cardId);
    if (!card) throw new CardNotFoundError();
    if (mode === 'replace') {
      if (isBusy(card)) throw new BusyColumnError();
      if (this.repo.cardSubtree(cardId).length > 1) throw new InvalidChangeError('has_children', 'o card tem cards depois dele');
      const canvas = this.repo.getCanvas(card.canvasId)!;
      this.repo.replaceQuestion(cardId, question, canvas.model);
      this.enqueue(this.repo.getCard(cardId)!);
      this.bus.emit({ cardId, canvasId: card.canvasId, kind: 'changed' });
      return { cardId, columnId: card.columnId };
    }
    if (card.parentId === null) throw new InvalidChangeError('root_card', 'a primeira pergunta não tem de onde ramificar');
    const parent = this.repo.getCard(card.parentId);
    if (!parent) throw new CardNotFoundError();
    if (isBusy(parent)) throw new BusyColumnError();
    const graph = this.repo.getCanvasGraph(card.canvasId)!;
    const col = graph.columns.find((c) => c.id === card.columnId);
    // Se o card abria um ramo a partir de um trecho, o irmão herda o trecho.
    const quote = col && col.anchorCardId === card.parentId ? col.quoteText : null;
    return this.ask({ canvasId: card.canvasId, fromCardId: card.parentId, question, quote, branch: true });
  }

  /** Trocar o pai (C3). Não pode criar ciclo, e nada do que se move pode estar respondendo. */
  moveCard(cardId: string, newParentId: string): void {
    const card = this.repo.getCard(cardId);
    const target = this.repo.getCard(newParentId);
    if (!card || !target) throw new CardNotFoundError();
    if (card.canvasId !== target.canvasId) throw new InvalidChangeError('other_canvas', 'o novo pai é de outro canvas');
    if (card.parentId === null) throw new InvalidChangeError('root_card', 'a primeira pergunta não muda de pai');
    if (card.parentId === newParentId) throw new InvalidChangeError('same_parent', 'já é o pai deste card');
    const subtree = this.repo.cardSubtree(cardId);
    if (subtree.includes(newParentId)) throw new InvalidChangeError('cycle', 'o novo pai está abaixo deste card');
    if (isBusy(target) || subtree.some((id) => isBusy(this.repo.getCard(id)))) throw new BusyColumnError();
    this.repo.moveCard(cardId, newParentId);
    this.bus.emit({ cardId, canvasId: card.canvasId, kind: 'changed' });
  }

  stop(cardId: string): void {
    const running = this.active.get(cardId);
    if (running) {
      running.controller.abort();
      return;
    }
    const i = this.queue.indexOf(cardId);
    if (i >= 0) {
      this.queue.splice(i, 1);
      const card = this.repo.getCard(cardId);
      this.repo.setStatus(cardId, 'stopped');
      if (card) this.bus.emit({ cardId, canvasId: card.canvasId, kind: 'status', status: 'stopped' });
    }
  }

  /** Para os streams e tira da fila os cards destes canvas (chamar antes de apagá-los). */
  stopCanvases(canvasIds: string[]): void {
    const ids = new Set(canvasIds);
    this.queue = this.queue.filter((id) => {
      const c = this.repo.getCard(id);
      return !!c && !ids.has(c.canvasId);
    });
    for (const a of this.active.values()) if (ids.has(a.canvasId)) a.controller.abort();
  }

  /** Para os streams e tira da fila estes cards (chamar antes de excluí-los). */
  stopCards(cardIds: string[]): void {
    const ids = new Set(cardIds);
    this.queue = this.queue.filter((id) => !ids.has(id));
    for (const a of this.active.values()) if (ids.has(a.cardId)) a.controller.abort();
  }

  retry(cardId: string): void {
    const card = this.repo.getCard(cardId);
    if (!card) throw new CardNotFoundError();
    if (card.status !== 'error' && card.status !== 'stopped') throw new BusyColumnError();
    this.repo.resetForRetry(cardId);
    this.enqueue(this.repo.getCard(cardId)!);
  }

  private enqueue(card: CardRow) {
    this.queue.push(card.id);
    this.bus.emit({ cardId: card.id, canvasId: card.canvasId, kind: 'status', status: 'queued' });
    this.pump();
  }

  private pump() {
    const busyColumns = new Set([...this.active.values()].map((a) => a.columnId));
    for (let i = 0; i < this.queue.length && this.active.size < this.maxGlobal; ) {
      const card = this.repo.getCard(this.queue[i]!);
      if (!card) {
        this.queue.splice(i, 1);
        continue;
      }
      if (busyColumns.has(card.columnId)) {
        i++;
        continue;
      }
      this.queue.splice(i, 1);
      busyColumns.add(card.columnId);
      const a: Active = { cardId: card.id, canvasId: card.canvasId, columnId: card.columnId, controller: new AbortController(), pending: '' };
      this.active.set(card.id, a);
      void this.run(card, a).finally(() => {
        this.active.delete(card.id);
        this.pump();
      });
    }
  }

  private contextFor(card: CardRow) {
    const g = this.repo.getCanvasGraph(card.canvasId)!;
    const cards = new Map<string, CardNode>(g.cards.filter((c) => c.id !== card.id).map((c) => [c.id, c]));
    const columns = new Map<string, ColumnInfo>(g.columns.map((c) => [c.id, c]));
    const col = columns.get(card.columnId);
    const quote = col?.quoteText && card.parentId === col.anchorCardId ? col.quoteText : null;
    return {
      messages: buildContext(cards, columns, card.parentId, card.question, quote),
      contextCardIds: contextPath(cards, card.parentId).map((c) => c.id),
    };
  }

  private async run(card: CardRow, a: Active) {
    const signal = a.controller.signal;
    const base = { cardId: card.id, canvasId: card.canvasId };
    const startedAt = Date.now();
    let contextCardIds: string[] = [];
    let usage: RunUsage | undefined;
    let metaModel: string | undefined;
    this.repo.setStatus(card.id, 'streaming');
    this.bus.emit({ ...base, kind: 'status', status: 'streaming' });

    const flush = () => {
      if (a.pending) {
        this.repo.appendAnswer(card.id, a.pending);
        a.pending = '';
      }
    };
    const timer = setInterval(flush, this.flushMs);
    let final: { status: 'done' | 'stopped' | 'error'; errorText?: string; errorKind?: ProviderErrorKind } = { status: 'error', errorText: 'o stream terminou sem resposta' };
    try {
      const ctx = this.contextFor(card);
      contextCardIds = ctx.contextCardIds;
      const messages = ctx.messages;
      for await (const ev of this.provider.stream({ messages, model: card.model, signal })) {
        if (signal.aborted) break;
        if (ev.type === 'delta') {
          a.pending += ev.text;
          this.bus.emit({ ...base, kind: 'delta', text: ev.text });
        } else if (ev.type === 'meta') {
          metaModel = ev.model;
        } else if (ev.type === 'done') {
          usage = ev.usage;
          final = { status: 'done' };
          break;
        } else if (ev.type === 'error') {
          final = { status: 'error', errorText: ev.message, errorKind: ev.kind };
          break;
        }
      }
    } catch (e) {
      final = { status: 'error', errorText: e instanceof Error ? e.message : String(e), errorKind: 'unknown' };
    } finally {
      clearInterval(timer);
    }
    if (signal.aborted) final = { status: 'stopped' };
    try {
      flush();
      this.repo.setStatus(card.id, final.status, final.errorText ?? null);
    } catch {
      // canvas apagado durante o stream: nada a gravar
    }
    // Card excluído durante o stream: o front já o tirou da tela (evento 'removed').
    if (!this.repo.getCard(card.id)) return;
    try {
      this.repo.insertRun(card.id, {
        startedAt,
        durationMs: Date.now() - startedAt,
        status: final.status,
        model: metaModel ?? usage?.model ?? card.model,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null,
        cacheReadTokens: usage?.cacheReadTokens ?? null,
        cacheWriteTokens: usage?.cacheWriteTokens ?? null,
        costUsd: usage?.costUsd ?? null,
        contextCardIds,
      });
    } catch {
      // o registro da execução é só informativo: não derruba a resposta
    }
    this.bus.emit({ ...base, kind: 'status', ...final });
  }
}
