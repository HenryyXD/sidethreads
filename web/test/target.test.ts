import type { CanvasGraph, CardRow, ColumnRow } from '@sidethreads/shared';
import { describe, expect, it } from 'vitest';
import { describeTarget } from '../src/composer/target.ts';
import { t } from '../src/i18n/index.ts';

function card(id: string, columnId: string, seq: number, extra: Partial<CardRow> = {}): CardRow {
  return {
    id, canvasId: 'C', columnId, parentId: null, seq, question: `pergunta ${id}`, answer: '', status: 'done', errorText: null,
    model: 'haiku', toolSummary: null, origin: 'native', x: 0, y: 0, pinned: false, createdAt: seq, ...extra,
  };
}
const col = (id: string, anchorCardId: string | null): ColumnRow => ({
  id, canvasId: 'C', anchorCardId, quoteText: null, origin: 'native', collapsed: false, title: null, createdAt: 0,
});
const graph = (cards: CardRow[]): CanvasGraph => ({
  canvas: { id: 'C', projectId: 'P', name: 'c', model: 'haiku', viewport: null, createdAt: 0, updatedAt: 0 },
  columns: [col('M', null), col('R', 'b')],
  cards,
});

const base = [card('a', 'M', 1), card('b', 'M', 2), card('c', 'M', 3), card('r', 'R', 1)];

describe('describeTarget', () => {
  it('canvas vazio → principal, sem card', () => {
    expect(describeTarget(graph([]), null)).toMatchObject({ columnLabel: t('canvas.mainColumn'), cardLabel: null, cardId: null, willBranch: false, busy: false });
  });

  it('sem seleção → fim da coluna principal, sem ramo', () => {
    expect(describeTarget(graph(base), null)).toMatchObject({ columnLabel: t('canvas.mainColumn'), cardId: 'c', cardLabel: 'pergunta c', willBranch: false });
  });

  it('card do meio selecionado → vai abrir ramo', () => {
    expect(describeTarget(graph(base), 'b')).toMatchObject({ cardId: 'b', willBranch: true, busy: false });
  });

  it('último card da coluna selecionado → continua a coluna', () => {
    expect(describeTarget(graph(base), 'c').willBranch).toBe(false);
  });

  it('card em um ramo → rótulo do ramo', () => {
    expect(describeTarget(graph(base), 'r')).toMatchObject({ columnLabel: t('canvas.branch', { n: 1 }), willBranch: false });
  });

  it('card em streaming selecionado → busy', () => {
    const cards = base.map((c) => (c.id === 'c' ? { ...c, status: 'streaming' as const } : c));
    expect(describeTarget(graph(cards), 'c').busy).toBe(true);
    expect(describeTarget(graph(cards), null).busy).toBe(true);
  });

  it('pergunta longa é encurtada no rótulo', () => {
    const cards = [card('a', 'M', 1, { question: 'x'.repeat(200) })];
    const label = describeTarget(graph(cards), 'a').cardLabel!;
    expect(label.length).toBeLessThanOrEqual(61);
    expect(label.endsWith('…')).toBe(true);
  });
});
