<script lang="ts">
  import { tick } from 'svelte';
  import { colorOf, dashOf, focusTrait, openTrait, pin, pinIndex, select, selectAndShow, source, status, togglePin, ui, unitOf, view } from '#lib/app.svelte.ts';
  import { BIOMES } from '#lib/data/biomes.ts';
  import { summarise } from '#lib/data/histogram.ts';
  import type { CellResult, RegionResult } from '#lib/data/source.ts';
  import { GROUPS, TRAITS } from '#lib/data/traits.ts';
  import { fmt, isCell, load, title, type Loaded } from '#lib/load.ts';
  import { GLOBAL_COLOR, MAX_PINS, ROLE_LABEL, selectionKey, type Role } from '#lib/selection.ts';
  import Histogram, { type Series } from './Histogram.svelte';
  import ChartToggle from './ChartToggle.svelte';
  import LineKey from './LineKey.svelte';
  import LoadingChart from './LoadingChart.svelte';

  let { oncollapse, compact = false }: { oncollapse?: () => void; compact?: boolean } = $props();

  // Phones: one line naming the place above the chart, and arrows to step through the traits.
  const place = $derived.by(() => {
    const cell = ui.rows.find((r) => r.role === 'cell');
    const eco = ui.rows.find((r) => r.role === 'ecoregion');
    const first = ui.rows[0];
    if (!first) return { name: '', sub: '' };
    if (cell) return { name: eco ? title(eco.sel) : title(cell.sel), sub: eco ? title(cell.sel) : '' };
    return { name: title(first.sel), sub: ROLE_LABEL[first.role] };
  });
  function stepTrait(d: 1 | -1) {
    const i = TRAITS.findIndex((t) => t.id === focus);
    openTrait(TRAITS[(i + d + TRAITS.length) % TRAITS.length].id);
  }

  // Histograms of every row, by selection key (undefined while loading, null for no data).
  const data: Record<string, Loaded | null | undefined> = $state({});
  $effect(() => {
    for (const r of ui.rows) {
      const k = selectionKey(r.sel);
      if (k in data) continue;
      data[k] = undefined;
      load(r.sel).then(
        (d) => (data[k] = d),
        () => (data[k] = null)
      );
    }
  });
  const dataOf = (r: { sel: Parameters<typeof selectionKey>[0] }) => data[selectionKey(r.sel)];
  const loadingRows = $derived(ui.rows.filter((r) => dataOf(r) === undefined));

  const full = $derived(view.pins.length >= MAX_PINS);
  const focus = $derived(focusTrait());
  const focusMeta = $derived(TRAITS.find((t) => t.id === focus) ?? TRAITS[0]);
  // The row whose 5 to 95% band the large chart shows: the one under the pointer, else the widest region.
  let hoverRole = $state<Role | null>(null);
  const regionRoles = $derived(ui.rows.filter((r) => r.role !== 'cell').map((r) => r.role));
  const bandRole = $derived(hoverRole && hoverRole !== 'cell' ? hoverRole : (regionRoles.at(-1) ?? null));

  const order: Role[] = ['biome', 'ecoregion', 'cell'];
  const drawOrder = $derived([...ui.rows].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)));
  function seriesFor(id: string, band: Role | null): Series[] {
    return drawOrder.flatMap((r) => {
      const t = dataOf(r)?.traits[id];
      if (!t) return [];
      const lo = 'p05' in t ? (t.p05 as number[]) : undefined;
      const hi = 'p95' in t ? (t.p95 as number[]) : undefined;
      return [{ p: t.p, lo, hi, color: colorOf(r.sel), dash: dashOf(r.sel), band: r.role === band }];
    });
  }

  const cellData = $derived.by(() => {
    const r = ui.rows.find((x) => x.role === 'cell');
    const d = r && dataOf(r);
    return d && isCell(d) ? d : null;
  });
  // A 10 km cell combines up to 100 cells of the 1 km map, so it can lie partly inside the AOA.
  const aoaText = (share: number) => (share >= 100 ? 'Inside AOA' : share <= 0 ? 'Outside AOA' : 'Partly outside AOA');
  const ofCells = (d: CellResult) => (d.nCells ? `${num(d.nCells)} cells` : 'cells');
  const aoaShare = (share: number) => (share <= 0 ? 'None' : `${num(share)}%`);
  const num = (v: number) => Math.round(v).toLocaleString('en-US');
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  // Fold disagreement tertiles among land cells: the lowest third agrees best.
  const CV_LABEL = { low: 'good', moderate: 'fair', high: 'poor' } as const;
  const CV_RANK = { low: 'in the lowest third', moderate: 'in the middle third', high: 'in the highest third' } as const;
  const cvPct = (v: number) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
  function rowNote(d: Loaded | null | undefined): string | undefined {
    if (!d) return undefined;
    if (isCell(d)) return `This 10 km cell combines ${ofCells(d)} of the 1 km map. Share of them inside the area of applicability (AOA): ${num(d.aoa.broad)}% for TRY traits, ${num(d.aoa.hydraulic)}% for hydraulic traits.`;
    if (source.preview) return undefined;
    const r = d as RegionResult;
    return `${num(r.nCells)} cells, ${num(r.areaKm2)} km². Outside the AOA and left out of the mean: ${pct(r.excludedShare.broad)} for TRY traits, ${pct(r.excludedShare.hydraulic)} for hydraulic traits.`;
  }

  let focusW = $state(0);
  let gridW = $state(0);
  const miniW = $derived(Math.max(110, Math.floor((gridW - 8) / 2) - 14));
  const unitText = (id: string) => unitOf(id);
  const traitLabel = (id: string) => {
    const t = TRAITS.find((x) => x.id === id);
    const u = unitOf(id);
    return `${t?.name ?? id}${u ? ` (${u})` : ''}`;
  };

  let focusSec: HTMLElement | undefined = $state();
  async function openMini(id: string) {
    openTrait(id);
    await tick();
    focusSec?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function pinAll() {
    for (const r of ui.rows) if (pinIndex(r.sel) < 0) pin(r.sel);
  }
</script>

<div class="p-head">
  <h2>Selection</h2>
  {#if oncollapse}
    <button class="x-btn-icon collapse" type="button" aria-label="Collapse selection panel" onclick={oncollapse}>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 5l5 5-5 5" /></svg>
    </button>
  {/if}
</div>

{#if !view.selection}
  <div class="p-sec">
    <p class="empty">Click the map to pick a place.</p>
    <label class="small-label" for="bJump">Or choose a biome</label>
    <select class="x-select" id="bJump" value="" onchange={(e) => { const id = e.currentTarget.value; if (id) selectAndShow({ kind: 'region', scheme: 'biome', id, name: BIOMES[Number(id) - 1] }); }}>
      <option value="">Select a biome</option>
      {#each BIOMES as name, i (name)}<option value={String(i + 1)}>{name}</option>{/each}
    </select>
  </div>
{:else}
  <div class="p-sec">
    <ul class="sel-rows">
      {#each ui.rows as r (r.role)}
        {@const pinned = pinIndex(r.sel) >= 0}
        {@const d = dataOf(r)}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <li
          class="sel-row"
          title={rowNote(d)}
          onmouseenter={() => (hoverRole = r.role)}
          onmouseleave={() => (hoverRole = null)}
          onfocusin={() => (hoverRole = r.role)}
          onfocusout={() => (hoverRole = null)}
        >
          <LineKey color={colorOf(r.sel)} dash={dashOf(r.sel)} />
          <div class="who">
            <div class="k">{ROLE_LABEL[r.role]}</div>
            <div class="n">
              <span class="nt">{title(r.sel)}</span>
              {#if r.role === 'cell' && d && isCell(d)}<span class="badge" class:out={d.aoa.broad < 100}>{#if d.aoa.broad < 100}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8 15 14H1z" fill="currentColor" /><path d="M8 6v3.6" stroke="#fff4dc" stroke-width="1.6" stroke-linecap="round" /><circle cx="8" cy="11.8" r="0.95" fill="#fff4dc" /></svg>{/if}{aoaText(d.aoa.broad)}</span>{/if}
            </div>
          </div>
          <button
            class="pin-btn"
            type="button"
            aria-pressed={pinned}
            disabled={full && !pinned}
            title={full && !pinned ? 'Compare holds four. Remove one to add another.' : undefined}
            aria-label="{pinned ? 'Unpin' : 'Pin'} {ROLE_LABEL[r.role].toLowerCase()}"
            onclick={() => togglePin(r.sel)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" /></svg>{pinned ? 'Pinned' : 'Pin'}
          </button>
        </li>
      {/each}
    </ul>
    {#if cellData && cellData.aoa.broad < 100}
      <p class="aoa-note">This 10 km cell spans {ofCells(cellData)} of the 1 km map. {aoaShare(cellData.aoa.broad)} of them are inside the area of applicability (AOA) for TRY traits.</p>
    {/if}
    {#if cellData?.cv}
      <p class="cv-note"><span class="cv-chip {cellData.cv.level}">CV quality: {CV_LABEL[cellData.cv.level]}</span> The 12 cross-validation models differ from their average by {cvPct(cellData.cv.emd)} of the trait range here, {CV_RANK[cellData.cv.level]} of land cells.</p>
    {/if}
    {#if full}<p class="full-note">Compare is full (4 of 4). Remove a pin to add another.</p>{/if}
    <div class="actions">
      {#if ui.rows.length > 1}
        <button class="x-btn" type="button" disabled={full || ui.rows.every((r) => pinIndex(r.sel) >= 0)} onclick={pinAll}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" /></svg>Pin all {ui.rows.length === 3 ? 'three' : 'two'}
        </button>
      {/if}
      <button class="x-btn" type="button" onclick={() => select(null)}>Clear selection</button>
    </div>
  </div>

  <div class="p-sec focus" bind:this={focusSec}>
    {#if compact}
      <p class="m-place"><span class="pn">{place.name}</span>{#if place.sub}<span class="ps">{place.sub}</span>{/if}</p>
    {/if}
    <div class="focus-head">
      {#if compact}
        <button class="x-btn-icon step" type="button" aria-label="Previous trait" onclick={() => stepTrait(-1)}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 5l-5 5 5 5" /></svg></button>
      {/if}
      <label class="sr-only" for="focusSel">Trait</label>
      <select class="x-select" id="focusSel" value={focus} onchange={(e) => openTrait(e.currentTarget.value)}>
        {#each GROUPS as g (g)}
          <optgroup label={g}>
            {#each TRAITS.filter((t) => t.group === g) as t (t.id)}<option value={t.id}>{traitLabel(t.id)}</option>{/each}
          </optgroup>
        {/each}
      </select>
      {#if compact}
        <button class="x-btn-icon step" type="button" aria-label="Next trait" onclick={() => stepTrait(1)}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 5l5 5-5 5" /></svg></button>
      {:else}
        <ChartToggle />
      {/if}
    </div>
    <div class="focus-chart" bind:clientWidth={focusW}>
      {#if status.ready}
        {@const s = seriesFor(focus, bandRole)}
        {#if ui.rows.some((r) => dataOf(r) === undefined) && !s.length}
          <LoadingChart height={Math.round(focusW * 0.62)} label="Loading {loadingRows.map((r) => ROLE_LABEL[r.role].toLowerCase()).join(', ')} distributions" />
        {:else if !s.length}
          <p class="empty">{ui.rows.some((r) => dataOf(r)) ? 'No cell of this selection lies inside the area of applicability for this trait.' : 'No data at this place.'}</p>
        {:else}
          <Histogram
            series={s}
            reference={source.global(focus)}
            edges={source.edges(focus)}
            width={focusW}
            height={Math.round(focusW * 0.62)}
            smooth={view.chart === 'curves'}
            axisLabel={traitLabel(focus)}
            label="Histogram of {focusMeta.name} for the {ui.rows.map((r) => ROLE_LABEL[r.role].toLowerCase()).join(', ')}"
          />
        {/if}
      {:else if status.failed}
        <p class="empty">The data could not be loaded.</p>
      {/if}
    </div>
    <div class="line-key">
      {#each ui.rows as r (r.role)}<span><LineKey color={colorOf(r.sel)} dash={dashOf(r.sel)} />{ROLE_LABEL[r.role]}</span>{/each}
      <span><LineKey color={GLOBAL_COLOR} dash="2 2.5" thin />Global</span>
      {#if bandRole}
        {@const br = ui.rows.find((r) => r.role === bandRole)}
        {#if br}<span><LineKey color={colorOf(br.sel)} band />5–95% of cells ({ROLE_LABEL[bandRole].toLowerCase()})</span>{/if}
      {/if}
    </div>
    {#if loadingRows.length && seriesFor(focus, null).length}<p class="more"><span class="spin" aria-hidden="true"></span>Loading {loadingRows.map((r) => ROLE_LABEL[r.role].toLowerCase()).join(' and ')}</p>{/if}
    {#if compact}
      <div class="m-toggle">{#if view.chart === 'curves' && ui.rows.length}<p class="smooth-note">Smoothed from 20 bins.</p>{/if}<ChartToggle /></div>
    {:else if view.chart === 'curves' && ui.rows.length}<p class="smooth-note">Smoothed from 20 bins.</p>{/if}
    {#if status.ready}
      {@const stats = ui.rows.flatMap((r) => { const t = dataOf(r)?.traits[focus]; return t ? [{ r, s: summarise(t.p, source.edges(focus)) }] : []; })}
      {#if stats.length}
        {@const u = unitText(focus)}
        <table class="stats">
          <thead><tr><th scope="col"><span class="sr-only">Series</span></th><th scope="col" class="num">Mean{u ? ` (${u})` : ''}</th><th scope="col" class="num">5th to 95th percentile</th></tr></thead>
          <tbody>
            {#each stats as { r, s } (r.role)}
              <tr><th scope="row">{ROLE_LABEL[r.role]}</th><td class="num">{fmt(s.mean)}</td><td class="num">{fmt(s.p05)} to {fmt(s.p95)}</td></tr>
            {/each}
          </tbody>
        </table>
      {/if}
    {/if}
  </div>

  <div class="p-sec">
    <h3 class="all">All {TRAITS.length} traits</h3>
    {#if status.ready}
      {#each GROUPS as g, gi (g)}
        <div class="grp">
          <h4>{g}</h4>
          {#if TRAITS.find((t) => t.group === g)?.hydraulic && cellData && cellData.aoa.hydraulic < 100}
            <p class="grp-note warn">{aoaShare(cellData.aoa.hydraulic)} of this cell's 1 km cells are inside the AOA for hydraulic traits.</p>
          {/if}
          <div class="minis" bind:clientWidth={null, (w) => { if (gi === 0 && w) gridW = w; }}>
            {#each TRAITS.filter((t) => t.group === g) as t (t.id)}
              <button class="mini" type="button" aria-pressed={t.id === focus} onclick={() => openMini(t.id)}>
                <span class="mt">{t.name} <span class="mu">{unitText(t.id)}</span></span>
                {#if loadingRows.length && !seriesFor(t.id, null).length}
                  <LoadingChart height={Math.round(miniW * 0.6)} mini />
                {:else}
                  <Histogram series={seriesFor(t.id, null)} reference={source.global(t.id)} edges={source.edges(t.id)} width={miniW} height={Math.round(miniW * 0.6)} smooth={view.chart === 'curves'} mini />
                {/if}
              </button>
            {/each}
          </div>
        </div>
      {/each}
    {/if}
  </div>
{/if}

<style>
  .empty { color: var(--x-text-2); margin: 0 0 12px; }
  .m-place { margin: 0 0 10px; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .pn { font-size: 16px; font-weight: 600; color: var(--x-text); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ps { font-size: 13px; color: var(--x-text-2); }
  .step { width: 40px !important; height: 40px !important; border: 1px solid var(--x-line-2) !important; flex: none; }
  .step svg { width: 18px; height: 18px; }
  .m-toggle { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px; }
  .m-toggle .smooth-note { margin: 0; }
  .small-label { display: block; font-size: 14px; color: var(--x-text-2); margin: 0 0 6px; }
  .sel-rows { list-style: none; margin: 0; padding: 0; }
  .sel-row { display: grid; grid-template-columns: 22px minmax(0, 1fr) auto; gap: 10px; align-items: center; padding: 8px; margin: 0 -8px; border-radius: 6px; }
  .sel-row:hover { background: var(--x-panel-2); }
  .who { min-width: 0; }
  .k { font-size: 12px; color: var(--x-text-3); line-height: 1.2; }
  .n { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--x-text); font-weight: 500; line-height: 1.35; }
  .nt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .badge { flex: none; font-size: 12px; line-height: 18px; padding: 0 6px; border-radius: 4px; background: #e3f1ea; color: #1f5a3c; font-weight: 500; }
  .badge { display: inline-flex; align-items: center; gap: 4px; }
  .aoa-note { margin: 2px 0 10px; font-size: 13px; line-height: 1.45; color: #8a4600; }
  .cv-note { margin: 2px 0 10px; font-size: 13px; line-height: 1.45; color: var(--x-text-2); }
  .cv-chip { display: inline-block; font-size: 12px; line-height: 18px; padding: 0 6px; margin-right: 4px; border-radius: 4px; font-weight: 600; }
  .cv-chip.low { background: #e3f1ea; color: #1f5a3c; }
  .cv-chip.moderate { background: #eef1f5; color: #34495e; }
  .cv-chip.high { background: #fff4dc; color: #8a4600; box-shadow: inset 0 0 0 1px #f0c987; }
  .badge.out { background: #fff4dc; color: #8a4600; box-shadow: inset 0 0 0 1px #f0c987; font-weight: 600; }
  .badge svg { width: 12px; height: 12px; color: #c26a00; }
  .grp-note.warn { color: #8a4600; }
  .more { display: flex; align-items: center; gap: 6px; margin: 6px 0 0; font-size: 12px; color: var(--x-text-2); }
  .spin { width: 12px; height: 12px; border-radius: 50%; border: 2px solid #c9d6e2; border-top-color: #23598c; animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2.4s; } }
  .pin-btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 6px; border: 1px solid var(--x-line-2); background: transparent; color: var(--x-text); cursor: pointer; font-size: 13px; font-weight: 500; }
  .pin-btn:hover { background: var(--x-panel-2); }
  .pin-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .pin-btn:disabled:hover { background: transparent; }
  .pin-btn[aria-pressed='true'] { background: var(--x-accent); border-color: var(--x-accent); color: var(--x-accent-ink); }
  .pin-btn svg { width: 14px; height: 14px; }
  .full-note { font-size: 13px; color: #9a5200; margin: 8px 0 0; }
  .actions { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
  .focus { scroll-margin-top: 64px; }
  .focus-head { display: flex; gap: 8px; align-items: center; }
  .focus-head .x-select { flex: 1; min-width: 0; }
  .focus-chart { margin-top: 12px; min-height: 40px; }
  .smooth-note { margin: 6px 0 0; font-size: 12px; color: var(--x-text-3); }
  .line-key { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12px; color: var(--x-text-2); margin: 8px 0 0; }
  .line-key span { display: inline-flex; align-items: center; gap: 6px; }
  .stats { width: 100%; border-collapse: collapse; font-size: 12px; margin: 12px 0 0; }
  .stats th, .stats td { text-align: left; padding: 4px 8px 4px 0; border-bottom: 1px solid var(--x-line); font-weight: 400; }
  .stats thead th { color: var(--x-text-3); }
  .stats tbody th { color: var(--x-text-2); }
  .stats .num { text-align: right; padding-right: 0; padding-left: 8px; }
  .all { margin: 0 !important; }
  .grp { margin: 16px 0 0; }
  .grp h4 { margin: 0 0 8px; font-size: 13px; font-weight: 600; color: var(--x-text-2); }
  .grp-note { margin: -4px 0 8px; font-size: 12px; color: var(--x-text-3); }
  .minis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  /* Titles may take two lines; the charts of a row stay level at the bottom. */
  .mini { min-width: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; gap: 2px; background: transparent; border: 1px solid transparent; border-radius: 6px; padding: 6px 6px 2px; cursor: pointer; text-align: left; color: var(--x-text); font: inherit; }
  .mini:hover { background: var(--x-panel-2); }
  .mini[aria-pressed='true'] { border-color: var(--x-line-2); background: var(--x-panel-2); }
  .mt { font-size: 12px; font-weight: 500; line-height: 1.3; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .mu { color: var(--x-text-3); font-weight: 400; }
</style>
