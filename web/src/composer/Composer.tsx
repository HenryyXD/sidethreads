import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client.ts';
import { errorText } from '../api/errors.ts';
import { revealCard } from '../canvas/camera.ts';
import { CloseIcon } from '../components/icons.tsx';
import { ModelSelect } from '../components/ModelSelect.tsx';
import { useT } from '../i18n/index.ts';
import { focusContext, matchShortcut } from '../keyboard/shortcuts.ts';
import { navigate } from '../keyboard/navigate.ts';
import * as actions from '../state/actions.ts';
import { appStore, useApp } from '../state/store.ts';
import { setComposerFocuser } from './focus.ts';
import { describeTarget } from './target.ts';


const SEND_KEY = 'Enter';
const NEWLINE_KEY = 'Shift+Enter';

/** Põe as teclas citadas na dica em <kbd>. */
function hint(text: string) {
  return text.split(new RegExp(`(${NEWLINE_KEY}|${SEND_KEY})`)).map((part, i) => (part === SEND_KEY || part === NEWLINE_KEY ? <kbd key={i}>{part}</kbd> : part));
}

/** Campo fixo embaixo: "Respondendo em: ‹coluna› ↳ ‹card›", envio, parar e modelo. */
export function Composer() {
  const t = useT();
  const graph = useApp((s) => s.graph);
  const selectedId = useApp((s) => s.selectedCardId);
  const quote = useApp((s) => s.quote);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [forceBranch, setForceBranch] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const target = graph ? describeTarget(graph, selectedId) : null;
  const willBranch = !!target && (target.willBranch || !!quote || (forceBranch && !!target.cardId));
  const busy = !!target && target.busy && !willBranch;
  const fromCardId = quote?.cardId ?? target?.cardId ?? null;

  // Trocar de card desfaz o "B" e o erro da tentativa anterior.
  useEffect(() => {
    setForceBranch(false);
    setError(null);
  }, [selectedId]);

  useEffect(() => {
    setComposerFocuser(() => areaRef.current?.focus());
    return () => setComposerFocuser(null);
  }, []);

  // Altura do campo acompanha o texto (até o máximo do CSS).
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  const latest = useRef({ send: async () => {}, stop: () => {}, branch: () => {} });

  const send = async () => {
    const question = text.trim();
    if (!graph || !question || busy || sending) return;
    setSending(true);
    setError(null);
    try {
      const r = await api.ask(graph.canvas.id, {
        fromCardId,
        question,
        quote: quote?.text ?? null,
        branch: forceBranch && !quote ? true : undefined,
      });
      setText('');
      setForceBranch(false);
      appStore.getState().setQuote(null);
      await actions.reloadGraph(graph.canvas.id);
      appStore.getState().selectCard(r.cardId);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setError(t('composer.busyError'));
      else setError(t('composer.failed', { message: errorText(e) }));
    } finally {
      setSending(false);
    }
  };

  const stop = () => {
    if (target?.busy && target.cardId) void actions.stopCard(target.cardId);
  };

  latest.current = {
    send,
    stop,
    branch: () => {
      if (!target?.cardId) return;
      setForceBranch(true);
      areaRef.current?.focus();
    },
  };

  // Atalhos globais.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ctx = focusContext(document.activeElement as HTMLElement | null);
      if (ctx === 'dialog') return;
      const typing = ctx !== 'none';
      const action = matchShortcut(e, typing, ctx === 'typing');
      if (!action) return;
      const s = appStore.getState();
      switch (action) {
        case 'send':
          if (document.activeElement !== areaRef.current) return;
          e.preventDefault();
          void latest.current.send();
          return;
        case 'stop':
          e.preventDefault();
          latest.current.stop();
          return;
        case 'branch':
          e.preventDefault();
          latest.current.branch();
          return;
        case 'focusComposer':
          e.preventDefault();
          areaRef.current?.focus();
          return;
        case 'escape':
          if (typing) (document.activeElement as HTMLElement).blur();
          else if (s.quote) s.setQuote(null);
          else s.selectCard(null);
          setForceBranch(false);
          return;
        case 'search':
          e.preventDefault(); // busca chega na fase 3
          return;
        default: {
          if (!s.graph) return;
          const next = navigate(s.graph, s.selectedCardId, action);
          if (!next) return;
          e.preventDefault();
          s.selectCard(next);
          revealCard(next);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!graph || !target) return null;

  return (
    <section className="composer" aria-label={t('composer.placeholder')}>
      <div className="target">
        {t('composer.replyingIn')}
        <span className="t-col">{target.columnLabel}</span>
        {target.cardLabel ? (
          <>
            <span className="arrow">↳</span>
            <span className="t-card">{target.cardLabel}</span>
          </>
        ) : (
          <span className="t-card">{t('composer.newCanvasTarget')}</span>
        )}
        {willBranch && <span className="branch">· {t('composer.willBranch')}</span>}
        {busy && (
          <span className="busy">
            <i />
            {t('composer.busy')}
          </span>
        )}
      </div>
      {quote && (
        <div className="quote-line">
          <span>{t('composer.quoting', { text: quote.text })}</span>
          <button type="button" className="icon-btn" aria-label={t('composer.clearQuote')} title={t('composer.clearQuote')} onClick={() => appStore.getState().setQuote(null)}>
            <CloseIcon />
          </button>
        </div>
      )}
      <textarea
        ref={areaRef}
        rows={1}
        value={text}
        placeholder={t('composer.placeholder')}
        aria-label={t('composer.placeholder')}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="c-row">
        <ModelSelect canvas={graph.canvas} />
        {error ? (
          <span className="err" title={error}>
            {error}
          </span>
        ) : (
          <span className="hint">{hint(t('composer.sendHint', { send: SEND_KEY, newline: NEWLINE_KEY }))}</span>
        )}
        <span className="spacer" />
        {busy ? (
          <button type="button" className="stop" onClick={stop}>
            <span className="sq" />
            {t('composer.stop')}
          </button>
        ) : (
          <button type="button" className="send" disabled={!text.trim() || sending} onClick={() => void send()}>
            {t('composer.send')}
          </button>
        )}
      </div>
    </section>
  );
}
