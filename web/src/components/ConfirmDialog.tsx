import { useEffect, useRef } from 'react';
import { useT } from '../i18n/index.ts';

export interface ConfirmRequest {
  title: string;
  body: string;
  onConfirm: () => void;
}

/** Confirmação com <dialog> nativo: foco preso, Esc fecha, botão padrão é Cancelar. */
export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (request && !d.open) d.showModal();
    if (!request && d.open) d.close();
  }, [request]);

  return (
    <dialog ref={ref} className="confirm" onClose={onClose} aria-labelledby="confirm-title">
      {request && (
        <>
          <h2 id="confirm-title">{request.title}</h2>
          <p>{request.body}</p>
          <div className="actions">
            <button className="ctl" autoFocus onClick={onClose}>
              {t('confirm.cancel')}
            </button>
            <button
              className="btn-danger"
              onClick={() => {
                request.onConfirm();
                onClose();
              }}
            >
              {t('confirm.delete')}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
