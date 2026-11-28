import { LAYOUT, type CanvasGraph, type CardRow, type ColumnRow } from '@sidethreads/shared';
import type { Edge, Node } from '@xyflow/react';

/** Rótulo mostrado acima do primeiro card de cada coluna. */
export type ColumnLabel = { kind: 'main' } | { kind: 'branch'; n: number; quote: string | null };

export type CardNodeData = { card: CardRow; label: ColumnLabel | null };
export type CardFlowNode = Node<CardNodeData, 'card'>;
export type BranchEdgeData = { quote: boolean };
export type FlowEdge = Edge<BranchEdgeData>;

/** Número de cada ramo na ordem de criação (Principal não conta). */
export function branchNumbers(columns: ColumnRow[]): Map<string, number> {
  const out = new Map<string, number>();
  let n = 0;
  for (const c of columns) if (c.anchorCardId) out.set(c.id, ++n);
  return out;
}

/**
 * Converte o grafo do canvas em nodes/edges do React Flow.
 * Cards sem posição ainda (x/y nulos) ficam de fora até serem colocados.
 */
export function graphToFlow(graph: CanvasGraph, selectedId: string | null): { nodes: CardFlowNode[]; edges: FlowEdge[] } {
  const columns = new Map(graph.columns.map((c) => [c.id, c]));
  const numbers = branchNumbers(graph.columns);
  const placed = graph.cards.filter((c) => c.x !== null && c.y !== null);
  const placedIds = new Set(placed.map((c) => c.id));
  const firstOfColumn = new Map<string, CardRow>();
  for (const c of graph.cards) {
    const f = firstOfColumn.get(c.columnId);
    if (!f || c.seq < f.seq) firstOfColumn.set(c.columnId, c);
  }

  const nodes: CardFlowNode[] = placed.map((card) => {
    const col = columns.get(card.columnId);
    let label: ColumnLabel | null = null;
    if (col && firstOfColumn.get(col.id)?.id === card.id) {
      label = col.anchorCardId ? { kind: 'branch', n: numbers.get(col.id) ?? 0, quote: col.quoteText } : { kind: 'main' };
    }
    return {
      id: card.id,
      type: 'card',
      position: { x: card.x!, y: card.y! },
      width: LAYOUT.cardWidth,
      selected: card.id === selectedId,
      dragHandle: '.drag-handle',
      data: { card, label },
    };
  });

  const edges: FlowEdge[] = [];
  for (const card of placed) {
    if (!card.parentId || !placedIds.has(card.parentId)) continue;
    const col = columns.get(card.columnId);
    const isBranchStart = !!col?.anchorCardId && col.anchorCardId === card.parentId && firstOfColumn.get(col.id)?.id === card.id;
    if (isBranchStart) {
      edges.push({
        id: `b-${card.parentId}-${card.id}`,
        source: card.parentId,
        target: card.id,
        sourceHandle: 'r',
        targetHandle: 'l',
        type: 'branch',
        className: col.quoteText ? 'quote' : undefined,
        data: { quote: !!col.quoteText },
        selectable: false,
      });
    } else {
      edges.push({
        id: `c-${card.parentId}-${card.id}`,
        source: card.parentId,
        target: card.id,
        sourceHandle: 'b',
        targetHandle: 't',
        type: 'straight',
        selectable: false,
      });
    }
  }
  return { nodes, edges };
}
