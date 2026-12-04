import { describe, expect, it } from 'vitest';
import { smoothHistogram, SMOOTH_STEPS } from './smooth';

/** Trapezoid area under a curve. */
const area = ({ x, y }: { x: number[]; y: number[] }) => {
  let a = 0;
  for (let j = 1; j < x.length; j++) a += 0.5 * (y[j] + y[j - 1]) * (x[j] - x[j - 1]);
  return a;
};
const spike = (n: number, i: number, m = 1) => Array.from({ length: n }, (_, k) => (k === i ? m : 0));

describe('histogram smoothing', () => {
  it('keeps the area of the histogram', () => {
    const p = [0.01, 0.02, 0.05, 0.1, 0.16, 0.2, 0.16, 0.1, 0.06, 0.04, 0.03, 0.02, 0.02, 0.01, 0.01, 0.005, 0.005, 0, 0, 0];
    const total = p.reduce((a, b) => a + b, 0);
    expect(area(smoothHistogram(p))).toBeCloseTo(total, 3);
    expect(area(smoothHistogram(p.map((v) => v * 40)))).toBeCloseTo(total * 40, 2);
  });

  it('is never negative and spans exactly the bins', () => {
    const c = smoothHistogram([0, 0.5, 0, 0, 0.3, 0, 0, 0, 0, 0.2]);
    expect(c.y.every((v) => v >= 0)).toBe(true);
    expect(c.x[0]).toBe(0);
    expect(c.x.at(-1)).toBe(10);
    expect(c.x).toHaveLength(10 * SMOOTH_STEPS + 1);
  });

  it('turns a single-bin spike into a symmetric bump on the bin center', () => {
    const { x, y } = smoothHistogram(spike(20, 10));
    const mid = x.indexOf(10.5);
    expect(Math.max(...y)).toBe(y[mid]);
    for (let d = 1; d <= 3 * SMOOTH_STEPS; d++) expect(y[mid + d]).toBeCloseTo(y[mid - d], 10);
  });

  it('keeps a flat histogram flat, edges included', () => {
    const { y } = smoothHistogram(Array(20).fill(0.05));
    for (const v of y) expect(Math.abs(v - 0.05)).toBeLessThan(0.0005);
  });

  it('folds an edge bin back inside the axis, at about its own level', () => {
    const c = smoothHistogram(spike(20, 0, 0.4));
    expect(area(c)).toBeCloseTo(0.4, 3);
    expect(c.y[0]).toBeGreaterThan(0.9 * 0.4);
    expect(c.y[4 * SMOOTH_STEPS]).toBeLessThan(1e-4);
  });

  it('keeps a band lower edge below its upper edge', () => {
    const lo = [0, 0.02, 0.05, 0.1, 0.12, 0.08, 0.03, 0, 0, 0];
    const hi = lo.map((v, i) => v + 0.01 + (i % 3) * 0.02);
    const a = smoothHistogram(lo).y;
    const b = smoothHistogram(hi).y;
    expect(a.every((v, j) => v <= b[j])).toBe(true);
  });

  it('gives a flat zero curve for an empty histogram', () => {
    expect(smoothHistogram(Array(20).fill(0)).y.every((v) => v === 0)).toBe(true);
  });
});
