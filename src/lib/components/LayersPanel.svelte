<script lang="ts">
  import { DATA_URL, selectAndShow, showTraitLayer, source, tiles, ui, unitOf, view } from '#lib/app.svelte.ts';
  import { tileLayerId } from '#lib/data/tiles.ts';
  import { BIOME_COLORS, BIOMES } from '#lib/data/biomes.ts';
  import { GROUPS, TRAITS } from '#lib/data/traits.ts';
  import { isRegionLayer, type Layer } from '#lib/selection.ts';

  let { oncollapse, compact = false }: { oncollapse?: () => void; compact?: boolean } = $props();
  // Phones keep the expert layers one tap away, unless one of them is showing.
  let moreOpen = $state(false);
  $effect(() => {
    if (DERIVED.some(([id]) => id === view.layer)) moreOpen = true;
  });

  const DERIVED: [Layer, string][] = [
    ['pca', 'PCA (PC1 × PC2)'],
    ['raoq', "Rao's Q"],
    ['fdis', 'Functional dispersion (FDis)'],
    ['cv', 'CV quality (fold disagreement)'],
    ['aoa', 'Area of applicability (AOA)']
  ];
  const LABEL: Record<string, string> = { raoq: "Rao's Q", fdis: 'Functional dispersion (FDis)', cv: 'CV quality: fold disagreement' };
  // The CV layer appears once the data store carries its tiles (stores built before it have none).
  const shownDerived = $derived(DERIVED.filter(([id]) => id !== 'cv' || source.preview || tiles.index?.layers.some((l) => l.id === 'cv')));

  // A legend hover never outlives a layer switch (the list unmounts without a mouseleave).
  $effect(() => {
    void view.layer;
    ui.legendBiome = '';
  });

  const traitLabel = (id: string) => {
    const t = TRAITS.find((x) => x.id === id);
    const u = unitOf(id);
    return `${t?.name ?? id}${u ? ` (${u})` : ''}`;
  };

  // The legend of the active data layer, from tiles.json (absent on the preview build).
  const legend = $derived(tiles.index?.layers.find((l) => l.id === tileLayerId(view.layer, view.layerTrait)));
  const gradient = (colors: string[]) => `linear-gradient(to right, ${colors.join(', ')})`;
  const maskNote = (mask?: string) =>
    mask?.startsWith('aoa_hydraulic') ? 'Outside the hydraulic area of applicability' : mask?.startsWith('aoa') ? 'Outside the area of applicability' : 'No value';
  // Axis names as used in the paper. They take precedence over tiles.json, which is rewritten only when the tiles are rendered.
  const PC_NAME: Record<number, string> = { 1: 'plant size', 2: 'water-use strategy' };
  const axisName = (a: { pc: number; name: string }) => PC_NAME[a.pc] ?? a.name.toLowerCase();
  // The bivariate key of the preview, low to high along PC1 (columns) and PC2 (rows from the bottom).
  const BIV = ['#e8e8e8', '#ace4e4', '#5ac8c8', '#dfb0d6', '#a5add3', '#5698b9', '#be64ac', '#8c62aa', '#3b4994'];
</script>

