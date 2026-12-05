import { t, type MessageKey } from '../i18n/index.ts';
import { ApiError } from './client.ts';

const KNOWN = new Set(['busy', 'has_children', 'root_card', 'cycle', 'same_parent', 'other_canvas', 'not_found', 'forbidden', 'invalid', 'internal']);

/** Mensagem de um erro de API no idioma da interface. O servidor manda um `code` estável; o texto dele é só o plano B. */
export function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code && KNOWN.has(e.code)) return t(`error.${e.code}` as MessageKey);
    if (e.status === 404) return t('error.not_found');
    if (e.status === 409) return t('error.busy');
    return e.message || t('error.internal');
  }
  if (e instanceof TypeError) return t('error.offline'); // fetch sem resposta: servidor fora do ar
  return e instanceof Error && e.message ? e.message : t('error.internal');
}
