import { describe, expect, it } from 'vitest';
import { formatCost, formatDuration, totalInput } from '../src/details/format.ts';

describe('formatação dos detalhes (C4)', () => {
  it('duração em ms, s e min', () => {
    expect(formatDuration(850, 'en')).toBe('850 ms');
    expect(formatDuration(4750, 'pt-BR')).toBe('4,8 s');
    expect(formatDuration(125_000, 'en')).toBe('2 min 5 s');
  });

  it('custo pequeno não vira zero', () => {
    expect(formatCost(0.00069, 'en')).toBe('$0.0007');
    expect(formatCost(0.0421, 'en')).toBe('$0.042');
    expect(formatCost(1.5, 'en')).toBe('$1.50');
  });

  it('entrada total soma o cache; sem dados, null', () => {
    expect(totalInput({ inputTokens: 2, cacheReadTokens: 649, cacheWriteTokens: 3367 })).toBe(4018);
    expect(totalInput({ inputTokens: null, cacheReadTokens: null, cacheWriteTokens: null })).toBeNull();
  });
});
