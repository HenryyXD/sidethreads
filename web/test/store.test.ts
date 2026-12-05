import type { CanvasGraph, CardRow } from '@sidethreads/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { createAppStore } from '../src/state/store.ts';

function card(id: string, extra: Partial<CardRow> = {}): CardRow {
  return {
    id, canvasId: 'C', columnId: 'M', parentId: null, seq: 1, question: 'q', answer: '', status: 'queued',
    errorText: null, model: 'haiku', toolSummary: null, origin: 'native', x: null, y: null, pinned: false, createdAt: 0, ...extra,
  };
}
const graph = (cards: CardRow[]): CanvasGraph => ({
  canvas: { id: 'C', projectId: 'P', name: 'c', model: 'haiku', viewport: null, createdAt: 0, updatedAt: 0 },
  columns: [{ id: 'M', canvasId: 'C', anchorCardId: null, quoteText: null, origin: 'native', collapsed: false, title: null, createdAt: 0 }],
  cards,
});

let store: ReturnType<typeof createAppStore>;
beforeEach(() => {
  store = createAppStore();
  store.getState().setGraph(graph([card('a'), card('b', { status: 'done', answer: 'pronto' })]));
});

describe('applyCardEvent', () => {
  it('delta acumula a resposta', () => {
    const { applyCardEvent } = store.getState();
    applyCardEvent({ cardId: 'a', canvasId: 'C', kind: 'delta', text: 'Ol' });
    applyCardEvent({ cardId: 'a', canvasId: 'C', kind: 'delta', text: 'á 💡' });
    expect(store.getState().graph!.cards[0]!.answer).toBe('Olá 💡');
  });

  it('status atualiza o card e o erro', () => {
    store.getState().applyCardEvent({ cardId: 'a', canvasId: 'C', kind: 'status', status: 'error', errorText: 'Not logged in', errorKind: 'not-logged-in' });
    expect(store.getState().graph!.cards[0]).toMatchObject({ status: 'error', errorText: 'Not logged in' });
    expect(store.getState().errorKinds['a']).toBe('not-logged-in');
  });

  it('voltar para queued (retry) zera resposta e erro', () => {
    const s = store.getState();
    s.applyCardEvent({ cardId: 'b', canvasId: 'C', kind: 'status', status: 'queued' });
    expect(store.getState().graph!.cards[1]).toMatchObject({ status: 'queued', answer: '', errorText: null });
  });

  it('não mexe em outros cards e ignora outro canvas ou card desconhecido', () => {
    const before = store.getState().graph;
    store.getState().applyCardEvent({ cardId: 'a', canvasId: 'OUTRO', kind: 'delta', text: 'x' });
    store.getState().applyCardEvent({ cardId: 'zz', canvasId: 'C', kind: 'delta', text: 'x' });
    expect(store.getState().graph).toBe(before);
    store.getState().applyCardEvent({ cardId: 'a', canvasId: 'C', kind: 'delta', text: 'x' });
    expect(store.getState().graph!.cards[1]).toBe(before!.cards[1]);
  });
});

describe('applySnapshot (revisão final #1)', () => {
  it('reaplica só os eventos posteriores ao snapshot, inclusive o done', () => {
    const snap = { ...graph([card('a', { status: 'streaming', answer: 'Olá' })]), eventSeq: 5 };
    const unknown = store.getState().applySnapshot(snap, [
      { seq: 4, cardId: 'a', canvasId: 'C', kind: 'delta', text: 'Ol' },
      { seq: 5, cardId: 'a', canvasId: 'C', kind: 'delta', text: 'á' },
      { seq: 6, cardId: 'a', canvasId: 'C', kind: 'delta', text: ' mundo' },
      { seq: 7, cardId: 'a', canvasId: 'C', kind: 'status', status: 'done' },
    ]);
    expect(unknown).toBe(false);
    expect(store.getState().graph!.cards[0]).toMatchObject({ answer: 'Olá mundo', status: 'done' });
  });

  it('evento direto que o snapshot já contém é ignorado', () => {
    store.getState().applySnapshot({ ...graph([card('a', { status: 'streaming', answer: 'Olá' })]), eventSeq: 5 }, []);
    store.getState().applyCardEvent({ seq: 5, cardId: 'a', canvasId: 'C', kind: 'delta', text: 'á' });
    store.getState().applyCardEvent({ seq: 6, cardId: 'a', canvasId: 'C', kind: 'delta', text: '!' });
    expect(store.getState().graph!.cards[0]!.answer).toBe('Olá!');
  });

  it('avisa quando um evento posterior é de um card que o snapshot não tem', () => {
    const unknown = store.getState().applySnapshot({ ...graph([card('a')]), eventSeq: 2 }, [
      { seq: 3, cardId: 'novo', canvasId: 'C', kind: 'status', status: 'queued' },
    ]);
    expect(unknown).toBe(true);
  });
});

describe('removeCards (C2)', () => {
  it('tira os cards, os ramos que ficaram vazios, e limpa seleção e citação', () => {
    const s = store.getState();
    s.setGraph({
      ...graph([card('a'), card('b', { parentId: 'a' }), card('c', { parentId: 'b', columnId: 'R' })]),
      columns: [
        { id: 'M', canvasId: 'C', anchorCardId: null, quoteText: null, origin: 'native', collapsed: false, title: null, createdAt: 0 },
        { id: 'R', canvasId: 'C', anchorCardId: 'a', quoteText: null, origin: 'native', collapsed: false, title: null, createdAt: 0 },
      ],
    });
    s.selectCard('c');
    s.setQuote({ cardId: 'b', text: 'x' });
    store.getState().applyCardEvent({ cardId: 'b', canvasId: 'C', kind: 'removed', cardIds: ['b', 'c'] });
    const st = store.getState();
    expect(st.graph!.cards.map((c) => c.id)).toEqual(['a']);
    expect(st.graph!.columns.map((c) => c.id)).toEqual(['M']);
    expect(st.selectedCardId).toBeNull();
    expect(st.quote).toBeNull();
  });
});

describe('avisos e eventos de mudança', () => {
  it('o evento changed não mexe no grafo local (quem recebe recarrega)', () => {
    const before = store.getState().graph;
    store.getState().applyCardEvent({ cardId: 'a', canvasId: 'C', kind: 'changed' });
    expect(store.getState().graph).toBe(before);
  });

  it('toasts: empilha no máximo 3 e dispensa por id', () => {
    const s = store.getState();
    for (const t of ['1', '2', '3', '4']) s.pushToast(t);
    expect(store.getState().toasts.map((x) => x.text)).toEqual(['2', '3', '4']);
    store.getState().dismissToast(store.getState().toasts[0]!.id);
    expect(store.getState().toasts.map((x) => x.text)).toEqual(['3', '4']);
  });

  it('projectsLoaded só vira true depois da primeira lista', () => {
    expect(store.getState().projectsLoaded).toBe(false);
    store.getState().setProjects([]);
    expect(store.getState().projectsLoaded).toBe(true);
  });
});
