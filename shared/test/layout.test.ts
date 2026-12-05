import { describe, expect, it } from 'vitest';
import { LAYOUT, layoutTree, type LayoutCard, type LayoutColumn } from '../src/layout.ts';

const W = LAYOUT.cardWidth;
const card = (id: string, columnId: string, seq: number, extra: Partial<LayoutCard> = {}): LayoutCard => ({
  id, columnId, seq, x: null, y: null, pinned: false, ...extra,
});
const col = (id: string, anchorCardId: string | null, createdAt = 0): LayoutColumn => ({ id, anchorCardId, createdAt });
const heights = (m: Record<string, number>) => (id: string) => m[id];

function overlapping(pos: Map<string, { x: number; y: number }>, h: (id: string) => number) {
  const ids = [...pos.keys()];
  const hits: string[] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const a = pos.get(ids[i]!)!, b = pos.get(ids[j]!)!;
      if (a.x < b.x + W && b.x < a.x + W && a.y < b.y + h(ids[j]!) && b.y < a.y + h(ids[i]!)) hits.push(`${ids[i]}~${ids[j]}`);
    }
  return hits;
}

describe('layoutTree', () => {
  it('stacks the main column from (0,0) using measured heights', () => {
    const pos = layoutTree([col('M', null)], [card('a', 'M', 1), card('b', 'M', 2), card('c', 'M', 3)], heights({ a: 100, b: 200, c: 50 }));
    expect(pos.get('a')).toEqual({ x: 0, y: 0 });
    expect(pos.get('b')).toEqual({ x: 0, y: 100 + LAYOUT.rowGap });
    expect(pos.get('c')).toEqual({ x: 0, y: 100 + 200 + 2 * LAYOUT.rowGap });
  });

  it('uses an estimate for cards that were not measured yet', () => {
    const pos = layoutTree([col('M', null)], [card('a', 'M', 1), card('b', 'M', 2)], () => undefined);
    expect(pos.get('b')!.y).toBe(LAYOUT.estHeight + LAYOUT.rowGap);
  });

  it('puts a branch one column to the right of its anchor, at the anchor height', () => {
    const pos = layoutTree([col('M', null), col('R', 'b')], [card('a', 'M', 1), card('b', 'M', 2), card('r', 'R', 1)], heights({ a: 100, b: 100, r: 100 }));
    expect(pos.get('r')).toEqual({ x: W + LAYOUT.colGap, y: 128 });
  });

  it('nests branches of branches further right', () => {
    const pos = layoutTree(
      [col('M', null), col('R', 'a', 1), col('S', 'r', 2)],
      [card('a', 'M', 1), card('r', 'R', 1), card('s', 'S', 1)],
      heights({ a: 100, r: 100, s: 100 }),
    );
    expect(pos.get('s')!.x).toBe(2 * (W + LAYOUT.colGap));
  });

  it('stacks sibling branches from the same anchor instead of overlapping', () => {
    const cards = [card('a', 'M', 1), card('r', 'R', 1), card('r2', 'R', 2), card('s', 'S', 1)];
    const h = heights({ a: 100, r: 200, r2: 200, s: 100 });
    const pos = layoutTree([col('M', null), col('R', 'a', 1), col('S', 'a', 2)], cards, h);
    expect(pos.get('s')!.x).toBe(pos.get('r')!.x);
    expect(pos.get('s')!.y).toBeGreaterThanOrEqual(pos.get('r2')!.y + 200);
    expect(overlapping(pos, (id) => h(id) ?? 300)).toEqual([]);
  });

  it('growth of a card pushes the next ones and the branches that hang from them', () => {
    const cols = [col('M', null), col('R', 'b')];
    const cards = [card('a', 'M', 1), card('b', 'M', 2), card('r', 'R', 1)];
    const before = layoutTree(cols, cards, heights({ a: 100, b: 100, r: 100 }));
    const after = layoutTree(cols, cards, heights({ a: 400, b: 100, r: 100 }));
    expect(after.get('b')!.y - before.get('b')!.y).toBe(300);
    expect(after.get('r')!.y - before.get('r')!.y).toBe(300);
  });

  it('a growing card in a branch does not push anything left of it', () => {
    const cols = [col('M', null), col('R', 'a')];
    const cards = [card('a', 'M', 1), card('b', 'M', 2), card('r', 'R', 1)];
    const pos = layoutTree(cols, cards, heights({ a: 100, b: 100, r: 2000 }));
    expect(pos.get('b')).toEqual({ x: 0, y: 128 });
  });

  it('keeps pinned cards where the user left them and flows the others around', () => {
    const cols = [col('M', null)];
    const cards = [card('a', 'M', 1), card('b', 'M', 2, { x: 50, y: 900, pinned: true }), card('c', 'M', 3)];
    const h = heights({ a: 100, b: 100, c: 100 });
    const pos = layoutTree(cols, cards, h);
    expect(pos.get('b')).toEqual({ x: 50, y: 900 });
    expect(pos.get('c')!.y).toBe(900 + 100 + LAYOUT.rowGap);
    expect(overlapping(pos, (id) => h(id) ?? 300)).toEqual([]);
  });

  it('does not drop an unpinned card on top of a pinned one', () => {
    const cards = [card('a', 'M', 1), card('b', 'M', 2), card('p', 'Z', 1, { x: 0, y: 120, pinned: true })];
    const h = heights({ a: 100, b: 100, p: 100 });
    const pos = layoutTree([col('M', null), col('Z', 'a')], cards, h);
    expect(overlapping(pos, (id) => h(id) ?? 300)).toEqual([]);
  });

  it('ignorePinned (Organize) lays everything out again', () => {
    const cards = [card('a', 'M', 1), card('b', 'M', 2, { x: 700, y: 900, pinned: true })];
    const pos = layoutTree([col('M', null)], cards, heights({ a: 100, b: 100 }), { ignorePinned: true });
    expect(pos.get('b')).toEqual({ x: 0, y: 128 });
  });

  it('never overlaps on a bigger mixed tree', () => {
    const cols = [col('M', null), col('R1', 'a', 1), col('R2', 'b', 2), col('R3', 'a', 3), col('R4', 'r1b', 4)];
    const cards = [
      card('a', 'M', 1), card('b', 'M', 2), card('c', 'M', 3),
      card('r1a', 'R1', 1), card('r1b', 'R1', 2),
      card('r2a', 'R2', 1), card('r2b', 'R2', 2),
      card('r3a', 'R3', 1), card('r4a', 'R4', 1), card('r4b', 'R4', 2),
    ];
    const hs: Record<string, number> = { a: 700, b: 150, c: 320, r1a: 500, r1b: 900, r2a: 260, r2b: 410, r3a: 640, r4a: 220, r4b: 300 };
    const pos = layoutTree(cols, cards, heights(hs));
    expect(pos.size).toBe(cards.length);
    expect(overlapping(pos, (id) => hs[id]!)).toEqual([]);
  });

  it('survives an anchor that does not exist', () => {
    const pos = layoutTree([col('M', null), col('R', 'ghost')], [card('a', 'M', 1), card('r', 'R', 1)], heights({}));
    expect(pos.size).toBe(2);
  });
});
