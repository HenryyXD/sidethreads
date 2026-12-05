/** Automatic tree layout. Pure: positions come from the tree shape and the measured card heights. */
export const LAYOUT = { cardWidth: 420, colGap: 80, rowGap: 28, columnHeadGap: 56, estHeight: 300 } as const;

export type Rect = { x: number; y: number; w: number; h: number };

export interface LayoutCard {
  id: string;
  columnId: string;
  seq: number;
  x: number | null;
  y: number | null;
  pinned: boolean;
}

export interface LayoutColumn {
  id: string;
  anchorCardId: string | null;
  createdAt: number;
}

export interface LayoutOptions {
  /** Treat every card as free (the "Organize" action). */
  ignorePinned?: boolean;
}

/**
 * Lays the tree out left to right: the main column at x = 0, each branch column one column to the right
 * of the card it came from, starting at that card's height. Cards in a column stack with a fixed gap, so
 * a card that grows (streaming, code highlighting, retry) pushes the ones below it and the branches
 * hanging from them. Columns that share a lane stack one under the other instead of overlapping.
 * Pinned cards (the user dragged them) keep their position and act as obstacles for the others.
 */
export function layoutTree(
  columns: LayoutColumn[],
  cards: LayoutCard[],
  heightOf: (id: string) => number | undefined,
  opts: LayoutOptions = {},
): Map<string, { x: number; y: number }> {
  const W = LAYOUT.cardWidth;
  const height = (id: string) => heightOf(id) || LAYOUT.estHeight;
  const rects = new Map<string, Rect>();
  const isPinned = (c: LayoutCard) => !opts.ignorePinned && c.pinned && c.x !== null && c.y !== null;
  for (const c of cards) if (isPinned(c)) rects.set(c.id, { x: c.x!, y: c.y!, w: W, h: height(c.id) });

  // Drops downward until the slot [y, y + h] touches nothing (keeping rowGap away from other cards).
  const settle = (x: number, y: number, h: number, gap: number): number => {
    for (;;) {
      const hit = [...rects.values()].find((r) => x < r.x + r.w && r.x < x + W && y < r.y + r.h + gap && r.y < y + h + gap);
      if (!hit) return y;
      y = hit.y + hit.h + gap;
    }
  };

  const byColumn = new Map<string, LayoutCard[]>();
  for (const c of cards) {
    const l = byColumn.get(c.columnId);
    if (l) l.push(c);
    else byColumn.set(c.columnId, [c]);
  }
  for (const l of byColumn.values()) l.sort((a, b) => a.seq - b.seq);
  const cardById = new Map(cards.map((c) => [c.id, c]));

  const layoutColumn = (col: LayoutColumn) => {
    const list = byColumn.get(col.id) ?? [];
    const anchor = col.anchorCardId ? rects.get(col.anchorCardId) : undefined;
    const colX = anchor ? anchor.x + W + LAYOUT.colGap : 0;
    let bottom: number | null = null;
    list.forEach((c, i) => {
      const pinnedRect = isPinned(c) ? rects.get(c.id) : undefined;
      if (pinnedRect) {
        bottom = pinnedRect.y + pinnedRect.h;
        return;
      }
      const h = height(c.id);
      let y: number;
      if (i === 0 || bottom === null) y = settle(colX, anchor ? anchor.y : 0, h, LAYOUT.columnHeadGap);
      else y = settle(colX, bottom + LAYOUT.rowGap, h, LAYOUT.rowGap);
      rects.set(c.id, { x: colX, y, w: W, h });
      bottom = y + h;
    });
  };

  // Rounds: a column is laid out once the card it hangs from has a place.
  let pending = columns.slice();
  while (pending.length > 0) {
    let ready = pending.filter((c) => !c.anchorCardId || rects.has(c.anchorCardId) || !cardById.has(c.anchorCardId));
    if (ready.length === 0) ready = [pending[0]!]; // defensive: a broken anchor never blocks the rest
    ready.sort((a, b) => {
      const ay = a.anchorCardId ? (rects.get(a.anchorCardId)?.y ?? 0) : -1;
      const by = b.anchorCardId ? (rects.get(b.anchorCardId)?.y ?? 0) : -1;
      return ay - by || a.createdAt - b.createdAt;
    });
    for (const col of ready) layoutColumn(col);
    const done = new Set(ready.map((c) => c.id));
    pending = pending.filter((c) => !done.has(c.id));
  }

  const out = new Map<string, { x: number; y: number }>();
  for (const c of cards) {
    const r = rects.get(c.id);
    if (r) out.set(c.id, { x: r.x, y: r.y });
  }
  return out;
}
