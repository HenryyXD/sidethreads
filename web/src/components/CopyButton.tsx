import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { copyText, execCommandCopy, type CopyResult } from './copy.ts';

const SHOW_MS = 1500;
const SHOW_ERROR_MS = 4000;

/** Botão de copiar com retorno: "Copiado ✓" em verde, ou o erro, anunciados ao leitor de tela. */
export function CopyButton({ text, label, className = 'lnk nodrag' }: { text: string; label: string; className?: string }) {
  const t = useT();
  const [state, setState] = useState<CopyResult | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async () => {
    const r = await copyText(text, { clipboard: navigator.clipboard, fallback: execCommandCopy });
    clearTimeout(timer.current);
    setState(r);
    timer.current = setTimeout(() => setState(null), r === 'copied' ? SHOW_MS : SHOW_ERROR_MS);
  };

  return (
    <button type="button" className={`${className}${state ? ` copy-${state}` : ''}`} onClick={() => void onClick()}>
      <span aria-live="polite">{state === 'copied' ? t('copy.done') : state === 'failed' ? t('copy.failed') : label}</span>
    </button>
  );
}
