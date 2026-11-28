import type { CanvasGraph, CardRow, ColumnRow } from '@sidethreads/shared';
import { describe, expect, it } from 'vitest';
import { placeUnplaced, settlePlacements } from '../src/canvas/placement.ts';

function card(id: string, columnId: string, parentId: string | null, seq: number, pos: [number, number] | null, extra: Partial<CardRow> = {}): CardRow {
  return {
    id, canvasId: 'C', columnId, parentId, seq, question: id, answer: '', status: 'done', errorText: null, model: 'haiku',
    toolSummary: null, origin: 'native', x: pos ? pos[0] : null, y: pos ? pos[1] : null, pinned: false, createdAt: seq, ...extra,
  };
}
const col = (id: string, anchorCardId: string | null): ColumnRow => ({
  id, canvasId: 'C', anchorCardId, quoteText: null, origin: 'native', collapsed: false, title: null, createdAt: 0,
});
const g = (columns: ColumnRow[], cards: CardRow[]): CanvasGraph => ({
  canvas: { id: 'C', projectId: 'P', name: 'c', model: 'haiku', viewport: null, createdAt: 0, updatedAt: 0 },
  columns,
  cards,
});
const h = (map: Record<string, number>) => (id: string) => map[id];

describe('placeUnplaced', () => {
  it('primeiro card da Principal vai para (0,0)', () => {
    expect(placeUnplaced(g([col('M', null)], [card('a', 'M', null, 1, null)]), h({}))).toEqual([{ id: 'a', x: 0, y: 0 }]);
  });

  it('próximo card da coluna fica abaixo do anterior, usando a altura medida', () => {
    const graph = g([col('M', null)], [card('a', 'M', null, 1, [0, 0]), card('b', 'M', 'a', 2, null)]);
    expect(placeUnplaced(graph, h({ a: 300 }))).toEqual([{ id: 'b', x: 0, y: 328 }]);
  });

  it('primeiro card de um ramo: à direita da âncora, na altura dela', () => {
    const graph = g(
      [col('M', null), col('R', 'a')],
      [card('a', 'M', null, 1, [0, 100]), card('b', 'M', 'a', 2, [0, 428]), card('r', 'R', 'a', 1, null, { createdAt: 9 })],
    );
    expect(placeUnplaced(graph, h({ a: 300, b: 300 }))).toEqual([{ id: 'r', x: 500, y: 100 }]);
  });

  it('coloca em cadeia na ordem de criação (card novo usa o recém-colocado)', () => {
    const graph = g([col('M', null)], [card('a', 'M', null, 1, null), card('b', 'M', 'a', 2, null)]);
    expect(placeUnplaced(graph, h({}))).toEqual([
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 0, y: 328 },
    ]);
  });

  it('espera o anterior terminar de responder antes de colocar o seguinte', () => {
    const graph = g([col('M', null)], [card('a', 'M', null, 1, [0, 0], { status: 'streaming' }), card('b', 'M', 'a', 2, null, { status: 'queued' })]);
    expect(placeUnplaced(graph, h({ a: 120 }))).toEqual([]);
  });

  it('nunca devolve cards que já têm posição', () => {
    const graph = g([col('M', null)], [card('a', 'M', null, 1, [40, 40])]);
    expect(placeUnplaced(graph, h({}))).toEqual([]);
  });
});

describe('settlePlacements', () => {
  it('1ª vez: aplica e salva; recarga antiga (x nulo de novo) reaplica a mesma posição sem salvar de novo', () => {
    const memo = new Map<string, { x: number; y: number }>();
    expect(settlePlacements([{ id: 'a', x: 0, y: 0 }], memo)).toEqual({ apply: [{ id: 'a', x: 0, y: 0 }], persist: [{ id: 'a', x: 0, y: 0 }] });
    // grafo recarregado antes do servidor gravar: o cálculo pode dar outro lugar, mas vale o primeiro
    expect(settlePlacements([{ id: 'a', x: 5, y: 9 }], memo)).toEqual({ apply: [{ id: 'a', x: 0, y: 0 }], persist: [] });
  });
});
