import { buildContext, type CardNode, type ColumnInfo } from '@sidethreads/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDb } from '../../src/db/open.ts';
import { Repo } from '../../src/db/repo.ts';
import { EventBus, type CardEvent } from '../../src/streams/bus.ts';
import { BusyColumnError, StreamManager } from '../../src/streams/manager.ts';
import { FakeProvider } from '../helpers/fakeProvider.ts';

let repo: Repo;
let provider: FakeProvider;
let bus: EventBus;
let mgr: StreamManager;
let canvasId: string;
let events: CardEvent[];

beforeEach(() => {
  repo = new Repo(openDb(':memory:'));
  provider = new FakeProvider();
  bus = new EventBus();
  mgr = new StreamManager(repo, provider, bus, { flushMs: 10 });
  canvasId = repo.createCanvas(repo.createProject('P').id, 'C', 'haiku').id;
  events = [];
  bus.subscribe(canvasId, (e) => events.push(e));
});

const statusOf = (id: string) => repo.getCard(id)!.status;
const waitStatus = (id: string, s: string) => vi.waitFor(() => expect(statusOf(id)).toBe(s), { timeout: 2000, interval: 5 });

/** Faz uma pergunta e deixa o provider responder `text` e terminar. */
async function answered(fromCardId: string | null, question: string, text = `resp:${question}`) {
  provider.auto = [{ type: 'delta', text }, { type: 'done' }];
  const r = mgr.ask({ canvasId, fromCardId, question, quote: null });
  await waitStatus(r.cardId, 'done');
  provider.auto = null;
  return r.cardId;
}

