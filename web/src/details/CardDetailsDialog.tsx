import type { CardDetails, CardRun } from '@sidethreads/shared';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.ts';
import { revealCard } from '../canvas/camera.ts';
import { getLocale, useT } from '../i18n/index.ts';
import { appStore, useApp } from '../state/store.ts';
import { formatCost, formatDuration, formatTokens, formatWhen, totalInput } from './format.ts';

const excerpt = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Painel de detalhes do card (C4): modelo, tempo, tokens, custo equivalente e o contexto enviado. Busca só ao abrir. */
export function CardDetailsDialog() {
  const t = useT();
  const cardId = useApp((s) => s.detailsCardId);
  const card = useApp((s) => (s.detailsCardId ? s.graph?.cards.find((c) => c.id === s.detailsCardId) : undefined));
  const ref = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<CardDetails | null>(null);
  const [failed, setFailed] = useState(false);
  const close = () => appStore.getState().openDetails(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (cardId && !d.open) d.showModal();
    if (!cardId && d.open) d.close();
  }, [cardId]);

  // Recarrega ao abrir e quando o card termina uma execução.
  const status = card?.status;
  useEffect(() => {
    if (!cardId) return;
    let alive = true;
    setFailed(false);
    api
      .cardDetails(cardId)
      .then((r) => alive && setData(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [cardId, status]);

  // Card apagado com o painel aberto.
  useEffect(() => {
    if (cardId && !card) close();
  }, [cardId, card]);

  const locale = getLocale();
  const shown = data && data.cardId === cardId ? data : null;
  const last = shown?.runs[0];

  const goTo = (id: string) => {
    close();
    appStore.getState().selectCard(id);
    revealCard(id);
  };

  return (
    <dialog ref={ref} className="confirm details" onClose={close} aria-labelledby="details-title">
      {cardId && card && (
        <>
          <h2 id="details-title">{t('details.title')}</h2>
          <p className="details-q">{excerpt(card.question, 160)}</p>

          {failed ? (
            <p className="hint">{t('details.loadFailed')}</p>
          ) : !shown ? (
            <p className="hint">{t('details.loading')}</p>
          ) : !last ? (
            <p className="hint">{t('details.noRuns')}</p>
          ) : (
            <>
              <dl className="details-grid">
                <dt>{t('details.model')}</dt>
                <dd className="mono">{last.model}</dd>
                <dt>{t('details.when')}</dt>
                <dd>{formatWhen(last.startedAt, locale)}</dd>
                <dt>{t('details.duration')}</dt>
                <dd>
                  {formatDuration(last.durationMs, locale)}
                  {last.status !== 'done' && <span className="tag">{t(`card.status.${last.status}`)}</span>}
                </dd>
                <Tokens run={last} />
              </dl>
              {last.costUsd !== null && (
                <p className="cost">
                  <b>{t('details.cost', { cost: formatCost(last.costUsd, locale) })}</b> {t('details.costNote')}
                </p>
              )}

              <h3>{shown.context.length === 1 ? t('details.contextOne') : t('details.context', { n: shown.context.length })}</h3>
              {shown.context.length === 0 ? (
                <p className="hint">{t('details.contextNone')}</p>
              ) : (
                <ol className="ctx">
                  {shown.context.map((c) => (
                    <li key={c.id}>
                      {c.question === null ? (
                        <span className="gone">{t('details.contextGone')}</span>
                      ) : (
                        <button type="button" className="lnk" onClick={() => goTo(c.id)}>
                          {excerpt(c.question)}
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              )}

              {shown.runs.length > 1 && (
                <details className="runs">
                  <summary>{t('details.previousRuns', { n: shown.runs.length - 1 })}</summary>
                  <ul>
                    {shown.runs.slice(1).map((r, i) => (
                      <li key={i}>
                        {formatWhen(r.startedAt, locale)} · {t(`card.status.${r.status}`)} · {formatDuration(r.durationMs, locale)}
                        {r.outputTokens !== null && ` · ${t('details.outShort', { n: formatTokens(r.outputTokens, locale) })}`}
                        {r.costUsd !== null && ` · ${formatCost(r.costUsd, locale)}`}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}

          <div className="actions">
            <button className="ctl" autoFocus onClick={close}>
              {t('settings.close')}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

function Tokens({ run }: { run: CardRun }) {
  const t = useT();
  const locale = getLocale();
  const input = totalInput(run);
  if (input === null || run.outputTokens === null) {
    return (
      <>
        <dt>{t('details.tokens')}</dt>
        <dd className="hint">{t('details.tokensUnknown')}</dd>
      </>
    );
  }
  return (
    <>
      <dt>{t('details.input')}</dt>
      <dd>
        {formatTokens(input, locale)}
        {(run.cacheReadTokens ?? 0) + (run.cacheWriteTokens ?? 0) > 0 && (
          <span className="sub">
            {' '}
            {t('details.inputSplit', {
              fresh: formatTokens(run.inputTokens ?? 0, locale),
              read: formatTokens(run.cacheReadTokens ?? 0, locale),
              write: formatTokens(run.cacheWriteTokens ?? 0, locale),
            })}
          </span>
        )}
      </dd>
      <dt>{t('details.output')}</dt>
      <dd>{formatTokens(run.outputTokens, locale)}</dd>
    </>
  );
}
