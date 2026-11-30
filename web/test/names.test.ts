import { describe, expect, it } from 'vitest';
import { resolveName } from '../src/components/names.ts';

describe('resolveName (F2)', () => {
  it('criar: usa o que foi digitado, ou o padrão se vazio; Esc cancela', () => {
    expect(resolveName('  Física  ', 'Novo canvas', 'create')).toBe('Física');
    expect(resolveName('Novo canvas', 'Novo canvas', 'create')).toBe('Novo canvas');
    expect(resolveName('   ', 'Novo canvas', 'create')).toBe('Novo canvas');
    expect(resolveName(null, 'Novo canvas', 'create')).toBeNull();
  });

  it('renomear: só devolve nome novo e diferente', () => {
    expect(resolveName('B', 'A', 'rename')).toBe('B');
    expect(resolveName('A', 'A', 'rename')).toBeNull();
    expect(resolveName('', 'A', 'rename')).toBeNull();
    expect(resolveName(null, 'A', 'rename')).toBeNull();
  });
});
