import { describe, expect, it } from 'vitest';
import { estimateTokens } from '../src/tokens.ts';

describe('estimateTokens', () => {
  it('é ceil(total de caracteres / 4)', () => {
    expect(estimateTokens([])).toBe(0);
    expect(estimateTokens([{ role: 'user', text: 'abcd' }])).toBe(1);
    expect(estimateTokens([{ role: 'user', text: 'abcd' }, { role: 'assistant', text: 'e' }])).toBe(2);
  });
});
