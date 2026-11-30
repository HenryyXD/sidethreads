import { describe, expect, it } from 'vitest';
import { subtreeIds } from '../src/tree.ts';

const c = (id: string, parentId: string | null) => ({ id, parentId });

describe('subtreeIds', () => {
  // a → b → c (coluna principal); b → r1 → r2 (ramo); a → x (outro ramo)
  const cards = [c('a', null), c('b', 'a'), c('c', 'b'), c('r1', 'b'), c('r2', 'r1'), c('x', 'a')];

  it('pega o card, os seguintes da coluna e os ramos abaixo dele', () => {
    expect(new Set(subtreeIds(cards, 'b'))).toEqual(new Set(['b', 'c', 'r1', 'r2']));
  });

  it('o primeiro da lista é o próprio card', () => {
    expect(subtreeIds(cards, 'r1')).toEqual(['r1', 'r2']);
  });

  it('a raiz leva tudo; card inexistente não leva nada', () => {
    expect(subtreeIds(cards, 'a')).toHaveLength(6);
    expect(subtreeIds(cards, 'nada')).toEqual([]);
  });
});
