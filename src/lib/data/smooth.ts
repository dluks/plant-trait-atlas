/**
 * A smooth curve drawn from a binned histogram, for display only.
 *
 * The smoothing works in bin-index space: bins are equal width on each
 * trait's transformed scale, so bin i spans [i, i + 1] and the histogram axis
 * is already in these units. Each bin's mass becomes a Gaussian centered on
 * the bin center, cut at the outer bin edges and rescaled so it keeps all of
 * its mass inside them. The curve is the sum of those pieces, in mass per bin
 * width, so it sits at the height of the step outline it was drawn from and
 * encloses the same area.
 *
 * The operation is linear with non-negative weights, so applying it to the
 * per-bin 5th and 95th percentiles keeps the band's lower edge below its upper
 * edge.
 */

/** Kernel width, in bin widths. */
export const SMOOTH_SIGMA = 0.6;
/** Grid points per bin at which the curve is evaluated. */
export const SMOOTH_STEPS = 8;

/** Standard normal cumulative distribution (Abramowitz and Stegun 7.1.26, error below 1.5e-7). */
function normCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + (z < 0 ? -erf : erf));
}

export interface Curve {
  /** grid positions in bin units, from 0 to the number of bins */
  x: number[];
  /** mass per bin width at each position */
  y: number[];
}

/** The smoothed curve of a histogram (masses per bin), evaluated on a grid of `steps` points per bin. */
export function smoothHistogram(p: number[], sigma = SMOOTH_SIGMA, steps = SMOOTH_STEPS): Curve {
  const n = p.length;
  const count = n * steps + 1;
  const x = Array.from({ length: count }, (_, j) => j / steps);
  const y = new Array<number>(count).fill(0);
  if (!n || !(sigma > 0)) return { x, y };
  const norm = 1 / (sigma * Math.sqrt(2 * Math.PI));
  for (let i = 0; i < n; i++) {
    const m = p[i];
    if (!(m > 0)) continue;
    const c = i + 0.5;
    // The share of this bin's kernel that falls inside [0, n].
    const inside = normCdf((n - c) / sigma) - normCdf((0 - c) / sigma);
    const k = (m * norm) / inside;
    for (let j = 0; j < count; j++) {
      const z = (x[j] - c) / sigma;
      if (z > -9 && z < 9) y[j] += k * Math.exp(-0.5 * z * z);
    }
  }
  return { x, y };
}
