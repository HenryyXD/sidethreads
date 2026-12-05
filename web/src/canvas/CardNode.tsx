import { Handle, Position, type NodeProps } from '@xyflow/react';
import { subtreeIds } from '@sidethreads/shared';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { askConfirm } from '../components/confirmBridge.ts';
import { CopyButton } from '../components/CopyButton.tsx';
import { BranchIcon, QuoteIcon } from '../components/icons.tsx';
import { editOptions, moveTargets } from '../cardops/rules.ts';
import { Markdown } from '../components/Markdown.tsx';
import { useT, type MessageKey } from '../i18n/index.ts';
import * as actions from '../state/actions.ts';
import { appStore, useApp } from '../state/store.ts';
import type { CardFlowNode } from './graphToFlow.ts';

const hidden = { opacity: 0, pointerEvents: 'none' as const, width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };

/** Estimativa grosseira de tokens (~4 caracteres por token). */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

/** Menu "⋯" do card: Editar pergunta (C1), Mover para… (C3), Detalhes (C4) e Apagar (C2). */
function CardMenu({ cardId }: { cardId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

  // The menu lives in a portal on <body> so the minimap, the zoom controls and the composer
  // never cover it (inside the canvas it is stuck in React Flow's stacking context).
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const b = btnRef.current?.getBoundingClientRect();
    if (!b) return;
    const right = Math.max(8, window.innerWidth - b.right);
    const below = b.bottom + 4;
    const h = menuRef.current?.offsetHeight ?? 160;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, b.top - 4 - h) : below;
    setPos({ top, right });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key);
    document.addEventListener('wheel', close, { capture: true, passive: true });
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key);
      document.removeEventListener('wheel', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const canEdit = useApp((s) => {
    if (!s.graph) return false;
    const o = editOptions(s.graph, cardId);
    return o.branch || o.replace;
  });
  const canMove = useApp((s) => !!s.graph && moveTargets(s.graph, cardId).length > 0);

  const askDelete = () => {
    setOpen(false);
    const g = appStore.getState().graph;
    const n = g ? subtreeIds(g.cards, cardId).length - 1 : 0;
    askConfirm({
      title: n > 1 ? t('confirm.deleteCard.titleMany', { n }) : n === 1 ? t('confirm.deleteCard.titleOne') : t('confirm.deleteCard.title'),
      body: t('confirm.deleteCard.body'),
      onConfirm: () => void actions.deleteCard(cardId).catch(() => undefined),
    });
  };

  return (
    <div ref={ref} className="card-menu nodrag">
      <button ref={btnRef} type="button" className="icon-btn" aria-label={t('card.menu')} title={t('card.menu')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        ⋯
      </button>
      {open &&
        createPortal(
        <div
          ref={menuRef}
          role="menu"
          className="card-menu-pop nodrag"
          style={pos ? { top: pos.top, right: pos.right } : { visibility: 'hidden', top: 0, right: 0 }}
        >
          {canEdit && (
            <button
              type="button"
              role="menuitem"
              autoFocus
              onClick={() => {
                setOpen(false);
                appStore.getState().openEdit(cardId);
              }}
            >
              {t('card.edit')}
            </button>
          )}
          {canMove && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                appStore.getState().openMove(cardId);
              }}
            >
              {t('card.move')}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            autoFocus={!canEdit}
            onClick={() => {
              setOpen(false);
              appStore.getState().openDetails(cardId);
            }}
          >
            {t('card.details')}
          </button>
          <button type="button" role="menuitem" className="danger" onClick={askDelete}>
            {t('card.delete')}
          </button>
        </div>,
          document.body,
        )}
    </div>
  );
}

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
          {quote && (
            <span className="quoted" title={quote}>
              <span className="sr-only">{t('card.quotedPassage')} </span>
              {quote}
            </span>
          )}
          {card.question}
        </div>
        <CardMenu cardId={card.id} />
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
        {card.answer && !live && <CopyButton text={card.answer} label={t('card.copy')} />}
        {card.status === 'error' && (
          <button type="button" className="lnk primary nodrag" onClick={() => void actions.retryCard(card.id)}>
            {t('card.retry')}
          </button>
        )}
      </div>
    </div>
  );
});
