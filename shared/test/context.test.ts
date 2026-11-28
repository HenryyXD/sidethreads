import { describe, expect, it } from 'vitest';
import { ancestorPath, buildContext } from '../src/context.ts';
import type { CardNode, ColumnInfo } from '../src/types.ts';

function card(id: string, parentId: string | null, columnId: string, extra: Partial<CardNode> = {}): CardNode {
  return { id, parentId, columnId, question: `${id}.q`, answer: `${id}.a`, toolSummary: null, status: 'done', ...extra };
}

// Principal M: m1→m2→m3→m4. Ramo R (âncora m2, citação "1/λ⁴"): r1→r2.
// Sub-ramo S (âncora r1): s1. Ramo irmão Q (âncora m2): q1.
function tree() {
  const list = [
    card('m1', null, 'M'), card('m2', 'm1', 'M'), card('m3', 'm2', 'M'), card('m4', 'm3', 'M'),
    card('r1', 'm2', 'R'), card('r2', 'r1', 'R'),
    card('s1', 'r1', 'S'),
    card('q1', 'm2', 'Q'),
  ];
  const cards = new Map(list.map((c) => [c.id, c]));
  const columns = new Map<string, ColumnInfo>([
    ['M', { id: 'M', anchorCardId: null, quoteText: null }],
    ['R', { id: 'R', anchorCardId: 'm2', quoteText: '1/λ⁴' }],
    ['S', { id: 'S', anchorCardId: 'r1', quoteText: null }],
    ['Q', { id: 'Q', anchorCardId: 'm2', quoteText: null }],
  ]);
  return { cards, columns };
}

const texts = (msgs: { text: string }[]) => msgs.map((m) => m.text);
const joined = (msgs: { text: string }[]) => texts(msgs).join('\n');

describe('ancestorPath', () => {
  it('vai da raiz até o card, inclusive', () => {
    const { cards } = tree();
    expect(ancestorPath(cards, 'r2').map((c) => c.id)).toEqual(['m1', 'm2', 'r1', 'r2']);
  });
  it('lança para id desconhecido', () => {
    const { cards } = tree();
    expect(() => ancestorPath(cards, 'zz')).toThrow('card not found');
  });
  it('lança em ciclo', () => {
    const cards = new Map([
      ['a', card('a', 'b', 'M')],
      ['b', card('b', 'a', 'M')],
    ]);
    expect(() => ancestorPath(cards, 'a')).toThrow(/cycle/);
  });
});

describe('buildContext', () => {
  it('ramo: ancestrais em ordem, citação no primeiro card do ramo, sem irmãos nem posteriores', () => {
    const { cards, columns } = tree();
    const msgs = buildContext(cards, columns, 'r2', 'nova?', null);
    expect(texts(msgs)).toEqual([
      'm1.q', 'm1.a', 'm2.q', 'm2.a', '> 1/λ⁴\n\nr1.q', 'r1.a', 'r2.q', 'r2.a', 'nova?',
    ]);
    expect(msgs.map((m) => m.role)).toEqual([
      'user', 'assistant', 'user', 'assistant', 'user', 'assistant', 'user', 'assistant', 'user',
    ]);
    const all = joined(msgs);
    for (const id of ['m3', 'm4', 'q1', 's1']) expect(all).not.toContain(id);
  });

  it('sub-ramo corta na âncora: contém r1, não contém r2', () => {
    const { cards, columns } = tree();
    const all = joined(buildContext(cards, columns, 's1', 'x', null));
    expect(all).toContain('r1.q');
    expect(all).not.toContain('r2');
  });

  it('o ramo não sobe para o pai', () => {
    const { cards, columns } = tree();
    const all = joined(buildContext(cards, columns, 'm4', 'x', null));
    for (const id of ['r1', 'r2', 's1', 'q1']) expect(all).not.toContain(id);
    expect(all).toContain('m4.a');
  });

  it('sem card de origem: só a pergunta', () => {
    const { cards, columns } = tree();
    expect(buildContext(cards, columns, null, 'oi', null)).toEqual([{ role: 'user', text: 'oi' }]);
  });

  it('toolSummary vira sufixo do assistant', () => {
    const { cards, columns } = tree();
    cards.set('m1', card('m1', null, 'M', { toolSummary: 'Read ×3' }));
    const msgs = buildContext(cards, columns, 'm1', 'x', null);
    expect(msgs[1]!.text.endsWith('[ferramentas: Read ×3]')).toBe(true);
    expect(msgs[1]!.text).toBe('m1.a\n\n[ferramentas: Read ×3]');
  });

  it('card error é pulado; stopped entra com o parcial', () => {
    const { cards, columns } = tree();
    cards.set('m2', card('m2', 'm1', 'M', { status: 'error', answer: '' }));
    cards.set('m3', card('m3', 'm2', 'M', { status: 'stopped', answer: 'parcial' }));
    const msgs = buildContext(cards, columns, 'm3', 'x', null);
    expect(texts(msgs)).toEqual(['m1.q', 'm1.a', 'm3.q', 'parcial', 'x']);
  });

  it('card queued no caminho é pulado', () => {
    const { cards, columns } = tree();
    cards.set('m2', card('m2', 'm1', 'M', { status: 'queued', answer: '' }));
    expect(joined(buildContext(cards, columns, 'm2', 'x', null))).not.toContain('m2');
  });

  it('citação nova prefixa a última pergunta', () => {
    const { cards, columns } = tree();
    const msgs = buildContext(cards, columns, 'm2', 'e isso?', 'trecho');
    expect(msgs.at(-1)).toEqual({ role: 'user', text: '> trecho\n\ne isso?' });
  });

  it('citação de várias linhas recebe > em cada linha', () => {
    const { cards, columns } = tree();
    const msgs = buildContext(cards, columns, null, 'q', 'linha 1\nlinha 2');
    expect(msgs[0]!.text).toBe('> linha 1\n> linha 2\n\nq');
  });
});
