import type { CardNode, ColumnInfo, ContextMessage } from './types.ts';

/** Caminho da raiz até `fromId` (inclusive), seguindo `parentId`. */
export function ancestorPath(cards: Map<string, CardNode>, fromId: string): CardNode[] {
  const path: CardNode[] = [];
  const seen = new Set<string>();
  let id: string | null = fromId;
  while (id !== null) {
    if (seen.has(id)) throw new Error(`cycle detected at card ${id}`);
    seen.add(id);
    const card = cards.get(id);
    if (!card) throw new Error('card not found');
    path.push(card);
    id = card.parentId;
  }
  return path.reverse();
}

export function quoteBlock(quote: string): string {
  return quote
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join('\n');
}

function withQuote(question: string, quote: string | null): string {
  return quote ? `${quoteBlock(quote)}\n\n${question}` : question;
}

/**
 * Monta o histórico enviado ao modelo ao perguntar a partir de `fromId`
 * (spec §7): só o caminho de ancestrais, nunca irmãos, ramos ou cards posteriores.
 */
export function buildContext(
  cards: Map<string, CardNode>,
  columns: Map<string, ColumnInfo>,
  fromId: string | null,
  question: string,
  quote: string | null,
): ContextMessage[] {
  const msgs: ContextMessage[] = [];
  if (fromId !== null) {
    for (const card of ancestorPath(cards, fromId)) {
      if (card.status === 'error' || card.status === 'queued') continue;
      const col = columns.get(card.columnId);
      const opensColumn = col !== undefined && col.quoteText !== null && card.parentId === col.anchorCardId;
      msgs.push({ role: 'user', text: withQuote(card.question, opensColumn ? col.quoteText : null) });
      const answer = card.toolSummary ? `${card.answer}\n\n[ferramentas: ${card.toolSummary}]` : card.answer;
      msgs.push({ role: 'assistant', text: answer });
    }
  }
  msgs.push({ role: 'user', text: withQuote(question, quote) });
  return msgs;
}
