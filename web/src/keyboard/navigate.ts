import type { CanvasGraph, CardRow } from '@sidethreads/shared';

export type Move = 'prev' | 'next' | 'toAnchor' | 'toBranch';

/** Próximo card selecionado para uma seta. Sem seleção, qualquer seta vai para o fim da principal. */
export function navigate(graph: CanvasGraph, selectedId: string | null, move: Move): string | null {
  const cur = selectedId ? graph.cards.find((c) => c.id === selectedId) : undefined;
  if (!cur) {
    const main = graph.columns.find((c) => !c.anchorCardId);
    const inMain = graph.cards.filter((c) => c.columnId === main?.id);
    return inMain.reduce<CardRow | null>((b, c) => (!b || c.seq > b.seq ? c : b), null)?.id ?? null;
  }
  const column = graph.columns.find((c) => c.id === cur.columnId);
  const same = graph.cards.filter((c) => c.columnId === cur.columnId).sort((a, b) => a.seq - b.seq);
  const i = same.findIndex((c) => c.id === cur.id);

  switch (move) {
    case 'prev':
      return same[i - 1]?.id ?? column?.anchorCardId ?? null;
    case 'next':
      return same[i + 1]?.id ?? null;
    case 'toAnchor':
      return column?.anchorCardId ?? null;
    case 'toBranch': {
      const branch = graph.columns.filter((c) => c.anchorCardId === cur.id).sort((a, b) => a.createdAt - b.createdAt)[0];
      if (!branch) return null;
      return graph.cards.filter((c) => c.columnId === branch.id).sort((a, b) => a.seq - b.seq)[0]?.id ?? null;
    }
  }
}
