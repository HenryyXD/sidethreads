import type { CanvasGraph, CardRow, ColumnRow } from '@sidethreads/shared';
import { describe, expect, it } from 'vitest';
import { graphToFlow } from '../src/canvas/graphToFlow.ts';

function card(id: string, columnId: string, parentId: string | null, seq: number, x = 0, y = 0): CardRow {
  return {
    id, canvasId: 'C', columnId, parentId, seq, question: id, answer: '', status: 'done', errorText: null, model: 'haiku',
    toolSummary: null, origin: 'native', x, y, pinned: false, createdAt: seq,
  };
}
function col(id: string, anchorCardId: string | null, quoteText: string | null = null): ColumnRow {
  return { id, canvasId: 'C', anchorCardId, quoteText, origin: 'native', collapsed: false, title: null, createdAt: 0 };
}

// Principal: a → b → c. Ramo R1 sai de b (com citação) com d → e. Ramo R2 também sai de b com f.
const graph: CanvasGraph = {
  canvas: { id: 'C', projectId: 'P', name: 'c', model: 'haiku', viewport: null, createdAt: 0, updatedAt: 0 },
  columns: [col('M', null), col('R1', 'b', 'trecho'), col('R2', 'b')],
  cards: [
    card('a', 'M', null, 1), card('b', 'M', 'a', 2), card('c', 'M', 'b', 3),
    card('d', 'R1', 'b', 1), card('e', 'R1', 'd', 2), card('f', 'R2', 'b', 1),
  ],
};

describe('graphToFlow', () => {
  it('um node por card, com seleção', () => {
    const { nodes } = graphToFlow(graph, 'd');
    expect(nodes.map((n) => n.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(nodes.find((n) => n.id === 'd')!.selected).toBe(true);
    expect(nodes.find((n) => n.id === 'a')!.selected).toBe(false);
  });

  it('aresta branch da âncora para o primeiro card de cada ramo; citação marcada', () => {
    const { edges } = graphToFlow(graph, null);
    const branch = edges.filter((e) => e.type === 'branch');
    expect(branch.map((e) => [e.source, e.target]).sort()).toEqual([['b', 'd'], ['b', 'f']]);
    expect(branch.find((e) => e.target === 'd')!.data).toMatchObject({ quote: true });
    expect(branch.find((e) => e.target === 'f')!.data).toMatchObject({ quote: false });
  });

  it('arestas retas dentro da coluna e nenhuma entre colunas irmãs', () => {
    const { edges } = graphToFlow(graph, null);
    const inColumn = edges.filter((e) => e.type !== 'branch').map((e) => [e.source, e.target]);
    expect(inColumn.sort()).toEqual([['a', 'b'], ['b', 'c'], ['d', 'e']]);
    const pairs = edges.map((e) => `${e.source}-${e.target}`);
    expect(pairs).not.toContain('d-f');
    expect(pairs).not.toContain('f-d');
    expect(pairs).not.toContain('c-d');
  });

  it('cards sem posição ainda não viram node', () => {
    const g = { ...graph, cards: graph.cards.map((c) => (c.id === 'e' ? { ...c, x: null, y: null } : c)) };
    const { nodes, edges } = graphToFlow(g, null);
    expect(nodes.map((n) => n.id)).not.toContain('e');
    expect(edges.map((e) => e.target)).not.toContain('e');
  });
});
