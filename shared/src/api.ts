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
}

export type ErrorKind = 'not-installed' | 'not-logged-in' | 'rate-limited' | 'api-key-env' | 'unknown';

export type CardEvent = { cardId: string; canvasId: string } & (
  | { kind: 'status'; status: CardStatus; errorText?: string; errorKind?: ErrorKind }
  | { kind: 'delta'; text: string }
);

export interface Health {
  cli: { path: string; version: string } | null;
  removedEnv: string[];
  dataDir: string;
}
