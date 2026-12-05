import type { CanvasGraph, CanvasRow, CardEvent, CardRow, ErrorKind, Health, ProjectRow } from '@sidethreads/shared';
import { createStore, useStore } from 'zustand';

export interface AppState {
  projects: ProjectRow[];
  /** Canvas por projeto (carregados sob demanda). */
  canvases: Record<string, CanvasRow[]>;
  activeCanvasId: string | null;
  graph: CanvasGraph | null;
  selectedCardId: string | null;
  /** Trecho citado para a próxima pergunta (sempre abre ramo). */
  quote: { cardId: string; text: string } | null;
  /** null = ainda não consultado; 'offline' = servidor fora do ar. */
  health: Health | 'offline' | null;
  /** Tipo do último erro de cada card (só chega pelo SSE; não é salvo no banco). */
  errorKinds: Record<string, ErrorKind>;
  /** Card com o painel de detalhes aberto (C4). */
  detailsCardId: string | null;
  /** Card cuja pergunta está sendo editada (C1) e card que está sendo movido (C3). */
  editCardId: string | null;
  moveCardId: string | null;
  /** Avisos de falha (D). */
  toasts: { id: number; text: string }[];
  /** false até a primeira lista de projetos chegar (evita piscar "crie um projeto"). */
  projectsLoaded: boolean;

  pushToast(text: string): void;
  dismissToast(id: number): void;
  setProjects(p: ProjectRow[]): void;
  setCanvases(projectId: string, list: CanvasRow[]): void;
  setActiveCanvas(id: string | null): void;
  setGraph(g: CanvasGraph | null): void;
  selectCard(id: string | null): void;
  setQuote(q: { cardId: string; text: string } | null): void;
  setHealth(h: Health | 'offline' | null): void;
  patchCanvas(c: CanvasRow): void;
  patchCard(id: string, patch: Partial<CardRow>): void;
  applyCardEvent(e: CardEvent): void;
  /** Tira cards do grafo (C2), junto com os ramos que ficaram vazios. Limpa seleção e citação deles. */
  removeCards(ids: string[]): void;
  openDetails(id: string | null): void;
  openEdit(id: string | null): void;
  openMove(id: string | null): void;
  /** Troca o grafo por um retrato do servidor e reaplica os eventos posteriores a ele. true = algum evento é de card que o retrato não tem. */
  applySnapshot(g: CanvasGraph, events: CardEvent[]): boolean;
}

let toastSeq = 0;

export function createAppStore() {
  return createStore<AppState>()((set, get) => ({
    projects: [],
    canvases: {},
    activeCanvasId: null,
    graph: null,
    selectedCardId: null,
    quote: null,
    health: null,
    errorKinds: {},
    detailsCardId: null,
    editCardId: null,
    moveCardId: null,
    toasts: [],
    projectsLoaded: false,

    pushToast: (text) => set((s) => ({ toasts: [...s.toasts.slice(-2), { id: ++toastSeq, text }] })),
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
    setProjects: (projects) => set({ projects, projectsLoaded: true }),
    setCanvases: (projectId, list) => set((s) => ({ canvases: { ...s.canvases, [projectId]: list } })),
    setActiveCanvas: (activeCanvasId) =>
      set((s) => (s.activeCanvasId === activeCanvasId ? s : { activeCanvasId, graph: null, selectedCardId: null, quote: null, detailsCardId: null, editCardId: null, moveCardId: null })),
    setGraph: (graph) => set({ graph }),
    selectCard: (selectedCardId) => set({ selectedCardId }),
    setQuote: (quote) => set({ quote }),
    openDetails: (detailsCardId) => set({ detailsCardId }),
    openEdit: (editCardId) => set({ editCardId }),
    openMove: (moveCardId) => set({ moveCardId }),
    setHealth: (health) => set({ health }),

    patchCanvas: (c) =>
      set((s) => ({
        canvases: { ...s.canvases, [c.projectId]: (s.canvases[c.projectId] ?? []).map((x) => (x.id === c.id ? c : x)) },
        graph: s.graph && s.graph.canvas.id === c.id ? { ...s.graph, canvas: c } : s.graph,
      })),

    patchCard: (id, patch) => {
      const g = get().graph;
      if (!g) return;
      const i = g.cards.findIndex((c) => c.id === id);
      if (i < 0) return;
      const cards = g.cards.slice();
      cards[i] = { ...cards[i]!, ...patch };
      set({ graph: { ...g, cards } });
    },

    applyCardEvent: (e) => {
      const g = get().graph;
      if (!g || g.canvas.id !== e.canvasId) return;
      if (e.seq !== undefined && g.eventSeq !== undefined && e.seq <= g.eventSeq) return; // o retrato já contém
      if (e.kind === 'removed') {
        get().removeCards(e.cardIds);
        return;
      }
      if (e.kind === 'changed') return; // quem recebe recarrega o grafo (actions.onCardEvent)
      const i = g.cards.findIndex((c) => c.id === e.cardId);
      if (i < 0) return;
      const prev = g.cards[i]!;
      let next: CardRow;
      if (e.kind === 'delta') {
        next = { ...prev, answer: prev.answer + e.text };
      } else if (e.status === 'queued') {
        next = { ...prev, status: 'queued', answer: '', errorText: null };
      } else {
        next = { ...prev, status: e.status, errorText: e.status === 'error' ? (e.errorText ?? prev.errorText) : null };
      }
      const cards = g.cards.slice();
      cards[i] = next;
      if (e.kind === 'status' && e.status === 'error' && e.errorKind) {
        set({ graph: { ...g, cards }, errorKinds: { ...get().errorKinds, [e.cardId]: e.errorKind } });
      } else {
        set({ graph: { ...g, cards } });
      }
    },

    removeCards: (ids) => {
      const g = get().graph;
      if (!g) return;
      const gone = new Set(ids);
      const cards = g.cards.filter((c) => !gone.has(c.id));
      if (cards.length === g.cards.length) return;
      const used = new Set(cards.map((c) => c.columnId));
      const columns = g.columns.filter((col) => col.anchorCardId === null || used.has(col.id));
      const s = get();
      set({
        graph: { ...g, cards, columns },
        selectedCardId: s.selectedCardId && gone.has(s.selectedCardId) ? null : s.selectedCardId,
        quote: s.quote && gone.has(s.quote.cardId) ? null : s.quote,
      });
    },

    applySnapshot: (g, events) => {
      set({ graph: g });
      let unknown = false;
      for (const e of events) {
        if (e.canvasId !== g.canvas.id) continue;
        if (e.seq !== undefined && g.eventSeq !== undefined && e.seq <= g.eventSeq) continue;
        if (e.kind !== 'removed' && e.kind !== 'changed' && !get().graph!.cards.some((c) => c.id === e.cardId)) {
          unknown = true;
          continue;
        }
        get().applyCardEvent(e);
      }
      return unknown;
    },
  }));
}

export const appStore = createAppStore();

export function useApp<T>(selector: (s: AppState) => T): T {
  return useStore(appStore, selector);
}
