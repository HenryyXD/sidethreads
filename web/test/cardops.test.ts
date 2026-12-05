import type { CanvasGraph, CardRow } from '@sidethreads/shared';
import { describe, expect, it } from 'vitest';
import { editOptions, moveTargets } from '../src/cardops/rules.ts';

const card = (id: string, parentId: string | null, extra: Partial<CardRow> = {}): CardRow => ({
  id, canvasId: 'C', columnId: 'M', parentId, seq: 1, question: id, answer: 'x', status: 'done', errorText: null, model: 'sonnet',
  toolSummary: null, origin: 'native', x: 0, y: 0, pinned: false, createdAt: 0, ...extra,
});
const graph = (cards: CardRow[]): CanvasGraph => ({
  canvas: { id: 'C', projectId: 'P', name: 'c', model: 'sonnet', viewport: null, createdAt: 0, updatedAt: 0 },
  columns: [],
  cards,
});

// a -> b -> d, a -> r (branch), r -> s
const g = graph([card('a', null), card('b', 'a'), card('d', 'b'), card('r', 'a'), card('s', 'r')]);

describe('editOptions', () => {
  it('first question: only Replace, and only without children', () => {
    expect(editOptions(g, 'a')).toEqual({ branch: false, replace: false });
    expect(editOptions(graph([card('a', null)]), 'a')).toEqual({ branch: false, replace: true });
  });
  it('leaf card: branch and replace', () => expect(editOptions(g, 'd')).toEqual({ branch: true, replace: true }));
  it('card with children: only branch', () => expect(editOptions(g, 'b')).toEqual({ branch: true, replace: false }));
  it('a card still answering cannot be edited', () => {
    expect(editOptions(graph([card('a', null), card('b', 'a', { status: 'streaming' })]), 'b')).toEqual({ branch: false, replace: false });
  });
  it('no branch while the parent is still answering', () => {
    expect(editOptions(graph([card('a', null, { status: 'streaming' }), card('b', 'a')]), 'b').branch).toBe(false);
  });
});

describe('moveTargets', () => {
  it('excludes itself, its descendants and the current parent', () => {
    expect(moveTargets(g, 'b').map((c) => c.id).sort()).toEqual(['r', 's']);
  });
  it('the first question cannot move', () => expect(moveTargets(g, 'a')).toEqual([]));
  it('nothing moves while something below is answering', () => {
    expect(moveTargets(graph([card('a', null), card('b', 'a'), card('c', 'b', { status: 'streaming' }), card('z', 'a')]), 'b')).toEqual([]);
  });
  it('never offers a card that is answering', () => {
    expect(moveTargets(graph([card('a', null), card('b', 'a'), card('z', 'a', { status: 'queued' }), card('y', 'a')]), 'b').map((c) => c.id)).toEqual(['y']);
  });
});
