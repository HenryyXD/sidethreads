export type CardStatus = 'queued' | 'streaming' | 'done' | 'stopped' | 'error';
export type Origin = 'native' | 'imported';

export interface CardNode {
  id: string;
  parentId: string | null;
  columnId: string;
  question: string;
  answer: string;
  toolSummary: string | null;
  status: CardStatus;
}

export interface ColumnInfo {
  id: string;
  anchorCardId: string | null;
  quoteText: string | null;
}

export interface ContextMessage {
  role: 'user' | 'assistant';
  text: string;
}
