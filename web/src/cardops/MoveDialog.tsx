import { useEffect, useMemo, useRef, useState } from 'react';
import { errorText } from '../api/errors.ts';
import { branchNumbers } from '../canvas/graphToFlow.ts';
import { useT } from '../i18n/index.ts';
import * as actions from '../state/actions.ts';
import { appStore, useApp } from '../state/store.ts';
import { moveTargets } from './rules.ts';

const excerpt = (s: string, n = 80) => {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n - 1).trimEnd()}…` : one;
};

/** "Mover para…" (C3): escolhe o novo pai. A confirmação diz que o contexto futuro muda e as respostas antigas ficam. */
export function MoveDialog() {
  const t = useT();
  const cardId = useApp((s) => s.moveCardId);
  const graph = useApp((s) => s.graph);
  const card = graph?.cards.find((c) => c.id === cardId);
  const ref = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => appStore.getState().openMove(null);

  const options = useMemo(() => (graph && cardId ? moveTargets(graph, cardId) : []), [graph, cardId]);
  const labels = useMemo(() => {
    const numbers = graph ? branchNumbers(graph.columns) : new Map<string, number>();
    return new Map((graph?.columns ?? []).map((c) => [c.id, c.anchorCardId ? t('canvas.branch', { n: numbers.get(c.id) ?? 0 }) : t('canvas.mainColumn')]));
  }, [graph, t]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (cardId && !d.open) d.showModal();
    if (!cardId && d.open) d.close();
  }, [cardId]);
  useEffect(() => {
    if (cardId) {
      setTarget(null);
      setError(null);
    }
  }, [cardId]);
  useEffect(() => {
    if (cardId && !card) close();
  }, [cardId, card]);

  const confirm = async () => {
    if (!cardId || !target || busy) return;
    setBusy(true);
    setError(null);
    try {
      await actions.moveCard(cardId, target);
      close();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} className="confirm move" onClose={close} aria-labelledby="move-title">
      {cardId && card && (
        <>
          <h2 id="move-title">{t('move.title')}</h2>
          <p className="details-q">{excerpt(card.question, 120)}</p>
          {options.length === 0 ? (
            <p className="hint">{t('move.none')}</p>
          ) : (
            <ul className="move-list" role="radiogroup" aria-label={t('move.pick')}>
              {options.map((o) => (
                <li key={o.id}>
                  <label className={target === o.id ? 'on' : undefined}>
                    <input type="radio" name="move-target" checked={target === o.id} onChange={() => setTarget(o.id)} />
                    <span className="mcol">{labels.get(o.columnId)}</span>
                    <span className="mq">{excerpt(o.question)}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">{t('move.note')}</p>
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="ctl" onClick={close}>
              {t('confirm.cancel')}
            </button>
            <button className="btn-primary" disabled={!target || busy} onClick={() => void confirm()}>
              {t('move.confirm')}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
