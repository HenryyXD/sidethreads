import type { ModelProvider, ProviderEvent, StreamRequest } from '../../src/provider/types.ts';

/** Uma chamada ao provider falso, controlada pelo teste. */
export class FakeCall {
  private queue: (ProviderEvent | null)[] = [];
  private wake: (() => void) | null = null;
  aborted = false;
  constructor(readonly req: StreamRequest) {
    req.signal.addEventListener('abort', () => {
      this.aborted = true;
      this.wake?.();
    });
  }
  emit(...events: ProviderEvent[]) {
    this.queue.push(...events);
    this.wake?.();
  }
  /** Fecha o stream (com `done` por padrão). */
  finish(withDone = true) {
    if (withDone) this.queue.push({ type: 'done' });
    this.queue.push(null);
    this.wake?.();
  }
  async *iterate(): AsyncIterable<ProviderEvent> {
    for (;;) {
      if (this.aborted) return; // como o CLI real: o processo morre e o stream acaba
      const ev = this.queue.shift();
      if (ev === null) return;
      if (ev) {
        yield ev;
        continue;
      }
      await new Promise<void>((r) => (this.wake = r));
      this.wake = null;
    }
  }
}

export class FakeProvider implements ModelProvider {
  readonly id = 'fake';
  calls: FakeCall[] = [];
  /** Quando definido, cada chamada nova já recebe estes eventos e termina sozinha. */
  auto: ProviderEvent[] | null = null;
  stream(req: StreamRequest): AsyncIterable<ProviderEvent> {
    const call = new FakeCall(req);
    this.calls.push(call);
    if (this.auto) {
      call.emit(...this.auto);
      call.finish(false);
    }
    return call.iterate();
  }
}
