import { useReactFlow, useReactFlowStoreApi, useViewport } from '@xyflow/react';
import { useT } from '../i18n/index.ts';
import { useApp } from '../state/store.ts';

/**
 * Aparece quando um card está respondendo fora da área visível.
 * A câmera só se move quando a pessoa clica.
 */
export function NewResponsePill() {
  const t = useT();
  const viewport = useViewport();
  const store = useReactFlowStoreApi();
  const flow = useReactFlow();
  const liveIds = useApp((s) => (s.graph?.cards ?? []).filter((c) => c.status === 'streaming').map((c) => c.id).join(','));

  if (!liveIds) return null;
  const { width, height } = store.viewportStore.getState();
  if (!width || !height) return null;

  let target: { x: number; y: number; w: number; h: number } | null = null;
  for (const id of liveIds.split(',')) {
    const n = flow.getInternalNode(id);
    if (!n) continue;
    const { x, y } = n.internals.positionAbsolute;
    const w = n.measured.width ?? 420;
    const h = n.measured.height ?? 200;
    const sx = x * viewport.zoom + viewport.x;
    const sy = y * viewport.zoom + viewport.y;
    const visible = sx < width && sx + w * viewport.zoom > 0 && sy < height && sy + h * viewport.zoom > 0;
    if (!visible) {
      target = { x, y, w, h };
      break;
    }
  }
  if (!target) return null;

  const go = () => {
    const { x, y, w, h } = target!;
    // Mostra o fim do card (onde o texto está chegando), sem mudar o zoom.
    const half = height / 2 / viewport.zoom;
    const cy = h > half * 2 ? y + h - half * 0.8 : y + h / 2;
    void flow.setCenter(x + w / 2, cy, { zoom: viewport.zoom, duration: 300 });
  };

  return (
    <button type="button" className="pill" onClick={go}>
      <i />
      {t('canvas.newResponse')}
    </button>
  );
}
