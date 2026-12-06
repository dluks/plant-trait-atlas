<script lang="ts">
  import { clearPins, colorOf, dashOf, source, status, unitOf, unpin, view } from '#lib/app.svelte.ts';
  import { GROUPS, TRAITS } from '#lib/data/traits.ts';
  import { load, title, type Loaded } from '#lib/load.ts';
  import { MAX_PINS, ROLE_LABEL, roleOf, selectionKey } from '#lib/selection.ts';
  import Histogram, { type Series } from './Histogram.svelte';
  import ChartToggle from './ChartToggle.svelte';
  import LineKey from './LineKey.svelte';

  const data: Record<string, Loaded | null | undefined> = $state({});
  $effect(() => {
    for (const p of view.pins) {
      const k = selectionKey(p);
      if (k in data) continue;
      data[k] = undefined;
      load(p).then(
        (d) => (data[k] = d),
        () => (data[k] = null)
      );
    }
  });

  let open = $state(true);
  let group = $state(GROUPS[0]);
  // The pin whose 5 to 95% band shows, while its chip is under the pointer.
  let bandKey = $state('');
  let cellW = $state(0);

  // Fade the group tabs at an edge that has more tabs past it.
  let tabsEl = $state<HTMLDivElement | null>(null);
  let more = $state({ l: false, r: false });
  function edges() {
    if (!tabsEl) return;
    const { scrollLeft, scrollWidth, clientWidth } = tabsEl;
    more = { l: scrollLeft > 2, r: scrollLeft + clientWidth < scrollWidth - 2 };
  }
  $effect(() => {
    if (!tabsEl) return;
    const ro = new ResizeObserver(edges);
    ro.observe(tabsEl);
    return () => ro.disconnect();
  });

  // Opening the dock again whenever the first pin arrives.
  let had = view.pins.length > 0;
  $effect(() => {
    const has = view.pins.length > 0;
    if (has && !had) open = true;
    had = has;
  });

  function seriesFor(id: string): Series[] {
    return view.pins.flatMap((p) => {
      const t = data[selectionKey(p)]?.traits[id];
      if (!t) return [];
      const lo = 'p05' in t ? (t.p05 as number[]) : undefined;
      const hi = 'p95' in t ? (t.p95 as number[]) : undefined;
      return [{ p: t.p, lo, hi, color: colorOf(p), dash: dashOf(p), band: selectionKey(p) === bandKey }];
    });
  }
  const items = $derived(TRAITS.filter((t) => t.group === group));
</script>

