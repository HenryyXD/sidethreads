import { describe, expect, it } from 'vitest';
import { matchShortcut } from '../src/keyboard/shortcuts.ts';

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
    expect(matchShortcut(k('Enter'), true)).toBeNull();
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
