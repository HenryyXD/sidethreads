import type { CardStatus, Origin } from './types.ts';

/** Formatos trocados entre servidor e web (JSON da API e eventos SSE). */
export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface ProjectRow {
  id: string;
  name: string;
  sort: number;
  syncMode: 'off' | 'manual' | 'auto';
  createdAt: number;
  updatedAt: number;
}

export interface CanvasRow {
  id: string;
  projectId: string;
  name: string;
  model: string;
  viewport: Viewport | null;
  createdAt: number;
  updatedAt: number;
}

export interface ColumnRow {
  id: string;
  canvasId: string;
  anchorCardId: string | null;
  quoteText: string | null;
  origin: Origin;
  collapsed: boolean;
  title: string | null;
  createdAt: number;
}

export interface CardRow {
  id: string;
  canvasId: string;
  columnId: string;
  parentId: string | null;
  seq: number;
  question: string;
  answer: string;
  status: CardStatus;
  errorText: string | null;
  model: string;
  toolSummary: string | null;
  origin: Origin;
  x: number | null;
  y: number | null;
  pinned: boolean;
  createdAt: number;
}

export interface CanvasGraph {
  canvas: CanvasRow;
  columns: ColumnRow[];
  cards: CardRow[];
  /** Último seq de evento já refletido neste retrato (eventos com seq maior ainda não estão nele). */
  eventSeq?: number;
}

export type ErrorKind = 'not-installed' | 'not-logged-in' | 'rate-limited' | 'api-key-env' | 'unknown';

/** seq: número crescente dado pelo servidor; serve para casar eventos com o retrato do graph. */
export type CardEvent = { seq?: number; cardId: string; canvasId: string } & (
  | { kind: 'status'; status: CardStatus; errorText?: string; errorKind?: ErrorKind }
  | { kind: 'delta'; text: string }
  /** O card `cardId` foi excluído com os descendentes (`cardIds`, inclusive ele). */
  | { kind: 'removed'; cardIds: string[] }
  /** O card mudou de lugar na árvore ou de pergunta (C1/C3): quem não tiver a versão nova recarrega o grafo. */
  | { kind: 'changed' }
);

/** Uma execução de um card (C4). Tokens e custo vêm do CLI; null quando ele não informou (parado, erro). */
export interface CardRun {
  startedAt: number;
  durationMs: number;
  status: 'done' | 'stopped' | 'error';
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  cacheReadTokens: number | null;
  cacheWriteTokens: number | null;
  /** Quanto custaria na API (o CLI calcula pelo preço de tabela). No plano não é cobrado. */
  costUsd: number | null;
  contextCardIds: string[];
}

export interface CardDetails {
  cardId: string;
  createdAt: number;
  /** Mais recente primeiro. */
  runs: CardRun[];
  /** Cards do contexto da última execução, na ordem enviada. `question` null = card já apagado. */
  context: { id: string; question: string | null }[];
}

export interface Health {
  cli: { path: string; version: string } | null;
  removedEnv: string[];
  dataDir: string;
}
