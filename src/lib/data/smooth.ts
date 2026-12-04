/**
 * A smooth curve drawn from a binned histogram, for display only.
 *
 * The smoothing works in bin-index space: bins are equal width on each
 * trait's transformed scale, so bin i spans [i, i + 1] and the histogram axis
 * is already in these units. Each bin's mass becomes a Gaussian centered on
 * the bin center. The part of a Gaussian that would fall past an outer bin
 * edge is folded back inside by mirroring it at that edge, so every bin keeps
 * all of its mass and a curve does not droop at the ends of the axis. The
 * curve is the sum of those pieces, in mass per bin width, so it sits at the
 * height of the step outline it was drawn from and encloses the same area.
 *
 * The operation is linear with non-negative weights, so applying it to the
 * per-bin 5th and 95th percentiles keeps the band's lower edge below its upper
 * edge.
 */

/** Kernel width, in bin widths. */
export const SMOOTH_SIGMA = 0.6;
/** Grid points per bin at which the curve is evaluated. */
export const SMOOTH_STEPS = 8;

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
  const span = 2 * n;
  for (let i = 0; i < n; i++) {
    const m = p[i];
    if (!(m > 0)) continue;
    const c = i + 0.5;
    // The kernel and its mirror images at the edges 0 and n (reflecting
    // boundaries repeat with period 2n); one period either side is plenty.
    const centers = [-1, 0, 1].flatMap((k) => [c + k * span, -c + k * span]);
    const k = m * norm;
    for (let j = 0; j < count; j++)
      for (const mu of centers) {
        const z = (x[j] - mu) / sigma;
        if (z > -9 && z < 9) y[j] += k * Math.exp(-0.5 * z * z);
      }
  }
  return { x, y };
}
