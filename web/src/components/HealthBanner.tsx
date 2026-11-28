import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { useApp } from '../state/store.ts';
import { CloseIcon } from './icons.tsx';

/** Avisos do /health: servidor fora do ar, CLI ausente ou variável de API key removida. */
export function HealthBanner() {
  const t = useT();
  const health = useApp((s) => s.health);
  const [dismissedEnv, setDismissedEnv] = useState(false);

  if (health === null) return null;
  if (health === 'offline') {
    return (
      <div className="banner warn" role="alert">
        <span className="msg">{t('health.offline')}</span>
      </div>
    );
  }
  if (!health.cli) {
    return (
      <div className="banner warn" role="alert">
        <span className="msg">{t('health.cliMissing')}</span>
      </div>
    );
  }
  if (health.removedEnv.length > 0 && !dismissedEnv) {
    return (
      <div className="banner" role="status">
        <span className="msg">{t('health.removedEnv', { vars: health.removedEnv.join(', ') })}</span>
        <button className="icon-btn" aria-label={t('health.dismiss')} onClick={() => setDismissedEnv(true)}>
          <CloseIcon />
        </button>
      </div>
    );
  }
  return null;
}
