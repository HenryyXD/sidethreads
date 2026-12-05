export type Shortcut = 'branch' | 'prev' | 'next' | 'toAnchor' | 'toBranch' | 'search' | 'focusComposer' | 'send' | 'stop' | 'escape';

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  /** Teclado de IME (japonês, chinês...) confirmando uma palavra: o Enter é dele. */
  isComposing?: boolean;
}

/**
 * Traduz uma tecla em ação. Atalhos de uma tecla só valem fora de campos de texto;
 * Ctrl/⌘+K, Ctrl/⌘+Enter e Esc valem em qualquer lugar. Enter sozinho em campo de texto (`inTextField`) também é 'send'
 * (Shift+Enter quebra a linha); quem recebe a ação confere se o foco é mesmo o campo de pergunta.
 */
export function matchShortcut(e: KeyLike, focusedInInput: boolean, inTextField = false): Shortcut | null {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.altKey && e.key.toLowerCase() === 'k') return 'search';
  if (mod && e.key === 'Enter') return 'send';
  if (e.key === 'Escape') return 'escape';
  if (e.key === 'Enter' && inTextField && !e.shiftKey && !e.altKey && !mod && !e.isComposing) return 'send';
  if (focusedInInput || mod || e.altKey) return null;

  switch (e.key) {
    case 'b':
    case 'B':
      return 'branch';
    case 'ArrowUp':
      return 'prev';
    case 'ArrowDown':
      return 'next';
    case 'ArrowLeft':
      return 'toAnchor';
    case 'ArrowRight':
      return 'toBranch';
    case '.':
      return 'stop';
    case '/':
    case 'Enter':
      return 'focusComposer';
    default:
      return null;
  }
}

/** O que tem o foco: decide se os atalhos de uma tecla podem valer. */
export type FocusContext = 'dialog' | 'typing' | 'control' | 'none';

interface ElementLike {
  tagName: string;
  isContentEditable: boolean;
  matches(sel: string): boolean;
  closest(sel: string): unknown;
}

const CONTROL = 'button, a[href], summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="checkbox"], [role="switch"], [role="option"]';

/**
 * Num diálogo aberto nenhum atalho vale (ele cuida das próprias teclas). Em campo de texto ou num
 * controle (botão, link, summary…) só valem os atalhos com modificador e o Esc, porque Enter, espaço
 * e setas já fazem algo ali.
 */
export function focusContext(el: ElementLike | null): FocusContext {
  if (!el) return 'none';
  if (el.closest('dialog[open], [role="dialog"], [aria-modal="true"]')) return 'dialog';
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.isContentEditable) return 'typing';
  if (el.matches(CONTROL)) return 'control';
  return 'none';
}
