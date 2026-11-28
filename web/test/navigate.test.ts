import type { CanvasGraph, CardRow, ColumnRow } from '@sidethreads/shared';
import { describe, expect, it } from 'vitest';
import { navigate } from '../src/keyboard/navigate.ts';

const card = (id: string, columnId: string, seq: number): CardRow => ({
  id, canvasId: 'C', columnId, parentId: null, seq, question: id, answer: '', status: 'done', errorText: null, model: 'haiku',
  toolSummary: null, origin: 'native', x: 0, y: 0, pinned: false, createdAt: seq,
});
const col = (id: string, anchorCardId: string | null, createdAt = 0): ColumnRow => ({
  id, canvasId: 'C', anchorCardId, quoteText: null, origin: 'native', collapsed: false, title: null, createdAt,
});
const graph: CanvasGraph = {
  canvas: { id: 'C', projectId: 'P', name: 'c', model: 'haiku', viewport: null, createdAt: 0, updatedAt: 0 },
  columns: [col('M', null), col('R', 'b', 1), col('S', 'b', 2)],
  cards: [card('a', 'M', 1), card('b', 'M', 2), card('c', 'M', 3), card('r1', 'R', 1), card('r2', 'R', 2), card('s1', 'S', 1)],
};

describe('navigate', () => {
  it('sem seleção → último da principal', () => expect(navigate(graph, null, 'prev')).toBe('c'));
  it('↑/↓ dentro da coluna', () => {
    expect(navigate(graph, 'b', 'prev')).toBe('a');
    expect(navigate(graph, 'b', 'next')).toBe('c');
    expect(navigate(graph, 'c', 'next')).toBeNull();
  });
  it('↑ no primeiro card do ramo vai para a âncora', () => expect(navigate(graph, 'r1', 'prev')).toBe('b'));
  it('← âncora, → primeiro ramo (o mais antigo)', () => {
    expect(navigate(graph, 'r2', 'toAnchor')).toBe('b');
    expect(navigate(graph, 'a', 'toAnchor')).toBeNull();
    expect(navigate(graph, 'b', 'toBranch')).toBe('r1');
    expect(navigate(graph, 'a', 'toBranch')).toBeNull();
  });
});
