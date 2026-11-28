import type { CardEvent } from '@sidethreads/shared';

export interface SubscribeOptions {
  /** Chamado a cada (re)conexão; útil para recarregar o grafo e não perder eventos. */
  onOpen?: () => void;
  onDown?: () => void;
}

/**
 * Assina os eventos de um canvas via SSE. Reconecta com espera crescente
 * (1 s → 10 s). Devolve a função que encerra a assinatura.
 */
export function subscribeCanvas(canvasId: string, onEvent: (e: CardEvent) => void, opts: SubscribeOptions = {}): () => void {
  let es: EventSource | null = null;
  let closed = false;
  let delay = 1000;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closed) return;
    es = new EventSource(`/api/canvases/${encodeURIComponent(canvasId)}/events`);
    es.onopen = () => {
      delay = 1000;
      opts.onOpen?.();
    };
    es.addEventListener('card', (msg) => {
      try {
        onEvent(JSON.parse((msg as MessageEvent<string>).data) as CardEvent);
      } catch {
        // evento malformado: ignora
      }
    });
    es.onerror = () => {
      es?.close();
      es = null;
      opts.onDown?.();
      if (closed) return;
      timer = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 10_000);
    };
  };

  connect();
  return () => {
    closed = true;
    if (timer) clearTimeout(timer);
    es?.close();
  };
}
