import { useT } from '../i18n/index.ts';
import { setTheme, useTheme } from '../settings/prefs.ts';
import { MoonIcon, SunIcon } from './icons.tsx';

export function ThemeToggle() {
  const t = useT();
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';

  return (
    <button
      className="ctl"
      aria-label={next === 'dark' ? t('theme.toDark') : t('theme.toLight')}
      title={next === 'dark' ? t('theme.toDark') : t('theme.toLight')}
      onClick={() => setTheme(next)}
    >
      {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}
