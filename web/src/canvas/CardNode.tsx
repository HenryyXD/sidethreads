import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo, useLayoutEffect, useRef, useState } from 'react';
import { api } from '../api/client.ts';
import { BranchIcon, QuoteIcon } from '../components/icons.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { useT, type MessageKey } from '../i18n/index.ts';
import { useApp } from '../state/store.ts';
import type { CardFlowNode } from './graphToFlow.ts';

const hidden = { opacity: 0, pointerEvents: 'none' as const, width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };

/** Estimativa grosseira de tokens (~4 caracteres por token). */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

export const CardNode = memo(function CardNode({ data, selected }: NodeProps<CardFlowNode>) {
  const t = useT();
  const { card, label } = data;
  const errorKind = useApp((s) => s.errorKinds[card.id]) ?? 'unknown';
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const live = card.status === 'queued' || card.status === 'streaming';
  const quote = label?.kind === 'branch' ? label.quote : null;

  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    setOverflows(el.scrollHeight > el.clientHeight + 1 || expanded);
  }, [card.answer, expanded]);

  const errorKey = `error.${errorKind}` as MessageKey;

  return (
    <div className={`card${selected ? ' selected' : ''}${live ? ' streaming' : ''}`}>
      {label && (
        <div className="col-label">
          {label.kind === 'main' ? (
            <span className="k">{t('canvas.mainColumn')}</span>
          ) : (
            <>
              {label.quote ? <QuoteIcon /> : <BranchIcon />}
              <span className="k">{t('canvas.branch', { n: label.n })}</span>
            </>
          )}
        </div>
      )}
      <Handle type="target" position={Position.Top} id="t" style={hidden} isConnectable={false} />
      <Handle type="target" position={Position.Left} id="l" style={hidden} isConnectable={false} />
      <Handle type="source" position={Position.Right} id="r" style={hidden} isConnectable={false} />
      <Handle type="source" position={Position.Bottom} id="b" style={hidden} isConnectable={false} />

      <div className="q drag-handle">
        <span className="who">?</span>
        <div className="qt">
          {quote && <span className="quoted">{quote}</span>}
          {card.question}
        </div>
      </div>

      {card.status === 'queued' && !card.answer ? (
        <div className="a">
          <span className="shimmer">{t('card.status.queued')}</span>
        </div>
      ) : card.answer || card.status === 'streaming' ? (
        <div ref={bodyRef} className={`a${expanded ? '' : ' clamped nowheel'}`} data-card-body={card.id}>
          <Markdown text={card.answer} highlight={!live} />
          {card.status === 'streaming' && <span className="caret" />}
        </div>
      ) : null}

      {card.status === 'error' && (
        <div className="error" role="alert">
          {t(errorKey, { message: card.errorText ?? '' })}
        </div>
      )}

      <div className="meta">
        {card.status === 'streaming' ? (
          <span className="live">
            <i />
            {t('card.status.streaming')}
          </span>
        ) : (
          <span className="tok">{t('card.tokens', { n: estimateTokens(card.answer) })}</span>
        )}
        {card.status === 'stopped' && <span>{t('card.status.stopped')}</span>}
        <span className="grow" />
        {card.toolSummary && (
          <details className="chip nodrag">
            <summary>{t('card.tools', { summary: '' }).replace(/[:\s]+$/, '')}</summary>
            {card.toolSummary}
          </details>
        )}
        {overflows && (
          <button type="button" className="lnk nodrag" onClick={() => setExpanded((v) => !v)}>
            {expanded ? t('card.collapse') : t('card.expand')}
          </button>
        )}
        {card.answer && !live && (
          <button type="button" className="lnk nodrag" onClick={() => void navigator.clipboard?.writeText(card.answer)}>
            {t('card.copy')}
          </button>
        )}
        {card.status === 'error' && (
          <button type="button" className="lnk primary nodrag" onClick={() => void api.retry(card.id).catch(() => undefined)}>
            {t('card.retry')}
          </button>
        )}
      </div>
    </div>
  );
});
