import type { CanvasGraph, CardRow } from '@sidethreads/shared';
import { branchNumbers } from '../canvas/graphToFlow.ts';
import { t } from '../i18n/index.ts';

export interface Target {
  columnLabel: string;
  cardLabel: string | null;
  /** Card a partir do qual a pergunta será feita (null = canvas vazio). */
  cardId: string | null;
  willBranch: boolean;
  /** O card alvo ainda está na fila ou respondendo. */
  busy: boolean;
}

const MAX_LABEL = 60;
const shorten = (s: string) => {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > MAX_LABEL ? `${one.slice(0, MAX_LABEL).trimEnd()}…` : one;
};
const isLive = (c: CardRow) => c.status === 'queued' || c.status === 'streaming';

function lastOf(cards: CardRow[], columnId: string): CardRow | undefined {
  let best: CardRow | undefined;
  for (const c of cards) if (c.columnId === columnId && (!best || c.seq > best.seq)) best = c;
  return best;
}

/** Diz onde a próxima pergunta vai entrar: "Respondendo em: ‹coluna› ↳ ‹card›". */
export function describeTarget(graph: CanvasGraph, selectedCardId: string | null): Target {
  const main = graph.columns.find((c) => !c.anchorCardId);
  const selected = selectedCardId ? graph.cards.find((c) => c.id === selectedCardId) : undefined;
  const card = selected ?? (main ? lastOf(graph.cards, main.id) : undefined);

  if (!card) {
    return { columnLabel: t('canvas.mainColumn'), cardLabel: null, cardId: null, willBranch: false, busy: false };
  }
  const column = graph.columns.find((c) => c.id === card.columnId);
  const columnLabel = column?.anchorCardId
    ? t('canvas.branch', { n: branchNumbers(graph.columns).get(column.id) ?? 0 })
    : t('canvas.mainColumn');
  const willBranch = lastOf(graph.cards, card.columnId)?.id !== card.id;
  return { columnLabel, cardLabel: shorten(card.question), cardId: card.id, willBranch, busy: isLive(card) };
}
