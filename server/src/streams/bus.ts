import type { CardEvent } from '@sidethreads/shared';

export type { CardEvent };

type Listener = (e: CardEvent) => void;

export class EventBus {
  private listeners = new Map<string, Set<Listener>>();
  private seq = 0;

  /** seq do último evento emitido (o graph servido agora já reflete todos até ele). */
  get lastSeq(): number {
    return this.seq;
  }

  subscribe(canvasId: string, fn: Listener): () => void {
    let set = this.listeners.get(canvasId);
    if (!set) this.listeners.set(canvasId, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
      if (set.size === 0) this.listeners.delete(canvasId);
    };
  }

  emit(event: CardEvent): void {
    const e: CardEvent = { ...event, seq: ++this.seq };
    for (const fn of [...(this.listeners.get(e.canvasId) ?? [])]) {
      try {
        fn(e);
      } catch {
        // um ouvinte com problema não derruba os outros
      }
    }
  }
}
