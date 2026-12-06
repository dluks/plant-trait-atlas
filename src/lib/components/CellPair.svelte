<script lang="ts">
  /**
   * The home page figure: predicted plant height in one 1 km cell, drawn as
   * in the Explorer (equal-width bins on the transformed scale, tick labels in
   * meters, bins filled with the smoothed curve on top) with a dashed line at
   * the mean. `ytop` is shared by both panels so their heights compare.
   */
  import { EDGES_M, type HookCell } from '#lib/data/hook-cells.ts';
  import { smoothHistogram } from '#lib/data/smooth.ts';
  import { binPosition, fmtTick } from '#lib/ticks.ts';

  let { cell, yticks }: { cell: HookCell; yticks: number[] } = $props();

  const W = 340;
  const H = 210;
  const m = { l: 44, r: 10, t: 22, b: 40 };
  const n = EDGES_M.length - 1;
  const ytop = $derived(yticks[yticks.length - 1]);
  const x = (b: number) => m.l + (b / n) * (W - m.l - m.r);
  const y = (v: number) => H - m.b - (v / ytop) * (H - m.b - m.t);
  const XT = [0.1, 1, 10, 30];

  const bars = $derived.by(() => {
    let d = `M${x(0)},${y(0)}`;
    cell.p.forEach((v, i) => (d += `L${x(i)},${y(v)}L${x(i + 1)},${y(v)}`));
    return d + `L${x(n)},${y(0)}Z`;
  });
  const curve = $derived.by(() => {
    const c = smoothHistogram(cell.p);
    return c.x.map((b, j) => `${j ? 'L' : 'M'}${x(b).toFixed(1)},${y(c.y[j]).toFixed(1)}`).join('');
  });
  const meanX = $derived(x(binPosition(EDGES_M, cell.meanM)));
</script>

<svg viewBox="0 0 {W} {H}" aria-hidden="true">
  {#each yticks as v, i (v)}
    {#if v > 0}<line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} class="grid" />{/if}
    <text x={m.l - 6} y={y(v) + 4} text-anchor="end">{Math.round(v * 100)}{i === yticks.length - 1 ? '%' : ''}</text>
  {/each}
  <path d={bars} class="bars" />
  <path d={curve} class="curve" />
  <line x1={m.l} x2={W - m.r} y1={y(0)} y2={y(0)} class="axis" />
  {#each XT as t (t)}
    {@const tx = x(binPosition(EDGES_M, t))}
    <line x1={tx} x2={tx} y1={y(0)} y2={y(0) + 4} class="axis" />
    <text x={tx} y={y(0) + 17} text-anchor="middle">{fmtTick(t)}</text>
  {/each}
  <text x={(m.l + W - m.r) / 2} y={H - 4} text-anchor="middle" class="ax">Plant height (m)</text>
  <text transform="translate(12,{(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle" class="ax">Share of community</text>
  <line x1={meanX} x2={meanX} y1={y(0)} y2={m.t - 6} class="mean" />
  <text x={meanX - 6} y={m.t - 9} text-anchor="end">Mean {cell.meanM.toFixed(2)} m</text>
</svg>

<style>
  svg { width: 100%; height: auto; display: block; overflow: visible; }
  .bars { fill: var(--fig-fill); opacity: 0.55; }
  .curve { fill: none; stroke: var(--fig-line); stroke-width: 2; stroke-linejoin: round; }
  .grid { stroke: var(--rule); }
  .axis { stroke: var(--fig-axis); }
  .mean { stroke: var(--text); stroke-width: 1.2; stroke-dasharray: 4 3; }
  text { font-size: 12px; fill: var(--text-2); font-family: inherit; font-variant-numeric: tabular-nums; }
  .ax { fill: var(--text-2); }
</style>
