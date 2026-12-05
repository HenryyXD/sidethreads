import { useEffect } from 'react';
import { useT } from '../i18n/index.ts';
import { appStore, useApp } from '../state/store.ts';

const TOAST_MS = 6000;

/** Avisos curtos de falhas que antes passavam em silêncio (Tentar de novo, Parar). */
export function Toasts() {
  const t = useT();
  const toasts = useApp((s) => s.toasts);
  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((x) => setTimeout(() => appStore.getState().dismissToast(x.id), TOAST_MS));
    return () => timers.forEach(clearTimeout);
  }, [toasts]);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((x) => (
        <div key={x.id} className="toast" data-testid="toast">
          <span>{x.text}</span>
          <button type="button" className="icon-btn" aria-label={t('toast.dismiss')} title={t('toast.dismiss')} onClick={() => appStore.getState().dismissToast(x.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
