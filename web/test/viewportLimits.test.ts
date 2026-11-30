import { describe, expect, it } from 'vitest';
import { clampViewport, fitViewport, overlayInsets, viewLimits, zoomAt } from '../src/canvas/viewportLimits.ts';

const view = { width: 1000, height: 800 };
const insets = { top: 40, right: 24, bottom: 160, left: 60 };

describe('fitViewport (Ver tudo, F3)', () => {
  it('enquadra o conteúdo na área livre, fora do compositor e dos controles', () => {
    const b = { x: 0, y: 0, width: 1880, height: 1200 };
    const vp = fitViewport(b, view, insets, 1);
    const left = b.x * vp.zoom + vp.x;
    const right = (b.x + b.width) * vp.zoom + vp.x;
    const top = b.y * vp.zoom + vp.y;
    const bottom = (b.y + b.height) * vp.zoom + vp.y;
    expect(left).toBeGreaterThanOrEqual(insets.left - 0.5);
    expect(right).toBeLessThanOrEqual(view.width - insets.right + 0.5);
    expect(top).toBeGreaterThanOrEqual(insets.top - 0.5);
    expect(bottom).toBeLessThanOrEqual(view.height - insets.bottom + 0.5);
  });

  it('não aproxima além do maxZoom e centraliza o conteúdo pequeno', () => {
    const vp = fitViewport({ x: 0, y: 0, width: 420, height: 200 }, view, insets, 1);
    expect(vp.zoom).toBe(1);
    const cx = 210 + vp.x;
    expect(cx).toBeCloseTo((insets.left + view.width - insets.right) / 2);
  });
});

describe('overlayInsets', () => {
  it('desconta o minimapa pelo lado que custa menos espaço', () => {
    const wide = overlayInsets({ composer: 120, minimap: { width: 200, height: 150 } }, { x: 0, y: 0, width: 3000, height: 400 }, view);
    // conteúdo largo e baixo: o minimapa vai para baixo (sobra altura), não come a largura
    expect(wide.right).toBeLessThan(200);
    const tall = overlayInsets({ composer: 120, minimap: { width: 200, height: 150 } }, { x: 0, y: 0, width: 400, height: 3000 }, view);
    expect(tall.right).toBeGreaterThanOrEqual(200);
  });

  it('sem minimapa, o rodapé reserva só o compositor', () => {
    const i = overlayInsets({ composer: 120, minimap: null }, { x: 0, y: 0, width: 400, height: 400 }, view);
    expect(i.bottom).toBeGreaterThanOrEqual(120 + 16);
    expect(i.bottom).toBeLessThan(200);
  });
});

describe('viewLimits (B3)', () => {
  const big = { x: 0, y: 0, width: 4000, height: 3000 };

  it('minZoom é o zoom em que todo o conteúdo cabe', () => {
    const { minZoom } = viewLimits(big, view, insets, 2);
    expect(minZoom).toBeCloseTo(fitViewport(big, view, insets, 2).zoom, 5);
  });

  it('com pouco conteúdo ainda deixa afastar até 50%', () => {
    expect(viewLimits({ x: 0, y: 0, width: 420, height: 200 }, view, insets, 2).minZoom).toBe(0.5);
  });

  it('a área de pan é o conteúdo mais meia tela, e cobre a tela inteira no zoom mínimo', () => {
    const { minZoom, translateExtent } = viewLimits(big, view, insets, 2);
    const [[x0, y0], [x1, y1]] = translateExtent;
    expect(x0).toBeLessThanOrEqual(-view.width / 2);
    expect(x1 - x0).toBeGreaterThanOrEqual(view.width / minZoom - 0.5);
    expect(y1 - y0).toBeGreaterThanOrEqual(view.height / minZoom - 0.5);
    // perto do zoom 1, a margem é cerca de meia tela
    const small = viewLimits({ x: 0, y: 0, width: 420, height: 200 }, view, insets, 2).translateExtent;
    expect(small[0][0]).toBeGreaterThanOrEqual(-view.width);
  });
});

describe('clampViewport', () => {
  const extent: [[number, number], [number, number]] = [[-500, -400], [1500, 1200]];

  it('não deixa o conteúdo fugir da tela', () => {
    const vp = clampViewport({ x: 5000, y: -9000, zoom: 1 }, view, extent);
    expect(vp.x).toBe(500); // a borda esquerda da área de pan encosta na esquerda da tela
    expect(vp.y).toBe(-400); // a borda de baixo da área de pan encosta no rodapé da tela
  });

  it('não mexe num viewport que já está dentro dos limites', () => {
    expect(clampViewport({ x: 100, y: 50, zoom: 1 }, view, extent)).toEqual({ x: 100, y: 50, zoom: 1 });
  });
});

describe('zoomAt (B2, Ctrl+roda)', () => {
  it('aproxima com a roda para cima e mantém fixo o ponto sob o cursor', () => {
    const vp = { x: 100, y: 50, zoom: 1 };
    const p = { x: 400, y: 300 };
    const next = zoomAt(vp, p, -100, 0, 0.2, 2);
    expect(next.zoom).toBeGreaterThan(1);
    // o ponto do canvas sob o cursor continua sob o cursor
    const before = { x: (p.x - vp.x) / vp.zoom, y: (p.y - vp.y) / vp.zoom };
    const after = { x: (p.x - next.x) / next.zoom, y: (p.y - next.y) / next.zoom };
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('respeita minZoom e maxZoom', () => {
    expect(zoomAt({ x: 0, y: 0, zoom: 1.9 }, { x: 0, y: 0 }, -10000, 0, 0.2, 2).zoom).toBe(2);
    expect(zoomAt({ x: 0, y: 0, zoom: 0.3 }, { x: 0, y: 0 }, 10000, 0, 0.25, 2).zoom).toBe(0.25);
  });
});
