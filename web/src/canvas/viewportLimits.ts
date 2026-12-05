/**
 * Contas da câmera do canvas, sem React: enquadrar o conteúdo (Ver tudo), limites de zoom e de pan,
 * e o zoom com Ctrl+roda centrado no cursor. Tudo em pixels da tela e em unidades do canvas.
 */

export interface Rect { x: number; y: number; width: number; height: number }
export interface Size { width: number; height: number }
export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Vp { x: number; y: number; zoom: number }
export type Extent = [[number, number], [number, number]];

/** Distância dos controles flutuantes até a borda (CSS: .zoom, .composer, minimapa). */
const GAP = 16;
const BASE: Insets = { top: 40, right: 24, bottom: GAP, left: 14 + 30 + GAP };

const fitZoom = (b: Rect, view: Size, i: Insets) =>
  Math.min((view.width - i.left - i.right) / Math.max(b.width, 1), (view.height - i.top - i.bottom) / Math.max(b.height, 1));

/** Viewport que mostra `b` inteiro na área livre (a tela menos `i`), centralizado, sem passar de `maxZoom`. */
export function fitViewport(b: Rect, view: Size, i: Insets, maxZoom: number): Vp {
  const zoom = Math.max(Math.min(fitZoom(b, view, i), maxZoom), 0.01);
  const cx = (i.left + view.width - i.right) / 2;
  const cy = (i.top + view.height - i.bottom) / 2;
  return { x: cx - (b.x + b.width / 2) * zoom, y: cy - (b.y + b.height / 2) * zoom, zoom };
}

/**
 * Margens que o conteúdo deve respeitar: o compositor embaixo, os botões de zoom à esquerda e,
 * se visível, o minimapa (canto de baixo à direita). O minimapa entra pelo lado que custa menos zoom.
 */
export function overlayInsets(o: { composer: number; minimap: Size | null }, b: Rect, view: Size): Insets {
  const base = { ...BASE, bottom: o.composer + GAP + GAP };
  if (!o.minimap) return base;
  const below = { ...base, bottom: base.bottom + o.minimap.height + 12 };
  const beside = { ...base, right: o.minimap.width + 14 + GAP };
  return fitZoom(b, view, below) >= fitZoom(b, view, beside) ? below : beside;
}

/**
 * Limites da câmera (B3). O zoom mínimo é o que faz todo o conteúdo caber (no máximo 50%, para
 * ainda dar para afastar um canvas pequeno). A área de pan é o conteúdo mais meia tela, e sempre
 * cobre a tela inteira no zoom mínimo, senão o React Flow não acha posição válida.
 */
export function viewLimits(b: Rect, view: Size, i: Insets, maxZoom: number): { minZoom: number; translateExtent: Extent } {
  const minZoom = Math.min(Math.max(Math.min(fitZoom(b, view, i), 0.5), 0.02), maxZoom);
  const atMin = fitViewport(b, view, i, minZoom);
  const sx0 = -atMin.x / minZoom;
  const sy0 = -atMin.y / minZoom;
  const sx1 = sx0 + view.width / minZoom;
  const sy1 = sy0 + view.height / minZoom;
  const mx = view.width / 2;
  const my = view.height / 2;
  return {
    minZoom,
    translateExtent: [
      [Math.min(b.x - mx, sx0), Math.min(b.y - my, sy0)],
      [Math.max(b.x + b.width + mx, sx1), Math.max(b.y + b.height + my, sy1)],
    ],
  };
}

/** Mesmo ajuste que o d3-zoom faz (constrain): puxa o viewport de volta para dentro da área de pan. */
export function clampViewport(vp: Vp, view: Size, e: Extent): Vp {
  const k = vp.zoom;
  const dx0 = -vp.x / k - e[0][0];
  const dx1 = (view.width - vp.x) / k - e[1][0];
  const dy0 = -vp.y / k - e[0][1];
  const dy1 = (view.height - vp.y) / k - e[1][1];
  const tx = dx1 > dx0 ? (dx0 + dx1) / 2 : Math.min(0, dx0) || Math.max(0, dx1);
  const ty = dy1 > dy0 ? (dy0 + dy1) / 2 : Math.min(0, dy0) || Math.max(0, dy1);
  return { x: vp.x + k * tx, y: vp.y + k * ty, zoom: k };
}

/**
 * Ctrl+roda (B2): mesma curva do React Flow, com o ponto sob o cursor parado. `pinch` é 10 no Mac
 * (lá a pinça do trackpad chega como Ctrl+roda com passos pequenos), 1 nos outros sistemas.
 */
export function zoomAt(vp: Vp, p: { x: number; y: number }, deltaY: number, deltaMode: number, minZoom: number, maxZoom: number, pinch = 1): Vp {
  const step = -deltaY * (deltaMode === 1 ? 0.05 : deltaMode ? 1 : 0.002) * pinch;
  const zoom = Math.min(Math.max(vp.zoom * 2 ** step, minZoom), maxZoom);
  const fx = (p.x - vp.x) / vp.zoom;
  const fy = (p.y - vp.y) / vp.zoom;
  return { x: p.x - fx * zoom, y: p.y - fy * zoom, zoom };
}
