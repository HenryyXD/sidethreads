import type { CardStatus } from '@sidethreads/shared';
import type { ProviderErrorKind } from '../provider/types.ts';

export type CardEvent = { cardId: string; canvasId: string } & (
  | { kind: 'status'; status: CardStatus; errorText?: string; errorKind?: ProviderErrorKind }
  | { kind: 'delta'; text: string }
);

type Listener = (e: CardEvent) => void;

export class EventBus {
  private listeners = new Map<string, Set<Listener>>();

  subscribe(canvasId: string, fn: Listener): () => void {
    let set = this.listeners.get(canvasId);
    if (!set) this.listeners.set(canvasId, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
      if (set.size === 0) this.listeners.delete(canvasId);
    };
  }

  emit(e: CardEvent): void {
    for (const fn of [...(this.listeners.get(e.canvasId) ?? [])]) {
      try {
        fn(e);
      } catch {
        // um ouvinte com problema não derruba os outros
      }
    }
  }
}
