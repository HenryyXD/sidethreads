import type { ConfirmRequest } from './ConfirmDialog.tsx';

/** Ponte para pedir confirmação de dentro do canvas (os cards não recebem props do App). */
let opener: ((r: ConfirmRequest) => void) | null = null;

export function setConfirmOpener(fn: ((r: ConfirmRequest) => void) | null) {
  opener = fn;
}

export function askConfirm(r: ConfirmRequest) {
  opener?.(r);
}