<div class="p-head">
  <h2>Layers</h2>
  {#if oncollapse}
    <button class="x-btn-icon collapse" type="button" aria-label="Collapse layers panel" onclick={oncollapse}>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 5l-5 5 5 5" /></svg>
    </button>
  {/if}
</div>

<div class="p-sec" role="radiogroup" aria-label="Map layer">
  <h3>Regions</h3>
  <label class="radio"><input type="radio" name="layer" value="biome" bind:group={view.layer} />Biomes<span class="cnt">14</span></label>
  <label class="radio"><input type="radio" name="layer" value="ecoregion" bind:group={view.layer} />Ecoregions<span class="cnt">825</span></label>
  <h3 class="gap">Trait maps</h3>
  <label class="radio"><input type="radio" name="layer" value="trait" bind:group={view.layer} />Single-trait mean<span class="cnt">{TRAITS.length}</span></label>
  <div class="sel-wrap" class:dim={view.layer !== 'trait'}>
    <label class="sr-only" for="traitSel">Trait</label>
    <select class="x-select" id="traitSel" value={view.layerTrait} onchange={(e) => showTraitLayer(e.currentTarget.value)}>
      {#each GROUPS as g (g)}
        <optgroup label={g}>
          {#each TRAITS.filter((t) => t.group === g) as t (t.id)}<option value={t.id}>{traitLabel(t.id)}</option>{/each}
        </optgroup>
      {/each}
    </select>
  </div>
  {#if compact}
    <details class="more" bind:open={moreOpen}>
      <summary>More layers: PCA, diversity, CV quality, AOA</summary>
      {#each shownDerived as [id, name] (id)}
        <label class="radio"><input type="radio" name="layer" value={id} bind:group={view.layer} />{name}</label>
      {/each}
    </details>
  {:else}
    <h3 class="gap">Derived</h3>
    {#each shownDerived as [id, name] (id)}
      <label class="radio"><input type="radio" name="layer" value={id} bind:group={view.layer} />{name}</label>
    {/each}
  {/if}
</div>

<div class="p-sec" aria-live="polite">
  {#if isRegionLayer(view.layer)}
    <h3>{view.layer === 'biome' ? 'Biomes' : 'Ecoregions, colored by biome'}</h3>
    <ul class="legend-list">
      {#each BIOMES as name, i (name)}
        {@const id = String(i + 1)}
        <li>
          <button
            type="button"
            onmouseenter={() => (ui.legendBiome = id)}
            onmouseleave={() => (ui.legendBiome = '')}
            onfocus={() => (ui.legendBiome = id)}
            onblur={() => (ui.legendBiome = '')}
            onclick={() => selectAndShow({ kind: 'region', scheme: 'biome', id, name })}
            aria-label="Select {name}"
          ><span class="sw" style="background: {BIOME_COLORS[i]}"></span>{name}</button>
        </li>
      {/each}
    </ul>
  {:else if legend?.type === 'continuous'}
    {@const cv = legend.id === 'cv'}
    {@const unit = legend.trait ? unitOf(legend.trait) : cv ? '' : (legend.units ?? '')}
    <h3>{legend.trait ? `${TRAITS.find((t) => t.id === legend.trait)?.name ?? legend.trait}, mean` : cv ? LABEL.cv : (legend.title ?? LABEL[view.layer] ?? '')}{unit ? ` (${unit})` : ''}</h3>
    <div class="ramp" style="background: {gradient(legend.colors)}"></div>
    <div class="ticks">
      {#each legend.ticks as t (t.value)}
        {@const at = ((t.value - legend.vmin) / (legend.vmax - legend.vmin)) * 100}
        <span style="left: {at}%; transform: translateX({at <= 0 ? 0 : at >= 100 ? -100 : -50}%)">{t.label}</span>
      {/each}
    </div>
    <ul class="legend-list mask"><li><span class="row"><span class="sw gray"></span>{maskNote(legend.mask)}</span></li></ul>
    {#if cv}
      <p class="leg-note">How much the 12 cross-validation fold models differ from their average (earth mover's distance, as a fraction of each trait's range, averaged over traits). Lower means the models agree.</p>
    {/if}
  {:else if legend?.type === 'bivariate'}
    <h3>PCA, bivariate</h3>
    <svg viewBox="0 -14 240 124" width="240" class="biv" aria-hidden="true">
      <image href="{DATA_URL}/tiles/{legend.key}" x="64" y="8" width="66" height="66" preserveAspectRatio="none" />
      <text x="64" y="88">Low</text><text x="130" y="88" text-anchor="end">High</text>
      <text x="97" y="104" text-anchor="middle" class="ax">PC{legend.x_axis.pc} ({axisName(legend.x_axis)})</text>
      <text x="58" y="19" text-anchor="end">High</text><text x="58" y="74" text-anchor="end">Low</text>
      <text transform="translate(9,41) rotate(-90)" text-anchor="middle" class="ax"><tspan x="0">PC{legend.y_axis.pc}</tspan><tspan x="0" dy="13">({axisName(legend.y_axis)})</tspan></text>
    </svg>
    <ul class="legend-list mask"><li><span class="row"><span class="sw gray"></span>{maskNote(legend.mask)}</span></li></ul>
  {:else if legend?.type === 'categorical'}
    <h3>{legend.title ?? 'Area of applicability'}</h3>
    <ul class="legend-list">
      {#each legend.classes as c (c.code)}<li><span class="row"><span class="sw" style="background: {c.color}"></span>{c.label}</span></li>{/each}
    </ul>
  {:else if view.layer === 'pca'}
    <h3>PCA, bivariate</h3>
    <svg viewBox="0 -14 240 124" width="240" class="biv" aria-hidden="true">
      {#each [0, 1, 2] as r (r)}
        {#each [0, 1, 2] as c (c)}<rect x={64 + c * 22} y={8 + (2 - r) * 22} width="22" height="22" fill={BIV[r * 3 + c]} />{/each}
      {/each}
      <text x="64" y="88">Low</text><text x="130" y="88" text-anchor="end">High</text>
      <text x="97" y="104" text-anchor="middle" class="ax">PC1 ({PC_NAME[1]})</text>
      <text x="58" y="19" text-anchor="end">High</text><text x="58" y="74" text-anchor="end">Low</text>
      <text transform="translate(9,41) rotate(-90)" text-anchor="middle" class="ax"><tspan x="0">PC2</tspan><tspan x="0" dy="13">({PC_NAME[2]})</tspan></text>
    </svg>
    {#if source.preview}<p class="leg-note">The map layer loads with the data; this build shows land only.</p>{/if}
  {:else}
    <h3>{view.layer === 'trait' ? `${traitLabel(view.layerTrait)}, mean` : view.layer === 'aoa' ? 'Area of applicability' : LABEL[view.layer]}</h3>
    <p class="leg-note">{source.preview ? 'The map layer loads with the data; this build shows land only.' : 'Loading the map layer.'}</p>
  {/if}
</div>

<p class="x-foot">
  {source.preview ? 'Synthetic histograms for review. ' : ''}10 km preview; full 1 km data on publication. Regions source: Olson et al. (2001).
</p>

<style>
  .more { margin-top: 12px; }
  .more summary { min-height: 44px; display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 14px; font-weight: 500; color: var(--x-accent); list-style: none; }
  .more summary::-webkit-details-marker { display: none; }
  .more summary::before { content: ''; width: 7px; height: 7px; border-right: 1.8px solid currentColor; border-bottom: 1.8px solid currentColor; transform: rotate(-45deg); margin: 0 6px 0 2px; transition: transform 150ms; }
  .more[open] summary::before { transform: rotate(45deg); }
  .gap { margin-top: 16px !important; }
  .sel-wrap { margin: 8px 0 4px 26px; }
  .sel-wrap.dim { opacity: 0.7; }
  .legend-list { list-style: none; margin: 0; padding: 0; }
  .legend-list button, .legend-list .row { display: flex; align-items: center; gap: 10px; width: calc(100% + 12px); padding: 3px 6px; margin: 0 -6px; border: 0; border-radius: 4px; background: none; font: inherit; font-size: 13px; line-height: 1.45; color: var(--x-text); text-align: left; }
  .legend-list button { cursor: pointer; }
  .legend-list button:hover, .legend-list button:focus-visible { background: var(--x-panel-2); }
  .legend-list.mask { margin-top: 8px; }
  .sw { width: 14px; height: 14px; border-radius: 3px; flex: none; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12); }
  .sw.gray { background: #bdbdbd; }
  .ramp { height: 12px; border-radius: 2px; margin: 4px 0 0; }
  .ticks { position: relative; height: 20px; font-size: 11px; color: var(--x-text-3); margin-top: 4px; }
  .ticks span { position: absolute; white-space: nowrap; }
  .biv { max-width: 100%; height: auto; display: block; }
  .biv text { font-size: 11px; fill: #5f6a74; font-family: inherit; }
  .biv text.ax { fill: #47525c; }
  .leg-note { font-size: 13px; color: var(--x-text-2); margin: 8px 0 0; }
  .x-foot { margin: auto 0 0; padding: 12px 16px; font-size: 12px; color: var(--x-text-3); border-top: 1px solid var(--x-line); }
</style>
