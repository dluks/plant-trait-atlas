import { describe, expect, it } from 'vitest';
import { EDGES_M, HOOK_CELLS } from './hook-cells';

describe('poster cells', () => {
  it('hold two complete 20-bin histograms with the same mean to 0.01 m', () => {
    expect(EDGES_M).toHaveLength(21);
    for (let i = 1; i < EDGES_M.length; i++) expect(EDGES_M[i]).toBeGreaterThan(EDGES_M[i - 1]);
    for (const c of HOOK_CELLS) {
      expect(c.p).toHaveLength(20);
      expect(c.p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 4);
    }
    expect(HOOK_CELLS[0].meanM.toFixed(2)).toBe(HOOK_CELLS[1].meanM.toFixed(2));
  });
});
