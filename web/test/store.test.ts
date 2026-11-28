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
