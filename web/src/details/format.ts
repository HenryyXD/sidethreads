/** Formatação do painel de detalhes (C4). Funções puras, com o idioma passado de fora. */

export function formatDuration(ms: number, locale: string): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toLocaleString(locale, { maximumFractionDigits: 1 })} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${Math.round(s - m * 60)} s`;
}

export const formatTokens = (n: number, locale: string) => n.toLocaleString(locale);

/** Custo em dólar: centavos de dólar pedem mais casas, senão tudo vira "US$ 0,00". */
export function formatCost(usd: number, locale: string): string {
  const digits = usd >= 1 ? 2 : usd >= 0.01 ? 3 : 4;
  return usd.toLocaleString(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const formatWhen = (ts: number, locale: string) =>
  new Date(ts).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' });

/** Entrada total = tokens novos + lidos do cache + gravados no cache. */
export function totalInput(r: { inputTokens: number | null; cacheReadTokens: number | null; cacheWriteTokens: number | null }): number | null {
  if (r.inputTokens === null) return null;
  return r.inputTokens + (r.cacheReadTokens ?? 0) + (r.cacheWriteTokens ?? 0);
}
