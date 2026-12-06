<script lang="ts">
  import Meta from '#lib/components/Meta.svelte';
  import { onMount } from 'svelte';
  import { DEFAULT_VIEW, PHONE_QUERY, restoreSlots, storedChart, ui, view } from '#lib/app.svelte.ts';
  import PhoneSheet from '#lib/components/PhoneSheet.svelte';
  import CompareDock from '#lib/components/CompareDock.svelte';
  import LayersPanel from '#lib/components/LayersPanel.svelte';
  import MapView from '#lib/components/MapView.svelte';
  import SelectionPanel from '#lib/components/SelectionPanel.svelte';
  import { expand } from '#lib/load.ts';
  import { roleOf, toQuery, fromQuery } from '#lib/selection.ts';

  let ready = $state(false);
  let phone = $state(false);
  let mapH = $state(0);
  let leftClosed = $state(false);
  let rightClosed = $state(false);
  let reopenL: HTMLButtonElement | undefined = $state();
  let reopenR: HTMLButtonElement | undefined = $state();

  onMount(() => {
    Object.assign(view, fromQuery(location.search, { ...DEFAULT_VIEW, chart: storedChart() }));
    restoreSlots();
    ready = true;
    // Between phone and desktop widths the map gets the room: layers start closed.
    // Phones get a full-screen map with a bottom sheet instead of side panels.
    const pq = matchMedia(PHONE_QUERY);
    const setPhone = () => {
      phone = pq.matches;
      if (phone) {
        ui.mtab = 'selection';
        ui.sheet = view.selection ? 'half' : 'peek';
      }
    };
    setPhone();
    pq.addEventListener('change', setPhone);
    const mid = matchMedia('(min-width: 761px) and (max-width: 1100px) and (min-height: 521px)');
    const apply = () => (leftClosed = mid.matches);
    apply();
    mid.addEventListener('change', apply);
    return () => {
      mid.removeEventListener('change', apply);
      pq.removeEventListener('change', setPhone);
    };
  });

  // Keep the URL in step with the view, so any view can be shared.
  $effect(() => {
    const q = toQuery(view);
    if (ready) history.replaceState(history.state, '', q ? `?${q}` : location.pathname);
  });

  // The selection as the panel and map list it: a cell, its ecoregion and its biome.
  $effect(() => {
    const sel = view.selection;
    if (!sel) {
      ui.rows = [];
      return;
    }
    let live = true;
    ui.rows = [{ role: roleOf(sel), sel }];
    expand(sel).then((rows) => {
      if (live) ui.rows = rows;
    });
    return () => {
      live = false;
    };
  });

  // The selection panel stays out of the way until something is picked, then slides in.
  // Clearing the selection puts it away again and forgets a manual collapse.
  const hasSel = $derived(!!view.selection);
  $effect(() => {
    if (!view.selection) rightClosed = false;
  });
  // Phones: a pick raises the sheet to show its chart; clearing it lowers the sheet again.
  let hadSel = false;
  $effect(() => {
    const has = !!view.selection;
    if (phone && has && !hadSel) {
      ui.mtab = 'selection';
      if (ui.sheet === 'peek') ui.sheet = 'half';
    }
    if (phone && !has && hadSel && ui.mtab === 'selection') ui.sheet = 'peek';
    hadSel = has;
  });
  function openSheet(tab: 'layers' | 'compare') {
    if (ui.mtab === tab) {
      ui.mtab = 'selection';
      ui.sheet = view.selection ? 'half' : 'peek';
      return;
    }
    ui.mtab = tab;
    ui.sheet = tab === 'compare' ? 'full' : 'half';
  }

  async function collapse(side: 'l' | 'r', closed: boolean) {
    if (side === 'l') leftClosed = closed;
    else rightClosed = closed;
    await Promise.resolve();
    requestAnimationFrame(() => {
      if (closed) (side === 'l' ? reopenL : reopenR)?.focus();
    });
  }

</script>

<Meta title="Explorer · Plant Trait Atlas" description="Explore global maps of plant trait distributions: biomes, ecoregions and single cells, compared trait by trait." path="explore/" />

