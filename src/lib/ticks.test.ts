import { describe, expect, it } from 'vitest';
import { binPosition, edgeScale, fmtTick, niceTicks, shareTicks, traitTicks } from './ticks';

describe('axis ticks', () => {
  it('places a value among the bin edges', () => {
    const edges = [0, 1, 2, 4, 8];
    expect(binPosition(edges, 0)).toBe(0);
    expect(binPosition(edges, 3)).toBe(2.5);
    expect(binPosition(edges, 8)).toBe(4);
    expect(binPosition(edges, 99)).toBe(4);
  });

  it('labels a log-spaced trait with powers of ten, in order and apart', () => {
    const edges = Array.from({ length: 21 }, (_, i) => 10 ** (-2 + (i / 20) * 4));
    const t = traitTicks(edges, 300, 5);
    expect(t.map((x) => x.value)).toEqual([0.01, 0.1, 1, 10, 100]);
    for (let i = 1; i < t.length; i++) expect((t[i].at - t[i - 1].at) * 300).toBeGreaterThanOrEqual(36);
  });

  it('labels a linear trait with evenly spaced values', () => {
    const edges = Array.from({ length: 21 }, (_, i) => 0.1 + i * 0.025);
    const v = traitTicks(edges, 300, 5).map((x) => x.value);
    expect(v.length).toBeGreaterThanOrEqual(3);
    const steps = v.slice(1).map((x, i) => +(x - v[i]).toFixed(9));
    expect(new Set(steps).size).toBe(1);
  });

  it('formats ticks', () => {
    expect(niceTicks(0, 0.23, 4)).toEqual([0, 0.05, 0.1, 0.15, 0.2]);
    expect(fmtTick(-2.5)).toBe('−2.5');
    expect(fmtTick(100000)).toBe('10⁵');
  });

  it('ends the share axis at a round tick that clears the tallest value', () => {
    for (const hi of [0.031, 0.2, 0.287, 0.31, 0.5]) {
      const t = shareTicks(hi, 4);
      expect(t[0]).toBe(0);
      expect(t[t.length - 1]).toBeGreaterThanOrEqual(hi);
      expect(t[t.length - 2]).toBeLessThan(hi);
    }
  });

  it('tells log-spaced bin edges from linear and other spacings', () => {
    expect(edgeScale(Array.from({ length: 21 }, (_, i) => i * 0.5))).toBe('linear');
    expect(edgeScale(Array.from({ length: 21 }, (_, i) => 10 ** (-1 + i / 10)))).toBe('log');
    expect(edgeScale(Array.from({ length: 21 }, (_, i) => (i + 1) ** 3))).toBe('other');
  });

  it('labels negative pressures (P50 in MPa) with negative round values in order', () => {
    const edges = Array.from({ length: 21 }, (_, i) => -13.17 + 12.69 * (i / 20) ** 0.8);
    const t = traitTicks(edges, 300, 5);
    expect(t.length).toBeGreaterThanOrEqual(3);
    expect(t.every((x) => x.value < 0)).toBe(true);
    for (let i = 1; i < t.length; i++) expect(t[i].value).toBeGreaterThan(t[i - 1].value);
    expect(fmtTick(-5)).toBe('−5');
    expect(edgeScale(edges)).toBe('other');
  });
});
