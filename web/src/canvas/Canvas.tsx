import { layoutTree, type CanvasGraph } from '@sidethreads/shared';
import {
  getNodesBounds,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  useViewport,
  type EdgeTypes,
  type NodeChangeset,
  type NodeTypes,
  type Viewport,
} from '@xyflow/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.ts';
import { FitIcon, MinusIcon, OrganizeIcon, PlusIcon } from '../components/icons.tsx';
import { useT } from '../i18n/index.ts';
import { appStore, useApp } from '../state/store.ts';
import { BranchEdge } from './BranchEdge.tsx';
import { setRevealer } from './camera.ts';
import { CardNode } from './CardNode.tsx';
import { graphToFlow, type CardFlowNode } from './graphToFlow.ts';
import { NewResponsePill } from './NewResponsePill.tsx';
import { clampViewport, fitViewport, overlayInsets, viewLimits, zoomAt, type Insets, type Rect, type Size } from './viewportLimits.ts';

const nodeTypes: NodeTypes = { card: CardNode };
const edgeTypes: EdgeTypes = { branch: BranchEdge };

const MAX_ZOOM = 2;
/** Tamanho padrão do minimapa do React Flow. Abaixo de MINIMAP_MIN_WIDTH ele some. */
const MINIMAP = { width: 200, height: 150 };
const MINIMAP_MIN_WIDTH = 640;
const FALLBACK_COMPOSER = 112;
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function Canvas() {
  const t = useT();
  const graph = useApp((s) => s.graph);
  if (!graph) return <div className="viewport" />;
  if (graph.cards.length === 0) return <div className="viewport empty-state">{t('canvas.empty')}</div>;
  return (
    <ReactFlowProvider key={graph.canvas.id}>
      <Flow graph={graph} />
    </ReactFlowProvider>
  );
}

function ZoomControls({ onFit, onOrganize }: { onFit: () => void; onOrganize: () => void }) {
  const t = useT();
  const flow = useReactFlow();
  const { zoom } = useViewport();
  return (
    <div className="zoom">
      <button type="button" title={t('canvas.zoomIn')} aria-label={t('canvas.zoomIn')} onClick={() => void flow.zoomIn({ duration: 150 })}>
        <PlusIcon size={12} />
      </button>
      <button type="button" title={t('canvas.zoomOut')} aria-label={t('canvas.zoomOut')} onClick={() => void flow.zoomOut({ duration: 150 })}>
        <MinusIcon />
      </button>
      <button type="button" title={t('canvas.fit')} aria-label={t('canvas.fit')} onClick={onFit}>
        <FitIcon />
      </button>
      <button type="button" title={t('canvas.organize')} aria-label={t('canvas.organize')} data-testid="organize" onClick={onOrganize}>
        <OrganizeIcon />
      </button>
      <div className="pct">{Math.round(zoom * 100)}%</div>
    </div>
  );
}

