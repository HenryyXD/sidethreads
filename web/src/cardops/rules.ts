import { subtreeIds, type CanvasGraph, type CardRow } from '@sidethreads/shared';

const isLive = (c: CardRow) => c.status === 'queued' || c.status === 'streaming';

/** What editing a question can do for this card (C1). Both false = the menu item is hidden. */
export function editOptions(graph: CanvasGraph, cardId: string): { branch: boolean; replace: boolean } {
  const card = graph.cards.find((c) => c.id === cardId);
  if (!card || isLive(card)) return { branch: false, replace: false };
  const parent = card.parentId ? graph.cards.find((c) => c.id === card.parentId) : undefined;
  return {
    // A sibling needs a parent to hang from (the first question has none) and the parent must be settled.
    branch: !!parent && !isLive(parent),
    replace: subtreeIds(graph.cards, cardId).length === 1,
  };
}

/** Cards that can become the new parent of `cardId` (C3): not itself, not its descendants (no cycles), not the current parent. */
export function moveTargets(graph: CanvasGraph, cardId: string): CardRow[] {
  const card = graph.cards.find((c) => c.id === cardId);
  if (!card || card.parentId === null) return [];
  const below = new Set(subtreeIds(graph.cards, cardId));
  if (below.size > 0 && [...below].some((id) => isLive(graph.cards.find((c) => c.id === id)!))) return [];
  return graph.cards.filter((c) => !below.has(c.id) && c.id !== card.parentId && !isLive(c));
}
