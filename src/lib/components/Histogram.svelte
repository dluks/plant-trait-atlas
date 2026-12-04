<script lang="ts" module>
  export interface Series {
    p: number[];
    color: string;
    dash?: string | null;
    /** per-bin 5th and 95th percentiles across cells, drawn as a band when `band` is set */
    lo?: number[];
    hi?: number[];
    band?: boolean;
  }
</script>

<script lang="ts">
  /**
   * A 20-bin histogram on the transformed scale (equal-width bins): a line per
   * series, an optional 5 to 95% band, the global distribution as a dotted gray
   * line, the share of the community on y and trait units on x. With `smooth`
   * the lines are curves smoothed from the bins (see smooth.ts) at the same
   * height scale; without it, step outlines of the bins.
   */
  import { smoothHistogram } from '#lib/data/smooth.ts';
  import { GLOBAL_COLOR } from '#lib/selection.ts';
  import { edgeScale, fmtTick, shareTicks, traitTicks } from '#lib/ticks.ts';

  let {
    series,
    reference = null,
    edges,
    width,
    height,
    mini = false,
    smooth = false,
    axisLabel = '',
    label = ''
  }: {
    series: Series[];
    reference?: number[] | null;
    edges: number[];
    width: number;
    height: number;
    mini?: boolean;
    smooth?: boolean;
    axisLabel?: string;
    label?: string;
  } = $props();

  const m = $derived(mini ? { l: 30, r: 6, t: 6, b: 18 } : { l: 56, r: 10, t: 10, b: 42 });
  const fs = $derived(mini ? 11 : 12);
  const ref = $derived(reference?.length === 20 ? reference : null);
  // The y axis covers both styles, so it stays put when the style changes.
  const peak = (v: number[]) => Math.max(...v, ...smoothHistogram(v).y);
  const ymax = $derived(
    Math.max(
      1e-6,
      ...(ref ? [peak(ref)] : []),
      ...series.map((s) => peak(s.band && s.hi ? s.hi.map((h, i) => Math.max(h, s.p[i])) : s.p))
    )
  );
  const yt = $derived(shareTicks(ymax, mini ? 3 : 4));
  const ytop = $derived(yt[yt.length - 1]);
  const scaleNote = $derived({ linear: '', log: ', log scale', other: ', transformed scale' }[edgeScale(edges)]);
  const x = (b: number) => m.l + (b / 20) * (width - m.l - m.r);
  const y = (v: number) => height - m.b - (v / ytop) * (height - m.b - m.t);
  const xt = $derived(traitTicks(edges, width - m.l - m.r, mini ? 3 : 5, mini ? 30 : 40));

  function curve(p: number[]) {
    const c = smoothHistogram(p);
    return c.x.map((b, j) => `${j ? 'L' : 'M'}${x(b).toFixed(1)},${y(c.y[j]).toFixed(1)}`).join('');
  }
  function curveBand(lo: number[], hi: number[]) {
    const a = smoothHistogram(hi);
    const b = smoothHistogram(lo);
    let d = a.x.map((v, j) => `${j ? 'L' : 'M'}${x(v).toFixed(1)},${y(a.y[j]).toFixed(1)}`).join('');
    for (let j = b.x.length - 1; j >= 0; j--) d += `L${x(b.x[j]).toFixed(1)},${y(b.y[j]).toFixed(1)}`;
    return d + 'Z';
  }
  const line = (p: number[]) => (smooth ? curve(p) : step(p));
  function step(p: number[]) {
    let d = `M${x(0)},${y(p[0])}`;
    for (let i = 0; i < 20; i++) {
      if (i > 0) d += `L${x(i)},${y(p[i])}`;
      d += `L${x(i + 1)},${y(p[i])}`;
    }
    return d;
  }
  function band(lo: number[], hi: number[]) {
    let d = `M${x(0)},${y(hi[0])}`;
    for (let i = 0; i < 20; i++) {
      if (i > 0) d += `L${x(i)},${y(hi[i])}`;
      d += `L${x(i + 1)},${y(hi[i])}`;
    }
    for (let i = 19; i >= 0; i--) d += `L${x(i + 1)},${y(lo[i])}L${x(i)},${y(lo[i])}`;
    return d + 'Z';
  }
  const pct = (v: number, last: boolean) => `${+(v * 100).toPrecision(3)}${last ? '%' : ''}`;
</script>

{#if width > 0}
  <svg
    class="chart"
    viewBox="0 0 {width} {height}"
    {width}
    {height}
    role={label ? 'img' : undefined}
    aria-label={label || undefined}
    aria-hidden={label ? undefined : 'true'}
  >
    {#each yt as v, i (v)}
      {#if v > 0}<line x1={m.l} x2={width - m.r} y1={y(v)} y2={y(v)} stroke="#edf0f2" />{/if}
      <text x={m.l - 6} y={y(v) + 4} text-anchor="end" font-size={fs} fill="#5f6a74">{pct(v, i === yt.length - 1)}</text>
    {/each}
    {#each series as s, i (i)}
      {#if s.band && s.lo && s.hi}<path d={smooth ? curveBand(s.lo, s.hi) : band(s.lo, s.hi)} fill={s.color} opacity="0.2" />{/if}
    {/each}
    {#if ref}
      <path d={line(ref)} fill="none" stroke={GLOBAL_COLOR} stroke-width="1.2" stroke-dasharray="2 2.5" />
    {/if}
    {#each series as s, i (i)}
      <path
        d={line(s.p)}
        fill="none"
        stroke={s.color}
        stroke-width={mini ? 1.5 : 2}
        stroke-linejoin="round"
        stroke-dasharray={s.dash ?? undefined}
      />
    {/each}
    <line x1={m.l} x2={width - m.r} y1={y(0)} y2={y(0)} stroke="#9aa4ad" />
    {#each xt as t (t.value)}
      <line x1={x(t.at * 20)} x2={x(t.at * 20)} y1={y(0)} y2={y(0) + 4} stroke="#9aa4ad" />
      <text x={x(t.at * 20)} y={y(0) + (mini ? 15 : 17)} text-anchor="middle" font-size={fs} fill="#5f6a74">{fmtTick(t.value)}</text>
    {/each}
    {#if !mini}
      <text x={(m.l + width - m.r) / 2} y={height - 6} text-anchor="middle" font-size="12" fill="#47525c">{axisLabel}{axisLabel ? scaleNote : ''}</text>
      <text transform="translate(14,{(m.t + height - m.b) / 2}) rotate(-90)" text-anchor="middle" font-size="12" fill="#47525c">Share of community</text>
    {/if}
  </svg>
{/if}

<style>
  .chart { display: block; overflow: visible; max-width: none; }
  .chart text { font-family: 'IBM Plex Sans', system-ui, sans-serif; font-variant-numeric: tabular-nums; }
</style>
