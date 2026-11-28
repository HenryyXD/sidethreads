/** Colocação de cards novos. Roda uma vez, na criação; nada que já está no canvas se move. */
export const LAYOUT = { cardWidth: 420, colGap: 80, rowGap: 28 } as const;

export type Rect = { x: number; y: number; w: number; h: number };

export function placeNextInColumn(prev: Rect): { x: number; y: number } {
  return { x: prev.x, y: prev.y + prev.h + LAYOUT.rowGap };
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Coluna nova de um ramo: mesma altura da âncora, na primeira faixa livre à direita.
 * Uma faixa está livre se o retângulo [y, y + estHeight] não cruza nenhum card ocupado.
 */
export function placeNewColumn(anchor: Rect, occupied: Rect[], estHeight = 600): { x: number; y: number } {
  const step = LAYOUT.cardWidth + LAYOUT.colGap;
  const y = anchor.y;
  let x = anchor.x + step;
  for (let i = 0; i < 1000; i++, x += step) {
    const slot: Rect = { x, y, w: LAYOUT.cardWidth, h: estHeight };
    if (!occupied.some((r) => overlaps(slot, r))) return { x, y };
  }
  return { x, y };
}
