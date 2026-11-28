/** O campo de pergunta registra aqui como ganhar foco (usado pela bolha de citação e atalhos). */
let focuser: (() => void) | null = null;

export function setComposerFocuser(fn: (() => void) | null) {
  focuser = fn;
}

export function focusComposer() {
  focuser?.();
}
