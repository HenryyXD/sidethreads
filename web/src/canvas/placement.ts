import { LAYOUT, placeNewColumn, placeNextInColumn, type CanvasGraph, type CardRow, type Rect } from '@sidethreads/shared';

/** Altura usada enquanto o card ainda não foi medido. */
export const EST_HEIGHT = 300;

const isLive = (c: CardRow) => c.status === 'queued' || c.status === 'streaming';

/**
 * Calcula a posição dos cards que ainda não têm uma (x/y nulos), na ordem de criação.
 * Roda uma vez por card: o resultado é salvo e nada já colocado se move.
 * O card seguinte de uma coluna espera o anterior terminar, porque a altura dele ainda vai mudar.
 */
export function placeUnplaced(graph: CanvasGraph, heightOf: (id: string) => number | undefined): { id: string; x: number; y: number }[] {
  const columns = new Map(graph.columns.map((c) => [c.id, c]));
  const byId = new Map(graph.cards.map((c) => [c.id, c]));
  const rects = new Map<string, Rect>();
  for (const c of graph.cards) {
    if (c.x !== null && c.y !== null) rects.set(c.id, { x: c.x, y: c.y, w: LAYOUT.cardWidth, h: heightOf(c.id) ?? EST_HEIGHT });
  }

  const pending = graph.cards.filter((c) => c.x === null || c.y === null).sort((a, b) => a.createdAt - b.createdAt || a.seq - b.seq);
  const out: { id: string; x: number; y: number }[] = [];

  for (const card of pending) {
    const col = columns.get(card.columnId);
    if (!col) continue;
    const prev = graph.cards
      .filter((c) => c.columnId === card.columnId && c.seq < card.seq)
      .reduce<CardRow | null>((best, c) => (!best || c.seq > best.seq ? c : best), null);

    let pos: { x: number; y: number } | null = null;
    if (prev) {
      const r = rects.get(prev.id);
      if (r && !isLive(byId.get(prev.id)!)) pos = placeNextInColumn(r);
    } else if (!col.anchorCardId) {
      pos = { x: 0, y: 0 };
    } else {
      const anchor = rects.get(col.anchorCardId);
      if (anchor) pos = placeNewColumn(anchor, [...rects.values()]);
    }
    if (!pos) continue;
    rects.set(card.id, { ...pos, w: LAYOUT.cardWidth, h: heightOf(card.id) ?? EST_HEIGHT });
    out.push({ id: card.id, ...pos });
  }
  return out;
}

type Placement = { id: string; x: number; y: number };

/**
 * Cada card é colocado uma vez só. Se um grafo recarregado antes do servidor gravar a posição
 * trouxer o card sem posição de novo, reaplica a posição já escolhida (sem salvar outra vez).
 */
export function settlePlacements(todo: Placement[], memo: Map<string, { x: number; y: number }>): { apply: Placement[]; persist: Placement[] } {
  const apply: Placement[] = [];
  const persist: Placement[] = [];
  for (const p of todo) {
    const prev = memo.get(p.id);
    if (prev) {
      apply.push({ id: p.id, ...prev });
      continue;
    }
    memo.set(p.id, { x: p.x, y: p.y });
    apply.push(p);
    persist.push(p);
  }
  return { apply, persist };
}