describe('StreamManager', () => {
  it('ask: queued → streaming → deltas → done; answer = concatenação', async () => {
    const { cardId } = mgr.ask({ canvasId, fromCardId: null, question: 'oi', quote: null });
    await vi.waitFor(() => expect(provider.calls).toHaveLength(1));
    const call = provider.calls[0]!;
    call.emit({ type: 'meta', authSource: 'plan' }, { type: 'delta', text: 'Ol' }, { type: 'delta', text: 'á 💡' });
    call.finish();
    await waitStatus(cardId, 'done');
    expect(repo.getCard(cardId)!.answer).toBe('Olá 💡');
    const mine = events.filter((e) => e.cardId === cardId);
    expect(mine.filter((e) => e.kind === 'status').map((e) => e.kind === 'status' && e.status)).toEqual(['queued', 'streaming', 'done']);
    expect(mine.filter((e) => e.kind === 'delta').map((e) => e.kind === 'delta' && e.text).join('')).toBe('Olá 💡');
    expect(provider.calls[0]!.req.model).toBe('haiku');
  });

  it('no máximo 3 em streaming; o 4º começa quando um termina', async () => {
    const root = await answered(null, 'raiz');
    // 4 perguntas a partir da raiz: a 1ª continua a principal; as outras abrem ramos
    const ids = ['a', 'b', 'c', 'd'].map((q) => mgr.ask({ canvasId, fromCardId: root, question: q, quote: q === 'a' ? null : q }).cardId);
    await vi.waitFor(() => expect(provider.calls).toHaveLength(4)); // 1 da raiz + 3
    expect(mgr.activeCount()).toBe(3);
    expect(ids.map(statusOf)).toEqual(['streaming', 'streaming', 'streaming', 'queued']);
    provider.calls[1]!.finish();
    await waitStatus(ids[3]!, 'streaming');
    expect(mgr.activeCount()).toBe(3);
  });

  it('1 por coluna: a segunda pergunta da mesma coluna espera', async () => {
    const root = await answered(null, 'raiz');
    const a = mgr.ask({ canvasId, fromCardId: root, question: 'a', quote: null });
    await waitStatus(a.cardId, 'streaming');
    expect(() => mgr.ask({ canvasId, fromCardId: a.cardId, question: 'b', quote: null })).toThrow(BusyColumnError);
    expect(() => mgr.ask({ canvasId, fromCardId: null, question: 'b', quote: null })).toThrow(BusyColumnError);
  });

  it('ask a partir de um card em streaming → BusyColumnError, inclusive com citação', async () => {
    const { cardId } = mgr.ask({ canvasId, fromCardId: null, question: 'oi', quote: null });
    await waitStatus(cardId, 'streaming');
    expect(() => mgr.ask({ canvasId, fromCardId: cardId, question: 'x', quote: 'trecho' })).toThrow(BusyColumnError);
    expect(repo.getCanvasGraph(canvasId)!.columns).toHaveLength(1);
  });

  it('stop no meio: stopped, parcial salvo, signal abortado, vaga liberada', async () => {
    const root = await answered(null, 'raiz');
    const ids = ['a', 'b', 'c', 'd'].map((q) => mgr.ask({ canvasId, fromCardId: root, question: q, quote: q }).cardId);
    await vi.waitFor(() => expect(mgr.activeCount()).toBe(3));
    const call = provider.calls[1]!;
    call.emit({ type: 'delta', text: 'parcial' });
    await vi.waitFor(() => expect(events.some((e) => e.kind === 'delta' && e.text === 'parcial')).toBe(true));
    mgr.stop(ids[0]!);
    await waitStatus(ids[0]!, 'stopped');
    expect(call.aborted).toBe(true);
    expect(repo.getCard(ids[0]!)!.answer).toBe('parcial');
    await waitStatus(ids[3]!, 'streaming');
  });

  it('stop num card na fila → stopped sem chamar o provider', async () => {
    const root = await answered(null, 'raiz');
    const ids = ['a', 'b', 'c', 'd'].map((q) => mgr.ask({ canvasId, fromCardId: root, question: q, quote: q }).cardId);
    await vi.waitFor(() => expect(mgr.activeCount()).toBe(3));
    mgr.stop(ids[3]!);
    expect(statusOf(ids[3]!)).toBe('stopped');
    for (const c of provider.calls.slice(1)) c.finish();
    await waitStatus(ids[2]!, 'done');
    expect(provider.calls).toHaveLength(4);
  });

  it('erro do provider → card error com errorText; retry funciona e substitui a resposta', async () => {
    provider.auto = [{ type: 'delta', text: 'lixo' }, { type: 'error', kind: 'not-logged-in', message: 'Not logged in · Please run /login' }];
    const { cardId } = mgr.ask({ canvasId, fromCardId: null, question: 'oi', quote: null });
    await waitStatus(cardId, 'error');
    expect(repo.getCard(cardId)).toMatchObject({ errorText: 'Not logged in · Please run /login' });
    const errEv = events.find((e) => e.kind === 'status' && e.status === 'error');
    expect(errEv).toMatchObject({ errorText: 'Not logged in · Please run /login', errorKind: 'not-logged-in' });
    provider.auto = [{ type: 'delta', text: 'certo' }, { type: 'done' }];
    mgr.retry(cardId);
    await waitStatus(cardId, 'done');
    expect(repo.getCard(cardId)).toMatchObject({ answer: 'certo', errorText: null });
  });

  it('provider que lança exceção → card error, e a fila segue', async () => {
    const bad = new StreamManager(repo, { id: 'x', stream: () => { throw new Error('boom'); } }, bus, { flushMs: 10 });
    const { cardId } = bad.ask({ canvasId, fromCardId: null, question: 'oi', quote: null });
    await waitStatus(cardId, 'error');
    expect(repo.getCard(cardId)!.errorText).toBe('boom');
    expect(bad.activeCount()).toBe(0);
  });

  it('o contexto enviado é o buildContext do grafo', async () => {
    const m1 = await answered(null, 'p1');
    const m2 = await answered(m1, 'p2');
    await answered(m2, 'p3');
    const { cardId } = mgr.ask({ canvasId, fromCardId: m2, question: 'ramo?', quote: '1/λ⁴' });
    await vi.waitFor(() => expect(provider.calls).toHaveLength(4));
    const g = repo.getCanvasGraph(canvasId)!;
    const cards = new Map<string, CardNode>(g.cards.filter((c) => c.id !== cardId).map((c) => [c.id, c]));
    const cols = new Map<string, ColumnInfo>(g.columns.map((c) => [c.id, c]));
    expect(provider.calls[3]!.req.messages).toEqual(buildContext(cards, cols, m2, 'ramo?', '1/λ⁴'));
    expect(provider.calls[3]!.req.messages.map((m) => m.text).join('\n')).not.toContain('p3');
  });
});

describe('graph consistente com os eventos (revisão final #1)', () => {
  it('eventos têm seq crescente; flushPending grava o texto já emitido antes do intervalo', async () => {
    mgr = new StreamManager(repo, provider, bus, { flushMs: 60_000 });
    const { cardId } = mgr.ask({ canvasId, fromCardId: null, question: 'oi', quote: null });
    await vi.waitFor(() => expect(provider.calls).toHaveLength(1));
    provider.calls[0]!.emit({ type: 'delta', text: 'parcial' });
    await vi.waitFor(() => expect(events.some((e) => e.kind === 'delta')).toBe(true));
    expect(repo.getCard(cardId)!.answer).toBe('');
    mgr.flushPending();
    expect(repo.getCard(cardId)!.answer).toBe('parcial');
    const seqs = events.map((e) => e.seq);
    expect(seqs.every((n) => typeof n === 'number')).toBe(true);
    expect(seqs).toEqual([...seqs].sort((a, b) => a! - b!));
    expect(new Set(seqs).size).toBe(seqs.length);
    expect(bus.lastSeq).toBe(seqs.at(-1));
    provider.calls[0]!.finish();
    await waitStatus(cardId, 'done');
    expect(repo.getCard(cardId)!.answer).toBe('parcial');
  });
});
