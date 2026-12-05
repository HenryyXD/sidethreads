import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/api/client.ts';
import { errorText } from '../src/api/errors.ts';
import { setLocale, t } from '../src/i18n/index.ts';

describe('errorText', () => {
  it('traduz pelo código do servidor, no idioma da interface', () => {
    setLocale('en');
    expect(errorText(new ApiError(409, 'a coluna ainda está respondendo', 'busy'))).toBe(t('error.busy'));
    expect(errorText(new ApiError(409, 'x', 'cycle'))).toContain("can't move");
    setLocale('pt-BR');
    expect(errorText(new ApiError(409, 'x', 'cycle'))).toContain('não pode ficar');
  });

  it('sem código usa o status; rede fora do ar vira aviso próprio', () => {
    setLocale('en');
    expect(errorText(new ApiError(404, 'não encontrado'))).toBe(t('error.not_found'));
    expect(errorText(new TypeError('Failed to fetch'))).toBe(t('error.offline'));
  });
});
