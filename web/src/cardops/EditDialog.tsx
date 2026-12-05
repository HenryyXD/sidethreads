import { useEffect, useRef, useState } from 'react';
import { errorText } from '../api/errors.ts';
import { useT } from '../i18n/index.ts';
import * as actions from '../state/actions.ts';
import { appStore, useApp } from '../state/store.ts';
import { editOptions } from './rules.ts';

/** Editar a pergunta (C1): salva como ramo irmão (o original fica) ou, num card sem filhos, substitui no lugar. */
export function EditDialog() {
  const t = useT();
  const cardId = useApp((s) => s.editCardId);
  const graph = useApp((s) => s.graph);
  const card = graph?.cards.find((c) => c.id === cardId);
  const opts = graph && cardId ? editOptions(graph, cardId) : { branch: false, replace: false };
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => appStore.getState().openEdit(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (cardId && !d.open) d.showModal();
    if (!cardId && d.open) d.close();
  }, [cardId]);
  // Texto de partida: a pergunta atual, a cada vez que abre.
  useEffect(() => {
    if (cardId) {
      setText(appStore.getState().graph?.cards.find((c) => c.id === cardId)?.question ?? '');
      setError(null);
    }
  }, [cardId]);
  useEffect(() => {
    if (cardId && !card) close();
  }, [cardId, card]);

  const submit = async (mode: 'branch' | 'replace') => {
    const q = text.trim();
    if (!cardId || !q || busy) return;
    setBusy(true);
    setError(null);
    try {
      await actions.editQuestion(cardId, q, mode);
      close();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const unchanged = text.trim() === (card?.question ?? '').trim();
  return (
    <dialog ref={ref} className="confirm editq" onClose={close} aria-labelledby="edit-title">
      {cardId && card && (
        <>
          <h2 id="edit-title">{t('edit.title')}</h2>
          <textarea
            aria-label={t('edit.title')}
            value={text}
            rows={4}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') void submit(opts.branch ? 'branch' : 'replace');
            }}
          />
          <p className="hint">{opts.branch ? t('edit.hintBranch') : t('edit.hintReplace')}</p>
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="ctl" onClick={close}>
              {t('confirm.cancel')}
            </button>
            {opts.replace && (
              <button className="ctl" disabled={!text.trim() || unchanged || busy} onClick={() => void submit('replace')}>
                {t('edit.replace')}
              </button>
            )}
            {opts.branch && (
              <button className="btn-primary" disabled={!text.trim() || unchanged || busy} onClick={() => void submit('branch')}>
                {t('edit.branch')}
              </button>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