<div class="x-scope x-view">
  <div class="x-app" class:phone class:lc={leftClosed} class:rc={rightClosed} class:nosel={!hasSel} data-mtab={ui.mtab}>
    {#if !phone}
      <aside class="x-panel x-left" aria-label="Layers" inert={leftClosed}>
        <LayersPanel oncollapse={() => collapse('l', true)} />
      </aside>
    {/if}

    <div class="x-center">
      <div class="x-map" bind:clientHeight={mapH}>
        <MapView />
        {#if phone}
          <div class="fabs">
            <button class="fab" type="button" aria-pressed={ui.mtab === 'layers'} onclick={() => openSheet('layers')}>
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M10 3l7.5 4-7.5 4-7.5-4z" /><path d="M2.5 10.5l7.5 4 7.5-4" /><path d="M2.5 14l7.5 4 7.5-4" /></svg>Layers
            </button>
            {#if view.pins.length}
              <button class="fab" type="button" aria-pressed={ui.mtab === 'compare'} onclick={() => openSheet('compare')}>Compare<span class="n">{view.pins.length}</span></button>
            {/if}
          </div>
        {:else if !view.selection}<p class="m-hint">Click the map to pick a place.</p>{/if}
        {#if leftClosed}
          <button class="reopen l" type="button" bind:this={reopenL} onclick={() => collapse('l', false)}>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 5l5 5-5 5" /></svg>Layers
          </button>
        {/if}
        {#if rightClosed && hasSel}
          <button class="reopen r" type="button" bind:this={reopenR} onclick={() => collapse('r', false)}>
            Selection<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 5l-5 5 5 5" /></svg>
          </button>
        {/if}
      </div>
      {#if !phone}<CompareDock />{/if}
    </div>

    {#if !phone}
      <aside class="x-panel x-right" aria-label="Selection" inert={rightClosed || !hasSel}>
        <div class="x-right-in"><SelectionPanel oncollapse={() => collapse('r', true)} /></div>
      </aside>
    {:else}
      <PhoneSheet area={mapH} />
    {/if}
  </div>
</div>

<style>
  /* One light, neutral theme in both color schemes. */
  .x-scope {
    --x-app: #f5f6f7; --x-panel: #ffffff; --x-panel-2: #f1f3f5; --x-line: #e2e6e9; --x-line-2: #cdd3d8;
    --x-text: #1a2229; --x-text-2: #47525c; --x-text-3: #5f6a74;
    --x-ocean: #dceaf5;
    --x-accent: #23598c; --x-accent-ink: #ffffff;
    color-scheme: light;
  }
  .x-view { flex: 1; min-height: 0; background: var(--x-app); color: var(--x-text); font-size: 14px; line-height: 1.45; }
  .x-view :global(:focus-visible) { outline-color: #23598c; }
  .x-app { display: grid; grid-template-columns: 280px minmax(0, 1fr) 384px; height: 100%; min-height: 0; }
  .x-app.lc { grid-template-columns: 0 minmax(0, 1fr) 384px; }
  .x-app.rc { grid-template-columns: 280px minmax(0, 1fr) 0; }
  .x-app.lc.rc { grid-template-columns: 0 minmax(0, 1fr) 0; }
  /* position: relative keeps absolutely positioned children (screen-reader text) inside the scroller. */
  .x-panel { position: relative; background: var(--x-panel); min-height: 0; overflow: auto; scrollbar-width: thin; scrollbar-color: #cdd3d8 transparent; }
  .x-left { grid-column: 1; grid-row: 1; border-right: 1px solid var(--x-line); display: flex; flex-direction: column; min-width: 0; }
  .x-right { grid-column: 3; grid-row: 1; border-left: 1px solid var(--x-line); min-width: 0; }
  .x-center { grid-column: 2; grid-row: 1; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; min-width: 0; min-height: 0; }
  .x-map { position: relative; min-height: 0; background: var(--x-ocean); overflow: hidden; }
  .reopen { position: absolute; top: 12px; z-index: 3; display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px; border-radius: 6px; border: 1px solid var(--x-line-2); background: var(--x-panel); color: var(--x-text); cursor: pointer; font: inherit; font-size: 14px; }
  .reopen:hover { background: var(--x-panel-2); }
  .reopen svg { width: 16px; height: 16px; }
  .reopen.l { left: 12px; }
  .reopen.r { right: 12px; }
  .m-hint { display: none; }

  /* Desktop: panels slide. A closed panel keeps its content at full width and is clipped,
     so nothing reflows while the column opens or closes. */
  @media (min-width: 761px) and (min-height: 521px), (min-width: 1101px) {
    .x-app { transition: grid-template-columns 300ms cubic-bezier(0.2, 0.7, 0.2, 1); }
    .x-app.nosel { grid-template-columns: 280px minmax(0, 1fr) 0; }
    .x-app.nosel.lc { grid-template-columns: 0 minmax(0, 1fr) 0; }
    .x-app.lc .x-left { border-right-width: 0; }
    .x-app.rc .x-right, .x-app.nosel .x-right { border-left-width: 0; }
    .x-left { overflow-x: hidden; }
    .x-left > :global(*) { min-width: 280px; }
    .x-right { display: flex; justify-content: flex-end; align-items: flex-start; overflow-x: hidden; }
    .x-right-in { flex: none; width: 384px; }
    .m-hint { display: block; position: absolute; z-index: 2; top: 12px; left: 50%; transform: translateX(-50%); margin: 0; padding: 6px 12px; border-radius: 16px; background: var(--x-panel); border: 1px solid var(--x-line-2); box-shadow: 0 1px 4px rgba(16, 24, 32, 0.1); font-size: 13px; color: var(--x-text); white-space: nowrap; pointer-events: none; }
  }
  @media (min-width: 761px) and (max-width: 1100px) and (min-height: 521px) {
    .x-app.nosel { grid-template-columns: 248px minmax(0, 1fr) 0; }
    .x-app.nosel.lc { grid-template-columns: 0 minmax(0, 1fr) 0; }
    .x-right-in { width: 336px; }
    .x-left > :global(*) { min-width: 248px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .x-app { transition: none !important; }
  }

  /* Shared panel parts. */
  .x-view :global(.p-head) { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 12px 12px 16px; border-bottom: 1px solid var(--x-line); position: sticky; top: 0; background: var(--x-panel); z-index: 2; }
  .x-view :global(.p-head h2) { margin: 0; font-size: 15px; font-weight: 600; line-height: 32px; color: var(--x-text); }
  .x-view :global(.x-btn-icon) { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 6px; border: 0; background: transparent; color: var(--x-text-2); cursor: pointer; flex: none; padding: 0; }
  .x-view :global(.x-btn-icon:hover:not(:disabled)) { background: var(--x-panel-2); color: var(--x-text); }
  .x-view :global(.x-btn-icon:disabled) { opacity: 0.4; cursor: default; }
  .x-view :global(.x-btn-icon svg) { width: 18px; height: 18px; }
  .x-view :global(.p-sec) { padding: 16px; border-bottom: 1px solid var(--x-line); }
  .x-view :global(.p-sec:last-child) { border-bottom: 0; }
  .x-view :global(.p-sec h3) { margin: 0 0 8px; font-size: 13px; font-weight: 600; color: var(--x-text-2); }
  .x-view :global(.radio) { display: flex; align-items: center; gap: 10px; padding: 6px 8px; margin: 0 -8px; border-radius: 6px; cursor: pointer; color: var(--x-text); }
  .x-view :global(.radio:hover) { background: var(--x-panel-2); }
  .x-view :global(.radio input) { accent-color: #23598c; width: 16px; height: 16px; margin: 0; flex: none; }
  .x-view :global(.radio .cnt) { margin-left: auto; color: var(--x-text-3); font-size: 13px; }
  .x-view :global(.x-select) { width: 100%; height: 36px; border-radius: 6px; border: 1px solid var(--x-line-2); background: var(--x-panel-2); color: var(--x-text); padding: 0 10px; font: inherit; font-size: 14px; }
  .x-view :global(.x-btn) { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 6px; border: 1px solid var(--x-line-2); background: var(--x-panel-2); color: var(--x-text); cursor: pointer; font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap; }
  .x-view :global(.x-btn:hover:not(:disabled)) { background: #e6eaed; }
  .x-view :global(.x-btn:disabled) { opacity: 0.5; cursor: default; }

  @media (max-width: 1100px) {
    .x-app { grid-template-columns: 248px minmax(0, 1fr) 336px; }
    .x-app.lc { grid-template-columns: 0 minmax(0, 1fr) 336px; }
    .x-app.rc { grid-template-columns: 248px minmax(0, 1fr) 0; }
  }
  /* Phone: a full-screen map with a bottom sheet over it. Before the script runs, only the map shows. */
  @media (max-width: 760px), (max-height: 520px) and (max-width: 1100px) {
    .x-app, .x-app.lc, .x-app.rc, .x-app.lc.rc, .x-app.nosel, .x-app.nosel.lc { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); position: relative; overflow: hidden; }
    .x-left, .x-right, .x-center > :global(.x-dock) { display: none !important; }
    .x-center { grid-column: 1; }
    .x-view :global(.p-head) { display: none; }
    .reopen, .m-hint { display: none; }
    /* Larger controls and no zooming into fields on iOS. */
    .x-view :global(.x-select) { height: 44px; font-size: 16px; }
    .x-view :global(.radio) { min-height: 44px; }
    .x-view :global(.x-btn) { height: 40px; font-size: 14px; }
    .fabs { position: absolute; z-index: 3; top: 10px; left: 10px; display: flex; gap: 8px; }
    .fab { display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px; border-radius: 20px; border: 1px solid var(--x-line-2); background: var(--x-panel); color: var(--x-text); font: inherit; font-size: 14px; font-weight: 600; box-shadow: 0 1px 4px rgba(16, 24, 32, 0.14); cursor: pointer; }
    .fab[aria-pressed='true'] { background: var(--x-accent); border-color: var(--x-accent); color: var(--x-accent-ink); }
    .fab svg { width: 18px; height: 18px; }
    .fab .n { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--x-accent); color: var(--x-accent-ink); font-size: 12px; }
    .fab[aria-pressed='true'] .n { background: var(--x-accent-ink); color: var(--x-accent); }
  }
  /* Held sideways: the map and the sheet side by side. */
  @media (max-height: 520px) and (max-width: 1100px) and (min-aspect-ratio: 1/1) {
    .x-app.phone, .x-app.phone.lc, .x-app.phone.rc, .x-app.phone.nosel { grid-template-columns: minmax(0, 1fr) minmax(300px, 42%); }
  }
</style>
