import type { CanvasRow } from '@sidethreads/shared';
import { api } from '../api/client.ts';
import { useT } from '../i18n/index.ts';
import { appStore } from '../state/store.ts';

export const PRESETS = [
  { id: 'sonnet', label: 'Sonnet' },
  { id: 'opus', label: 'Opus' },
  { id: 'haiku', label: 'Haiku' },
];
const CUSTOM = '__custom__';

/** Modelo do canvas, passado ao CLI em --model. Vale para as próximas perguntas. */
export function ModelSelect({ canvas }: { canvas: CanvasRow }) {
  const t = useT();
  const isPreset = PRESETS.some((p) => p.id === canvas.model);

  const save = async (model: string) => {
    const m = model.trim();
    if (!m || m === canvas.model) return;
    try {
      appStore.getState().patchCanvas(await api.patchCanvas(canvas.id, { model: m }));
    } catch {
      // o select volta ao valor salvo no próximo render
    }
  };

  return (
    <select
      className="model"
      aria-label={t('model.label')}
      title={t('model.label')}
      value={canvas.model}
      onChange={(e) => {
        const v = e.target.value;
        if (v === CUSTOM) {
          const name = window.prompt(t('model.customPrompt'), isPreset ? '' : canvas.model);
          if (name) void save(name);
          return;
        }
        void save(v);
      }}
    >
      {PRESETS.map((p) => (
        <option key={p.id} value={p.id}>
          {p.label}
        </option>
      ))}
      {!isPreset && <option value={canvas.model}>{canvas.model}</option>}
      <option value={CUSTOM}>{t('model.custom')}</option>
    </select>
  );
}
