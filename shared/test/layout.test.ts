import { describe, expect, it } from 'vitest';
import { LAYOUT, placeNewColumn, placeNextInColumn, type Rect } from '../src/layout.ts';

const W = LAYOUT.cardWidth;
const anchor: Rect = { x: 0, y: 200, w: W, h: 300 };

describe('placeNextInColumn', () => {
  it('fica logo abaixo do anterior', () => {
    expect(placeNextInColumn({ x: 0, y: 0, w: 420, h: 300 })).toEqual({ x: 0, y: 328 });
  });
});

describe('placeNewColumn', () => {
  it('sem ocupação: primeira faixa à direita, na altura da âncora', () => {
    expect(placeNewColumn(anchor, [anchor])).toEqual({ x: 500, y: 200 });
  });

  it('faixa ocupada na altura → pula para a seguinte', () => {
    const other: Rect = { x: 500, y: 400, w: W, h: 200 };
    expect(placeNewColumn(anchor, [anchor, other])).toEqual({ x: 1000, y: 200 });
  });

  it('coluna só acima do intervalo não bloqueia', () => {
    const above: Rect = { x: 500, y: -500, w: W, h: 300 };
    expect(placeNewColumn(anchor, [anchor, above])).toEqual({ x: 500, y: 200 });
  });

  it('coluna logo abaixo do intervalo estimado não bloqueia', () => {
    const below: Rect = { x: 500, y: 200 + 600 + 10, w: W, h: 300 };
    expect(placeNewColumn(anchor, [anchor, below])).toEqual({ x: 500, y: 200 });
  });

  it('card deslocado que invade a faixa pela lateral também bloqueia', () => {
    const shifted: Rect = { x: 700, y: 250, w: W, h: 100 };
    expect(placeNewColumn(anchor, [anchor, shifted])).toEqual({ x: 1500, y: 200 });
  });
});
