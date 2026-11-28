import type { CanvasGraph } from '@sidethreads/shared';
import {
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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.ts';
import { FitIcon, MinusIcon, PlusIcon } from '../components/icons.tsx';
import { useT } from '../i18n/index.ts';
import { appStore, useApp } from '../state/store.ts';
import { BranchEdge } from './BranchEdge.tsx';
import { setRevealer } from './camera.ts';
import { CardNode } from './CardNode.tsx';
import { graphToFlow, type CardFlowNode } from './graphToFlow.ts';
import { NewResponsePill } from './NewResponsePill.tsx';
import { placeUnplaced, settlePlacements } from './placement.ts';

const nodeTypes: NodeTypes = { card: CardNode };
const edgeTypes: EdgeTypes = { branch: BranchEdge };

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

function ZoomControls() {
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
      <button type="button" title={t('canvas.fit')} aria-label={t('canvas.fit')} onClick={() => void flow.fitView({ duration: 250, maxZoom: 1, padding: 0.15 })}>
        <FitIcon />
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

  // Coloca cards novos (x nulo) usando as alturas medidas. Cada card é colocado uma vez (ver settlePlacements).
  const placed = useRef(new Map<string, { x: number; y: number }>());
  const flow = useReactFlow();
  const nodesReady = useNodesInitialized();
  useEffect(() => {
    if (nodes.length > 0 && !nodesReady) return;
    const todo = placeUnplaced(graph, (id) => flow.getInternalNode(id)?.measured.height);
    if (todo.length === 0) return;
    const { apply, persist } = settlePlacements(todo, placed.current);
    const { patchCard } = appStore.getState();
    for (const p of apply) patchCard(p.id, { x: p.x, y: p.y, pinned: false });
    for (const p of persist) void api.setCardPosition(p.id, p.x, p.y, false).catch(() => undefined);
  }, [graph, nodes, nodesReady, flow]);

  // Atalhos de navegação: só move a câmera se o card escolhido estiver fora da tela.
  useEffect(() => {
    setRevealer((id) => {
      const n = flow.getInternalNode(id);
      if (!n) return;
      const { x, y, zoom } = flow.getViewport();
      const el = document.querySelector('.viewport');
      if (!el) return;
      const vw = el.clientWidth;
      const vh = el.clientHeight - 130; // o campo de pergunta cobre a parte de baixo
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
    <div className="viewport">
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
        fitView={!initialViewport}
        fitViewOptions={{ maxZoom: 1, padding: 0.15 }}
        minZoom={0.2}
        maxZoom={2}
        nodesConnectable={false}
        edgesFocusable={false}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        proOptions={{ hideAttribution: true }}
      >
        <MiniMap pannable zoomable position="bottom-right" style={{ marginBottom: 116 }} />
      </ReactFlow>
      <ZoomControls />
      <NewResponsePill />
    </div>
  );
}
