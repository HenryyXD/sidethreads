/**
 * Ponte entre atalhos (fora do React Flow) e a câmera do canvas.
 * Só é chamada por ação do usuário; nunca em resposta a dados.
 */
type Revealer = (cardId: string) => void;
let revealer: Revealer | null = null;

export function setRevealer(fn: Revealer | null) {
  revealer = fn;
}

/** Move a câmera só se o card estiver fora da tela. */
export function revealCard(cardId: string) {
  revealer?.(cardId);
}
