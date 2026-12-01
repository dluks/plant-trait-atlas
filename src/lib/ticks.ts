/**
 * Axis ticks for the histograms. Bins are equal width on each trait's
 * transformed scale, so the x axis is labeled with round values in trait
 * units placed at their position among the bin edges.
 */

/** Round tick values covering [lo, hi], about `count` of them (as d3.ticks). */
export function niceTicks(lo: number, hi: number, count: number): number[] {
  if (!(hi > lo) || count < 1) return [lo];
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const err = raw / mag;
  const step = (err >= 7.07 ? 10 : err >= 3.16 ? 5 : err >= 1.41 ? 2 : 1) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toPrecision(12));
  return out;
}

/** Fractional bin position (0 to bins) of a value in trait units, from the bin edges. */
export function binPosition(edges: number[], v: number): number {
  const n = edges.length - 1;
  if (v <= edges[0]) return 0;
  if (v >= edges[n]) return n;
  for (let i = 0; i < n; i++) {
    if (v <= edges[i + 1]) {
      const w = edges[i + 1] - edges[i];
      return i + (w > 0 ? (v - edges[i]) / w : 0);
    }
  }
  return n;
}

/**
 * Round values in trait units to label an axis `width` px wide, at least
 * `minGap` px apart. Two candidate sets are tried, evenly spaced values and
 * powers of ten (with 2 and 5 times them), and the one giving more labels wins:
 * the first suits traits that are near linear, the second skewed ones.
 */
export function traitTicks(edges: number[], width: number, maxCount: number, minGap = 36): { value: number; at: number }[] {
  if (edges.length < 2) return [];
  const lo = edges[0];
  const hi = edges[edges.length - 1];
  const n = edges.length - 1;
  const inRange = (v: number) => v >= lo - Math.abs(lo) * 1e-9 && v <= hi + Math.abs(hi) * 1e-9;
  const linear = niceTicks(lo, hi, Math.max(2, maxCount - 1));
  const decades: number[] = [];
  const top = Math.max(Math.abs(lo), Math.abs(hi));
  const nonzero = [Math.abs(lo), Math.abs(hi)].filter((v) => v > 0);
  const bottom = Math.min(...nonzero, top);
  if (top > 0) {
    for (const m of [1, 2, 5])
      for (let k = Math.floor(Math.log10(bottom)) - 1; k <= Math.ceil(Math.log10(top)); k++) {
        const v = +(m * 10 ** k).toPrecision(6);
        for (const s of [v, -v]) if (inRange(s)) decades.push(s);
      }
  }
  if (inRange(0)) decades.unshift(0);
  const pick = (cands: number[]) => {
    const kept: { value: number; at: number }[] = [];
    for (const value of cands) {
      const at = binPosition(edges, value) / n;
      if (kept.length >= maxCount) break;
      if (kept.every((k) => Math.abs(k.at - at) * width >= minGap)) kept.push({ value, at });
    }
    return kept.sort((a, b) => a.at - b.at);
  };
  const a = pick(linear);
  const b = pick(decades);
  return b.length > a.length ? b : a;
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** A tick label: plain digits, a true minus sign, and powers of ten from 10,000 up. */
export function fmtTick(v: number): string {
  const a = Math.abs(v);
  if (a >= 10000) {
    const k = Math.log10(a);
    if (Math.abs(k - Math.round(k)) < 1e-9) return (v < 0 ? '−' : '') + '10' + [...String(Math.round(k))].map((c) => SUP[c]).join('');
    return (v < 0 ? '−' : '') + `${+(a / 1000).toPrecision(3)}k`;
  }
  return String(+v.toPrecision(6)).replace('-', '−');
}

/**
 * Ticks for a share axis from 0 that end at the first round tick at or above
 * `hi`, so the top gridline always clears the tallest bar or band.
 */
export function shareTicks(hi: number, count: number): number[] {
  const t = niceTicks(0, hi, count);
  if (t.length < 2) return [0, hi];
  const step = t[1] - t[0];
  while (t[t.length - 1] < hi * (1 - 1e-9)) t.push(+(t[t.length - 1] + step).toPrecision(12));
  return t;
}

/**
 * How bin edges in trait units are spaced: 'linear' when the bins are equal
 * width, 'log' when consecutive edges keep a constant ratio, 'other' for any
 * other transform (a power transform, for example).
 */
export function edgeScale(edges: number[]): 'linear' | 'log' | 'other' {
  if (edges.length < 3) return 'linear';
  const close = (vals: number[]) => {
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return hi - lo <= Math.abs(hi) * 0.02;
  };
  const widths = edges.slice(1).map((e, i) => e - edges[i]);
  if (close(widths)) return 'linear';
  if (edges[0] > 0 && close(edges.slice(1).map((e, i) => e / edges[i]))) return 'log';
  return 'other';
}