function Flow({ graph }: { graph: CanvasGraph }) {
  const selectedId = useApp((s) => s.selectedCardId);
  const flowData = useMemo(() => graphToFlow(graph, selectedId), [graph, selectedId]);
  const [nodes, setNodes] = useState<CardFlowNode[]>(flowData.nodes);
  // Lidos só na montagem: a câmera nunca reage a dados.
  const [initialViewport] = useState(graph.canvas.viewport);

  // Sincroniza nodes com o grafo, mantendo medidas e a posição durante um arraste.
  useEffect(() => {
    setNodes((prev) => {
      const byId = new Map(prev.map((n) => [n.id, n]));
      return flowData.nodes.map((n) => {
        const p = byId.get(n.id);
        if (!p) return n;
        return { ...p, data: n.data, selected: n.selected, position: p.dragging ? p.position : n.position };
      });
    });
  }, [flowData.nodes]);

  const onNodesChange = useCallback((changes: NodeChangeset<CardFlowNode>) => {
    // Seleção e remoção são do app, não do React Flow.
    for (const c of changes.getByType('select')) changes.remove(c);
    for (const c of changes.getByType('remove')) changes.remove(c);
    setNodes((ns) => changes.applyTo(ns));
  }, []);

  // Automatic layout (B1): the tree is recomputed with the measured heights whenever something grows
  // (streaming, syntax highlighting, retry). Dragged (pinned) cards stay put. Only what moved is saved, batched.
  const flow = useReactFlow();
  const nodesReady = useNodesInitialized();
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const heightKey = nodes.map((n) => `${n.id}:${Math.round(n.measured?.height ?? 0)}`).join('|');
  const pendingSave = useRef(new Map<string, { x: number; y: number }>());
  const saveTimerPos = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushPositions = useCallback(() => {
    saveTimerPos.current = null;
    const batch = [...pendingSave.current];
    pendingSave.current.clear();
    // Cards deleted while the save was waiting would answer 404 (and show up as a console error).
    const alive = new Set(appStore.getState().graph?.cards.map((c) => c.id));
    for (const [id, p] of batch) if (alive.has(id)) void api.setCardPosition(id, p.x, p.y, false).catch(() => undefined);
  }, []);
  const applyLayout = useCallback(
    (ignorePinned: boolean) => {
      const h = new Map(nodesRef.current.map((n) => [n.id, n.measured?.height]));
      const pos = layoutTree(graph.columns, graph.cards, (id) => h.get(id), { ignorePinned });
      const { patchCard } = appStore.getState();
      for (const c of graph.cards) {
        const p = pos.get(c.id);
        if (!p) continue;
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        const moved = c.x === null || c.y === null || Math.abs(c.x - x) >= 1 || Math.abs(c.y - y) >= 1;
        const unpin = ignorePinned && c.pinned;
        if (!moved && !unpin) continue;
        patchCard(c.id, { x, y, ...(ignorePinned ? { pinned: false } : {}) });
        pendingSave.current.set(c.id, { x, y });
      }
      if (pendingSave.current.size > 0 && !saveTimerPos.current) saveTimerPos.current = setTimeout(flushPositions, ignorePinned ? 0 : 400);
    },
    [graph, flushPositions],
  );
  useEffect(() => {
    if (nodesRef.current.length > 0 && !nodesReady) return;
    applyLayout(false);
  }, [applyLayout, heightKey, nodesReady]);
  useEffect(
    () => () => {
      if (saveTimerPos.current) clearTimeout(saveTimerPos.current);
      flushPositions();
    },
    [flushPositions],
  );

  // Tamanho da área do canvas e altura do compositor (que cobre o rodapé). O compositor é irmão do viewport.
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<Size>({ width: 0, height: 0 });
  const [composerH, setComposerH] = useState(FALLBACK_COMPOSER);
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const main = el.parentElement;
    const measure = () => {
      setView({ width: el.clientWidth, height: el.clientHeight });
      const c = main?.querySelector<HTMLElement>('.composer');
      const h = c ? c.offsetHeight : FALLBACK_COMPOSER;
      setComposerH(h);
      // Botões de zoom e minimapa ficam sempre acima do compositor, mesmo quando ele cresce.
      el.style.setProperty('--composer-h', `${h}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const c = main?.querySelector('.composer');
    if (c) ro.observe(c);
    return () => ro.disconnect();
  }, []);

  const showMinimap = view.width >= MINIMAP_MIN_WIDTH;
  const bounds = useMemo<Rect | null>(() => {
    if (!nodesReady || nodes.length === 0) return null;
    const b = getNodesBounds(nodes);
    return b.width > 0 ? b : null;
  }, [nodes, nodesReady]);
  const insets = useMemo<Insets | null>(
    () => (bounds && view.width > 0 ? overlayInsets({ composer: composerH, minimap: showMinimap ? MINIMAP : null }, bounds, view) : null),
    [bounds, view, composerH, showMinimap],
  );
  const limits = useMemo(() => (bounds && insets ? viewLimits(bounds, view, insets, MAX_ZOOM) : null), [bounds, insets, view]);

  // "Ver tudo" (F3): enquadra na área livre, fora do compositor, dos botões de zoom e do minimapa.
  const fit = useCallback(
    (duration = 250) => {
      if (!bounds || !insets) return;
      void flow.setViewport(fitViewport(bounds, view, insets, 1), { duration });
    },
    [bounds, insets, view, flow],
  );

  const organize = useCallback(() => {
    applyLayout(true);
    setTimeout(() => fit(), 60);
  }, [applyLayout, fit]);

  // Primeira vez com tudo medido: sem câmera salva, enquadra; com câmera salva, só a traz de volta para
  // dentro dos limites (ex.: salva numa janela larga e aberta numa estreita, F4).
  const framed = useRef(false);
  useEffect(() => {
    if (framed.current || !limits || !bounds || !insets) return;
    framed.current = true;
    if (!initialViewport) return fit(0);
    const cur = flow.getViewport();
    const zoom = Math.max(cur.zoom, limits.minZoom);
    const next = clampViewport({ ...cur, zoom }, view, limits.translateExtent);
    if (next.x !== cur.x || next.y !== cur.y || next.zoom !== cur.zoom) void flow.setViewport(next);
  }, [limits, bounds, insets, initialViewport, fit, flow, view]);

  // Ctrl+roda (B2): o React Flow ignora a roda dentro do texto que rola no card (.nowheel); com Ctrl
  // o zoom vale em qualquer lugar do canvas. Sem Ctrl, a roda continua rolando o card.
  const limitsRef = useRef(limits);
  limitsRef.current = limits;
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (!(e.target instanceof Element) || !e.target.closest('.nowheel')) return;
      e.preventDefault();
      e.stopPropagation();
      const r = el.getBoundingClientRect();
      const l = limitsRef.current;
      const next = zoomAt(flow.getViewport(), { x: e.clientX - r.left, y: e.clientY - r.top }, e.deltaY, e.deltaMode, l?.minZoom ?? 0.2, MAX_ZOOM, IS_MAC ? 10 : 1);
      void flow.setViewport(l ? clampViewport(next, { width: r.width, height: r.height }, l.translateExtent) : next);
    };
    el.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => el.removeEventListener('wheel', onWheel, { capture: true });
  }, [flow]);

  // Atalhos de navegação: só move a câmera se o card escolhido estiver fora da tela.
  const composerRef = useRef(composerH);
  composerRef.current = composerH;
  useEffect(() => {
    setRevealer((id) => {
      const n = flow.getInternalNode(id);
      if (!n) return;
      const { x, y, zoom } = flow.getViewport();
      const el = document.querySelector('.viewport');
      if (!el) return;
      const vw = el.clientWidth;
      const vh = el.clientHeight - composerRef.current - 32; // o campo de pergunta cobre a parte de baixo
      const w = n.measured.width ?? 420;
      const h = n.measured.height ?? 200;
      const p = n.internals.positionAbsolute;
      const sx = p.x * zoom + x;
      const sy = p.y * zoom + y;
      const inside = sx >= 0 && sy >= 0 && sx + w * zoom <= vw && sy + Math.min(h * zoom, vh) <= vh;
      if (inside) return;
      const cy = h * zoom > vh ? p.y + vh / 2 / zoom - 20 / zoom : p.y + h / 2;
      void flow.setCenter(p.x + w / 2, cy, { zoom, duration: 250 });
    });
    return () => setRevealer(null);
  }, [flow]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvasId = graph.canvas.id;
  const onMoveEnd = useCallback(
    (_: unknown, v: Viewport) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void api.saveViewport(canvasId, { x: v.x, y: v.y, zoom: v.zoom }).catch(() => undefined), 500);
    },
    [canvasId],
  );
  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  const onNodeDragStop = useCallback((_: unknown, node: CardFlowNode) => {
    const { x, y } = node.position;
    appStore.getState().patchCard(node.id, { x, y, pinned: true });
    void api.setCardPosition(node.id, x, y, true).catch(() => undefined);
  }, []);

  return (
    <div className="viewport" ref={viewportRef}>
      <ReactFlow<CardFlowNode>
        nodes={nodes}
        edges={flowData.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={onNodeDragStop}
        onNodeClick={(_, n) => appStore.getState().selectCard(n.id)}
        onPaneClick={() => appStore.getState().selectCard(null)}
        onMoveEnd={onMoveEnd}
        defaultViewport={initialViewport ?? undefined}
        minZoom={limits?.minZoom ?? 0.2}
        maxZoom={MAX_ZOOM}
        translateExtent={limits?.translateExtent}
        nodesConnectable={false}
        edgesFocusable={false}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        proOptions={{ hideAttribution: true }}
      >
        {showMinimap && <MiniMap pannable zoomable position="bottom-right" />}
      </ReactFlow>
      <ZoomControls onFit={() => fit()} onOrganize={organize} />
      <NewResponsePill />
    </div>
  );
}
