export type CopyResult = 'copied' | 'failed';

interface CopyEnv {
  clipboard?: { writeText(text: string): Promise<void> } | undefined;
  /** Plano B quando a API do clipboard não existe ou é negada (ex.: `document.execCommand('copy')`). */
  fallback?: (text: string) => boolean;
}

/** Copia o texto e diz se deu certo. Nunca lança: a falha vira 'failed' para a interface mostrar. */
export async function copyText(text: string, env: CopyEnv): Promise<CopyResult> {
  if (env.clipboard) {
    try {
      await env.clipboard.writeText(text);
      return 'copied';
    } catch {
      // cai no plano B
    }
  }
  try {
    return env.fallback?.(text) ? 'copied' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Plano B do navegador: textarea escondido + execCommand('copy'). */
export function execCommandCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    return document.execCommand('copy');
  } finally {
    ta.remove();
  }
}
