/**
 * Resultado do campo de nome. Renomear: só devolve um nome novo e diferente.
 * Criar: devolve o nome digitado, ou o padrão se ficou vazio (Esc cancela nos dois casos: null).
 */
export function resolveName(input: string | null, original: string, mode: 'rename' | 'create'): string | null {
  if (input === null) return null;
  const trimmed = input.trim();
  if (mode === 'create') return trimmed || original;
  return trimmed && trimmed !== original ? trimmed : null;
}
