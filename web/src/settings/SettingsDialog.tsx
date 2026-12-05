import { useEffect, useRef } from 'react';
import { CopyButton } from '../components/CopyButton.tsx';
import { PRESETS } from '../components/ModelSelect.tsx';
import { getLocale, setLocale, useT, type Locale } from '../i18n/index.ts';
import { useApp } from '../state/store.ts';
import { setTheme, useDefaultModel, useTheme, writeDefaultModel, type Theme } from './prefs.ts';

/** Painel de Configurações (engrenagem): idioma, tema, modelo de canvas novo e a pasta de dados. */
export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const theme = useTheme();
  const model = useDefaultModel();
  const health = useApp((s) => s.health);
  const dataDir = health && health !== 'offline' ? health.dataDir : null;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const models = PRESETS.some((p) => p.id === model) ? PRESETS : [...PRESETS, { id: model, label: model }];

  return (
    <dialog ref={ref} className="confirm settings" onClose={onClose} aria-labelledby="settings-title">
      {open && (
        <>
          <h2 id="settings-title">{t('settings.title')}</h2>
          <div className="field">
            <label htmlFor="set-locale">{t('settings.language')}</label>
            <select id="set-locale" className="model" value={getLocale()} onChange={(e) => setLocale(e.target.value as Locale)}>
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-theme">{t('settings.theme')}</label>
            <select id="set-theme" className="model" value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
              <option value="dark">{t('settings.themeDark')}</option>
              <option value="light">{t('settings.themeLight')}</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-model">{t('settings.defaultModel')}</label>
            <select id="set-model" className="model" value={model} onChange={(e) => writeDefaultModel(e.target.value)}>
              {models.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <p className="hint">{t('settings.defaultModelHint')}</p>
          </div>
          <div className="field">
            <label htmlFor="set-data">{t('settings.dataDir')}</label>
            <div className="data-dir">
              <input id="set-data" readOnly value={dataDir ?? t('settings.dataDirUnknown')} onFocus={(e) => e.currentTarget.select()} />
              {dataDir && <CopyButton text={dataDir} label={t('copy.code')} className="ctl" />}
            </div>
          </div>
          <div className="actions">
            <button className="ctl" autoFocus onClick={onClose}>
              {t('settings.close')}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
