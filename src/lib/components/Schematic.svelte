<script lang="ts">
  /**
   * The schematic on the study page: two hypothetical communities with the
   * same mean plant height and different distributions. Hypothetical values,
   * drawn from two closed-form curves.
   */
  let { kind }: { kind: 'uniform' | 'mixed' } = $props();

  const gauss = (x: number, m: number, s: number) => Math.exp(-0.5 * ((x - m) / s) ** 2);
  function shares(k: 'uniform' | 'mixed') {
    const v = Array.from({ length: 24 }, (_, i) => {
      const c = i + 0.5;
      return k === 'uniform' ? gauss(c, 12, 1.5) : 0.5 * gauss(c, 4.5, 1.2) + 0.5 * gauss(c, 19.5, 1.5);
    });
    const z = v.reduce((a, b) => a + b, 0);
    return v.map((x) => x / z);
  }
  const ymax = Math.max(...shares('uniform'), ...shares('mixed')) * 1.12;

  const W = 340;
  const H = 190;
  const m = { l: 24, r: 8, t: 22, b: 40 };
  const x = (v: number) => m.l + (v / 24) * (W - m.l - m.r);
  const y = (v: number) => H - m.b - (v / ymax) * (H - m.b - m.t);
  const bars = $derived.by(() => {
    const vals = shares(kind);
    let d = `M${x(0)},${y(0)}`;
    vals.forEach((v, i) => (d += `L${x(i)},${y(v)}L${x(i + 1)},${y(v)}`));
    return d + `L${x(24)},${y(0)}Z`;
  });
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label={kind === 'uniform' ? 'Schematic histogram: plant heights clustered near 12 meters' : 'Schematic histogram: shrubs near 4.5 meters and canopy trees near 19.5 meters'}>
  <path d={bars} class="bars" />
  <line x1={x(0)} x2={x(24)} y1={y(0)} y2={y(0)} class="axis" />
  <line x1={m.l} x2={m.l} y1={y(0)} y2={m.t - 4} class="axis" />
  {#each [0, 6, 12, 18, 24] as t (t)}
    <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(0) + 4} class="axis" />
    <text x={x(t)} y={y(0) + 17} text-anchor="middle">{t}</text>
  {/each}
  <text x={(m.l + W - m.r) / 2} y={H - 4} text-anchor="middle">Plant height (m)</text>
  <text transform="translate(12,{(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">Share of plants</text>
  <line x1={x(12)} x2={x(12)} y1={y(0)} y2={m.t - 2} class="mean" />
  <text x={x(12) + 6} y={m.t + 4}>Mean 12 m</text>
</svg>

<style>
  svg { width: 100%; height: auto; display: block; }
  .bars { fill: var(--fig-fill); stroke: var(--fig-line); stroke-width: 1.2; stroke-linejoin: round; }
  .axis { stroke: var(--fig-axis); }
  .mean { stroke: var(--text); stroke-width: 1.2; stroke-dasharray: 4 3; }
  text { font-size: 12px; fill: var(--text); font-family: inherit; }
</style>
