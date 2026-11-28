export type Shortcut = 'branch' | 'prev' | 'next' | 'toAnchor' | 'toBranch' | 'search' | 'focusComposer' | 'send' | 'stop' | 'escape';

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/**
 * Traduz uma tecla em ação. Atalhos de uma tecla só valem fora de campos de texto;
 * Ctrl/⌘+K, Ctrl/⌘+Enter e Esc valem em qualquer lugar.
 */
export function matchShortcut(e: KeyLike, focusedInInput: boolean): Shortcut | null {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.altKey && e.key.toLowerCase() === 'k') return 'search';
  if (mod && e.key === 'Enter') return 'send';
  if (e.key === 'Escape') return 'escape';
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
