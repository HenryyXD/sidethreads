import { useEffect, useState } from 'react';
import { QuoteIcon } from '../components/icons.tsx';
import { focusComposer } from '../composer/focus.ts';
import { useT } from '../i18n/index.ts';
import { appStore } from '../state/store.ts';

type Bubble = { x: number; y: number; cardId: string; text: string };

/** Lê a seleção atual; só vale se estiver inteira dentro do corpo de um card. */
function readSelection(): Bubble | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().trim();
  if (!text) return null;
  const range = sel.getRangeAt(0);
  const el = (n: Node | null) => (n instanceof Element ? n : n?.parentElement ?? null);
  const body = el(range.commonAncestorContainer)?.closest<HTMLElement>('[data-card-body]');
  if (!body) return null;
  const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
  return { x: rect.left, y: rect.top, cardId: body.dataset.cardBody!, text };
}

/** Bolha "Perguntar sobre isso" sobre o trecho selecionado numa resposta. */
export function AskBubble() {
  const t = useT();
  const [bubble, setBubble] = useState<Bubble | null>(null);

  useEffect(() => {
    const update = () => setBubble(readSelection());
    const onUp = () => setTimeout(update, 0);
    const onDown = (e: MouseEvent) => {
      if (!(e.target instanceof Element && e.target.closest('.ask-bubble'))) setBubble(null);
    };
    const hide = () => setBubble(null);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('keyup', onUp);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('wheel', hide, { passive: true });
    return () => {
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('keyup', onUp);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('wheel', hide);
    };
  }, []);

  if (!bubble) return null;
  return (
    <button
      type="button"
      className="ask-bubble"
      style={{ left: bubble.x, top: bubble.y }}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        const s = appStore.getState();
        s.selectCard(bubble.cardId);
        s.setQuote({ cardId: bubble.cardId, text: bubble.text });
        window.getSelection()?.removeAllRanges();
        setBubble(null);
        focusComposer();
      }}
    >
      <QuoteIcon />
      {t('card.quoteHint')}
    </button>
  );
}
