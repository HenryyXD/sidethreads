/** O card `rootId` e todos os que descendem dele (por `parentId`), inclusive ramos. Ordem: largura. */
export function subtreeIds(cards: ReadonlyArray<{ id: string; parentId: string | null }>, rootId: string): string[] {
  const children = new Map<string, string[]>();
  for (const c of cards) {
    if (c.parentId === null) continue;
    const list = children.get(c.parentId);
    if (list) list.push(c.id);
    else children.set(c.parentId, [c.id]);
  }
  if (!cards.some((c) => c.id === rootId)) return [];
  const out = [rootId];
  const seen = new Set(out);
  for (let i = 0; i < out.length; i++) {
    for (const k of children.get(out[i]!) ?? []) {
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(k);
    }
  }
  return out;
}