<section class="x-dock" class:empty={!view.pins.length} class:collapsed={!open} aria-label="Compare">
  <div class="dock-head">
    <h2>Compare</h2>
    <span class="cnt" class:full={view.pins.length >= MAX_PINS}>{view.pins.length} of {MAX_PINS}</span>
    <div class="chips">
      {#each view.pins as p, i (selectionKey(p))}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <span class="chip" title="{ROLE_LABEL[roleOf(p)]}: {title(p)}" onmouseenter={() => (bandKey = selectionKey(p))} onmouseleave={() => (bandKey = '')}>
          <LineKey color={colorOf(p)} dash={dashOf(p)} />
          <span class="ct"><span class="ck">{ROLE_LABEL[roleOf(p)]}</span> <span class="cl">{title(p)}</span></span>
          <button type="button" aria-label="Remove {title(p)}" onclick={() => unpin(i)}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </button>
        </span>
      {/each}
    </div>
    {#if view.pins.length}<ChartToggle />{/if}
    <button class="x-btn" type="button" disabled={!view.pins.length} onclick={clearPins}>Clear</button>
    <button
      class="x-btn-icon toggle"
      type="button"
      disabled={!view.pins.length}
      aria-expanded={open}
      aria-label={open ? 'Collapse compare panel' : 'Expand compare panel'}
      onclick={() => (open = !open)}
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style:transform={open ? '' : 'rotate(180deg)'}><path d="M5 7.5l5 5 5-5" /></svg>
    </button>
  </div>
  <div class="dock-body">
    <div class="tabs-wrap" class:more-l={more.l} class:more-r={more.r}>
      <div class="tabs" role="tablist" aria-label="Trait group" bind:this={tabsEl} onscroll={edges}>
        {#each GROUPS as g (g)}
          <button class="tab" role="tab" type="button" aria-selected={g === group} onclick={() => (group = g)}>{g.replace(' (woody plants only)', '')}</button>
        {/each}
      </div>
    </div>
    <div class="dock-grid" role="tabpanel">
      {#if !view.pins.length}
        <p class="dock-empty">Pin a cell, ecoregion or biome to compare up to four here.</p>
      {:else if status.ready}
        {#each items as t, i (t.id)}
          <div class="dm" bind:clientWidth={null, (w) => { if (i === 0 && w) cellW = w; }}>
            <span class="mt">{t.name} <span class="mu">{unitOf(t.id)}</span></span>
            <Histogram series={seriesFor(t.id)} reference={source.global(t.id)} edges={source.edges(t.id)} width={Math.max(100, cellW)} height={Math.round(Math.max(100, cellW) * 0.56)} smooth={view.chart === 'curves'} mini />
          </div>
        {/each}
        {#if group.includes('woody')}<p class="dock-note">Hydraulic traits describe woody plants only.</p>{/if}
      {/if}
    </div>
  </div>
</section>

<style>
  .x-dock { position: relative; border-top: 1px solid var(--x-line); background: var(--x-panel); display: flex; flex-direction: column; min-height: 0; min-width: 0; }
  .x-dock.empty .dock-body, .x-dock.collapsed .dock-body { display: none; }
  .dock-head { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 16px; min-height: 52px; min-width: 0; }
  .dock-head > h2, .dock-head > .cnt, .dock-head > :global(.x-btn), .dock-head > :global(.x-btn-icon), .dock-head > :global(.seg) { align-self: flex-start; margin-top: 4px; }
  .dock-head > h2, .dock-head > .cnt { line-height: 28px; }
  h2 { margin: 0; font-size: 15px; font-weight: 600; white-space: nowrap; }
  .cnt { color: var(--x-text-3); font-size: 13px; white-space: nowrap; }
  .cnt.full { color: #9a5200; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; flex: 1 1 0; padding: 2px; }
  .chip { display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 4px 0 10px; border-radius: 16px; background: var(--x-panel-2); border: 1px solid var(--x-line-2); font-size: 13px; white-space: nowrap; max-width: 260px; flex: none; }
  .ct { display: contents; }
  .cl { overflow: hidden; text-overflow: ellipsis; max-width: 160px; }
  .ck { color: var(--x-text-3); }
  .chip button { width: 24px; height: 24px; border-radius: 12px; border: 0; background: transparent; color: var(--x-text-2); cursor: pointer; display: flex; align-items: center; justify-content: center; flex: none; padding: 0; }
  .chip button:hover { background: #e2e6e9; color: var(--x-text); }
  .chip button svg { width: 14px; height: 14px; }
  .toggle svg { transition: transform 0.15s; }
  .tabs { display: flex; gap: 2px; padding: 0 12px; border-bottom: 1px solid var(--x-line); overflow-x: auto; scrollbar-width: none; flex: none; }
  .tabs-wrap { position: relative; flex: none; background: var(--x-panel); }
  .tabs-wrap::before, .tabs-wrap::after { content: ''; position: absolute; top: 0; bottom: 1px; width: 56px; pointer-events: none; opacity: 0; transition: opacity 0.15s; }
  .tabs-wrap::before { left: 0; background: linear-gradient(to right, var(--x-panel) 25%, transparent); }
  .tabs-wrap::after { right: 0; background: linear-gradient(to left, var(--x-panel) 25%, transparent); }
  .tabs-wrap.more-l::before, .tabs-wrap.more-r::after { opacity: 1; }
  .tab { height: 38px; padding: 0 10px; border: 0; background: transparent; color: var(--x-text-2); cursor: pointer; font: inherit; font-size: 13px; font-weight: 500; border-bottom: 2px solid transparent; white-space: nowrap; }
  .tab:hover { color: var(--x-text); }
  .tab[aria-selected='true'] { color: var(--x-text); border-bottom-color: var(--x-accent); }
  .dock-body { height: 268px; display: flex; flex-direction: column; min-height: 0; border-top: 1px solid var(--x-line); }
  .dock-grid { flex: 1; overflow: auto; padding: 12px 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(176px, 1fr)); gap: 12px 16px; align-content: start; scrollbar-width: thin; scrollbar-color: #cdd3d8 transparent; }
  /* Titles may take two lines; the charts of a row stay level at the bottom. */
  .dm { min-width: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 2px; }
  .mt { font-size: 12px; font-weight: 500; line-height: 1.3; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  .mu { color: var(--x-text-3); font-weight: 400; }
  .dock-empty { grid-column: 1 / -1; margin: 0; color: var(--x-text-2); }
  .dock-note { grid-column: 1 / -1; margin: 0; font-size: 14px; color: var(--x-text-3); }
  @media (max-width: 760px), (max-height: 520px) and (max-width: 1100px) {
    .dock-head { flex-wrap: wrap; flex: none; padding: 12px 16px 8px; }
    .chips { flex-basis: 100%; order: 3; }
    /* One chip a row, the kind above the full name. */
    .x-dock { border-top: 0; }
    .dock-head > h2 { display: none; }
    .chip { gap: 6px; padding-left: 10px; height: auto; min-height: 44px; flex: 1 1 100%; max-width: 100%; min-width: 0; border-radius: 8px; white-space: normal; }
    .chip button { width: 36px; height: 36px; border-radius: 18px; }
    .ct { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.25; padding: 3px 0; }
    .ck { font-size: 11px; }
    .cl { max-width: none; }
    .toggle { display: none !important; }
    .x-dock.collapsed .dock-body, .x-dock.empty .dock-body { display: flex; }
    /* The whole sheet scrolls as one column; the group tabs stay in view. */
    .dock-body { height: auto; flex: none; border-top: 0; }
    .tabs-wrap { position: sticky; top: 0; z-index: 1; border-top: 1px solid var(--x-line); }
    .dock-grid { overflow: visible; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
