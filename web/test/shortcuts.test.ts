import { describe, expect, it } from 'vitest';
import { focusContext, matchShortcut } from '../src/keyboard/shortcuts.ts';

const k = (key: string, mods: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {}) => ({
  key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods,
});

describe('matchShortcut', () => {
  it('B abre ramo fora de input; dentro de input não', () => {
    expect(matchShortcut(k('b'), false)).toBe('branch');
    expect(matchShortcut(k('B', { shiftKey: true }), false)).toBe('branch');
    expect(matchShortcut(k('b'), true)).toBeNull();
  });

  it('Ctrl/⌘+Enter envia dentro do input', () => {
    expect(matchShortcut(k('Enter', { ctrlKey: true }), true)).toBe('send');
    expect(matchShortcut(k('Enter', { metaKey: true }), true)).toBe('send');
  });

  it('Enter envia dentro do input; Shift+Enter quebra a linha; IME não envia', () => {
    expect(matchShortcut(k('Enter'), true, true)).toBe('send');
    expect(matchShortcut(k('Enter', { shiftKey: true }), true, true)).toBeNull();
    expect(matchShortcut(k('Enter', { altKey: true }), true, true)).toBeNull();
    expect(matchShortcut({ ...k('Enter'), isComposing: true }, true, true)).toBeNull();
    expect(matchShortcut(k('Enter'), true)).toBeNull(); // foco num botão: o Enter é do botão
  });

  it('Ctrl/⌘+K busca em qualquer lugar', () => {
    expect(matchShortcut(k('k', { ctrlKey: true }), false)).toBe('search');
    expect(matchShortcut(k('K', { metaKey: true }), true)).toBe('search');
  });

  it('. para fora de input; / e Enter focam o campo', () => {
    expect(matchShortcut(k('.'), false)).toBe('stop');
    expect(matchShortcut(k('.'), true)).toBeNull();
    expect(matchShortcut(k('/'), false)).toBe('focusComposer');
    expect(matchShortcut(k('Enter'), false)).toBe('focusComposer');
  });

  it('setas navegam fora de input', () => {
    expect(matchShortcut(k('ArrowUp'), false)).toBe('prev');
    expect(matchShortcut(k('ArrowDown'), false)).toBe('next');
    expect(matchShortcut(k('ArrowLeft'), false)).toBe('toAnchor');
    expect(matchShortcut(k('ArrowRight'), false)).toBe('toBranch');
    expect(matchShortcut(k('ArrowUp'), true)).toBeNull();
  });

  it('Esc em qualquer lugar; teclas com Ctrl/Alt não disparam atalhos simples', () => {
    expect(matchShortcut(k('Escape'), true)).toBe('escape');
    expect(matchShortcut(k('b', { ctrlKey: true }), false)).toBeNull();
    expect(matchShortcut(k('b', { altKey: true }), false)).toBeNull();
  });
});

describe('focusContext (revisão final #6)', () => {
  const el = (tag: string, opts: { role?: string; inDialog?: boolean; editable?: boolean; href?: boolean } = {}) => ({
    tagName: tag.toUpperCase(),
    isContentEditable: !!opts.editable,
    matches: (sel: string) =>
      (sel.includes('button') && tag === 'button') ||
      (sel.includes('summary') && tag === 'summary') ||
      (sel.includes('a[href]') && tag === 'a' && !!opts.href) ||
      (!!opts.role && sel.includes(`[role="${opts.role}"]`)),
    closest: (sel: string) => (opts.inDialog && sel.includes('dialog[open]') ? {} : null),
  });

  it('campos de texto → typing', () => {
    expect(focusContext(el('textarea'))).toBe('typing');
    expect(focusContext(el('input'))).toBe('typing');
    expect(focusContext(el('select'))).toBe('typing');
    expect(focusContext(el('div', { editable: true }))).toBe('typing');
  });

  it('botões, links e summary → control (Enter, ponto, B e setas não disparam)', () => {
    for (const e of [el('button'), el('a', { href: true }), el('summary'), el('div', { role: 'button' })]) {
      expect(focusContext(e)).toBe('control');
      expect(matchShortcut(k('Enter'), focusContext(e) !== 'none')).toBeNull();
      expect(matchShortcut(k('.'), focusContext(e) !== 'none')).toBeNull();
    }
  });

  it('dentro de um diálogo aberto → dialog; fora de tudo → none', () => {
    expect(focusContext(el('button', { inDialog: true }))).toBe('dialog');
    expect(focusContext(el('div'))).toBe('none');
    expect(focusContext(null)).toBe('none');
  });
});
