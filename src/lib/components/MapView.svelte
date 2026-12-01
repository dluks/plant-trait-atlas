<script lang="ts">
  import {
    addProtocol,
    Map as MlMap,
    Marker,
    setWorkerUrl,
    type ExpressionSpecification,
    type FilterSpecification,
    type GeoJSONSourceSpecification,
    type LngLatBoundsLike,
    type MapMouseEvent,
    type StyleSpecification
  } from 'maplibre-gl';
  // Bundle MapLibre's worker (and the shared chunk it imports) as one ES module file.
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { onMount } from 'svelte';
  import { Protocol } from 'pmtiles';
  import { colorOf, DATA_URL, pinIndex, select, source, tiles, togglePin, ui, view } from '#lib/app.svelte.ts';
  import { tileLayerId } from '#lib/data/tiles.ts';
  import type { RegionScheme } from '#lib/data/source.ts';
  import { expand, title, type Row } from '#lib/load.ts';
  import { anchorOf, biomeName, regionAt, regions } from '#lib/regions.svelte.ts';
  import { isRegionLayer, MAX_PINS, ROLE_LABEL, selectionKey, type Selection } from '#lib/selection.ts';

  let container: HTMLDivElement;
  let map: MlMap | undefined = $state();

  const OCEAN = '#dceaf5';
  const INK = '#1a2229';
  // The land without Antarctica, framed for the first view and the fit button.
  const WORLD: LngLatBoundsLike = [[-168, -56], [180, 78]];

  // No basemap: land comes from the biome boundaries, and the data layers
  // (PCA, traits, FD, AOA) arrive as PMTiles from the web store.
  const STYLE: StyleSpecification = {
    version: 8,
    sources: {},
    layers: [{ id: 'ocean', type: 'background', paint: { 'background-color': OCEAN } }]
  };

  const loaded: Record<RegionScheme, boolean> = $state({ biome: false, ecoregion: false });
  let styled = $state(false);

  const NONE: FilterSpecification = ['==', ['get', 'id'], '__none__'];
  const idsFilter = (ids: string[]): FilterSpecification => (ids.length ? ['in', ['get', 'id'], ['literal', ids]] : NONE);

  /**
   * Region layers. Biomes and ecoregions are drawn opaque in their biome color
   * with thin white borders. Hover and selection add outlines on top, and the
   * outline layers stay on whatever map layer is active.
   */
  async function addBiomes(m: MlMap) {
    const r = await regions('biome');
    if (!r) return;
    m.addSource('biome', { type: 'geojson', data: r.data as unknown as GeoJSONSourceSpecification['data'] });
    // Land under the data layers: the biome shapes in one gray.
    m.addLayer({ id: 'land', type: 'fill', source: 'biome', paint: { 'fill-color': '#d9dde1' } }, m.getLayer('data') ? 'data' : undefined);
    m.addLayer({ id: 'biome-fill', type: 'fill', source: 'biome', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'fill'] } });
    m.addLayer({
      id: 'biome-line', type: 'line', source: 'biome', layout: { visibility: 'none', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-opacity': 0.8, 'line-width': 0.6 }
    });
    m.addLayer({
      id: 'biome-mark-halo', type: 'line', source: 'biome', filter: NONE, layout: { 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 3, 'line-opacity': 0.7 }
    });
    m.addLayer({
      id: 'biome-mark-line', type: 'line', source: 'biome', filter: NONE, layout: { 'line-join': 'round' },
      paint: { 'line-color': INK, 'line-width': 1, 'line-opacity': 0.85 }
    });
    loaded.biome = true;
  }

  async function addEcoregions(m: MlMap) {
    const r = await regions('ecoregion');
    if (!r) return;
    m.addSource('ecoregion', { type: 'geojson', data: r.data as unknown as GeoJSONSourceSpecification['data'] });
    const under = m.getLayer('biome-mark-halo') ? 'biome-mark-halo' : undefined;
    m.addLayer({ id: 'ecoregion-fill', type: 'fill', source: 'ecoregion', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'fill'] } }, under);
    m.addLayer({
      id: 'ecoregion-line', type: 'line', source: 'ecoregion', layout: { visibility: 'none', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-opacity': 0.55, 'line-width': 0.4 }
    }, under);
    // Invisible, for finding the ecoregion under the pointer on every layer.
    m.addLayer({ id: 'ecoregion-hit', type: 'fill', source: 'ecoregion', paint: { 'fill-color': '#000000', 'fill-opacity': 0 } }, under);
    m.addLayer({
      id: 'ecoregion-hover', type: 'line', source: 'ecoregion', filter: NONE, layout: { 'line-join': 'round' },
      paint: { 'line-color': INK, 'line-width': 1.2, 'line-opacity': 0.85 }
    }, under);
    m.addLayer({
      id: 'ecoregion-mark-halo', type: 'line', source: 'ecoregion', filter: NONE, layout: { 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 4.5 }
    });
    m.addLayer({
      id: 'ecoregion-mark-line', type: 'line', source: 'ecoregion', filter: NONE, layout: { 'line-join': 'round' },
      paint: { 'line-color': INK, 'line-width': 1.6 }
    });
    loaded.ecoregion = true;
  }

  let tip = $state<{ name: string; sub: string; x: number; y: number } | null>(null);
  let coords = $state('');
  let hoverBiome = $state('');
  let hoverEco = $state('');
  let menu = $state<{ rows: Row[]; x: number; y: number } | null>(null);

  const fmtLL = (lon: number, lat: number) => title({ kind: 'cell', lon, lat });
  const cellAt = (lng: number, lat: number): Extract<Selection, { kind: 'cell' }> => ({
    kind: 'cell',
    lon: Math.round(lng * 1000) / 1000,
    lat: Math.round(lat * 1000) / 1000
  });

  /** Select the cell at a place (on the preview build, only on land). */
  async function pickAt(lng: number, lat: number) {
    if (Math.abs(lat) > 85) return;
    const sel = cellAt(((lng + 540) % 360) - 180, lat);
    if (source.preview && !(await regionAt('biome', sel.lon, sel.lat))) return;
    select(sel);
    if (matchMedia('(max-width: 760px)').matches) ui.mtab = 'selection';
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') menu = null;
  }

  onMount(() => {
    setWorkerUrl(workerUrl);
    // Map layers are PMTiles archives read with range requests from the web store.
    if (DATA_URL) addProtocol('pmtiles', new Protocol().tile);
    const m = new MlMap({
      container,
      style: STYLE,
      bounds: WORLD,
      fitBoundsOptions: { padding: 12 },
      attributionControl: false,
      renderWorldCopies: false,
      dragRotate: false,
      pitchWithRotate: false,
      maxZoom: 9
    });
    m.getCanvas().setAttribute('aria-label', 'World map. Click a place to select it. With the keyboard, arrow keys pan, plus and minus zoom, and Enter selects the place at the center.');
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    map = m;
    m.on('load', () => {
      m.fitBounds(WORLD, { padding: 12, duration: 0 });
      styled = true;
      addBiomes(m).then(() => addEcoregions(m));
    });
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(container);

    m.on('click', (e: MapMouseEvent) => {
      menu = null;
      pickAt(e.lngLat.lng, e.lngLat.lat);
    });
    // Right click: a small menu to pin the cell, its ecoregion or its biome.
    m.on('contextmenu', async (e: MapMouseEvent) => {
      e.originalEvent.preventDefault();
      const sel = cellAt(e.lngLat.wrap().lng, e.lngLat.lat);
      if (source.preview && !(await regionAt('biome', sel.lon, sel.lat))) return;
      const rows = await expand(sel);
      menu = { rows, x: Math.min(e.point.x, container.clientWidth - 300), y: Math.min(e.point.y, container.clientHeight - 200) };
    });
    m.on('movestart', () => (menu = null));

    // Hover is for mice; a tap also fires mouse events, which would leave a tooltip behind.
    let touch = false;
    container.addEventListener('pointerdown', (e) => (touch = e.pointerType === 'touch'), { capture: true });
    container.addEventListener('pointermove', (e) => (touch = e.pointerType === 'touch'), { capture: true });
    m.on('mousemove', (e: MapMouseEvent) => {
      if (touch) {
        hoverBiome = '';
        hoverEco = '';
        tip = null;
        return;
      }
      const ll = e.lngLat.wrap();
      coords = fmtLL(ll.lng, ll.lat);
      if (view.layer === 'biome') {
        hoverEco = '';
        const f = loaded.biome ? m.queryRenderedFeatures(e.point, { layers: ['biome-fill'] })[0] : undefined;
        hoverBiome = f ? String(f.properties.id) : '';
        tip = f ? { name: biomeName(f.properties.id), sub: 'Biome', x: e.point.x, y: e.point.y } : null;
      } else {
        hoverBiome = '';
        const f = loaded.ecoregion ? m.queryRenderedFeatures(e.point, { layers: ['ecoregion-hit'] })[0] : undefined;
        hoverEco = f ? String(f.properties.id) : '';
        tip = f ? { name: String(f.properties.name), sub: biomeName(f.properties.biome), x: e.point.x, y: e.point.y } : null;
      }
      m.getCanvas().style.cursor = tip ? 'pointer' : '';
    });
    m.on('mouseout', () => {
      hoverBiome = '';
      hoverEco = '';
      tip = null;
      coords = '';
    });
    // Enter on the focused map selects the place at its center.
    m.getCanvas().addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const c = m.getCenter();
      pickAt(c.lng, c.lat);
    });
    return () => {
      ro.disconnect();
      m.remove();
    };
  });

  // Show only the active region layer; the gray land sits under the data layers.
  $effect(() => {
    const m = map;
    const layer = view.layer;
    if (!m || !styled) return;
    const vis = (id: string, on: boolean) => m.getLayer(id) && m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    if (loaded.biome) {
      vis('biome-fill', layer === 'biome');
      vis('biome-line', layer === 'biome');
      vis('land', !isRegionLayer(layer));
    }
    if (loaded.ecoregion) {
      vis('ecoregion-fill', layer === 'ecoregion');
      vis('ecoregion-line', layer === 'ecoregion');
    }
  });

  // Pointing at a biome (on the map or in the legend) fades every other one;
  // pointing at an ecoregion outlines it.
  $effect(() => {
    const m = map;
    const layer = view.layer;
    const hl = (layer === 'biome' && hoverBiome) || ui.legendBiome;
    if (!m) return;
    if (loaded.biome) {
      const o: ExpressionSpecification | number = layer === 'biome' && hl ? ['case', ['==', ['get', 'id'], hl], 1, 0.32] : 1;
      m.setPaintProperty('biome-fill', 'fill-opacity', o);
    }
    if (loaded.ecoregion) {
      const o: ExpressionSpecification | number =
        layer === 'ecoregion' && ui.legendBiome ? ['case', ['==', ['to-string', ['get', 'biome']], ui.legendBiome], 1, 0.32] : 1;
      m.setPaintProperty('ecoregion-fill', 'fill-opacity', o);
      m.setFilter('ecoregion-hover', hoverEco ? idsFilter([hoverEco]) : NONE);
    }
  });

  // Outlines: the selected ecoregion and every pinned one get a halo and an ink
  // line; biomes, being large, a thinner one.
  $effect(() => {
    const m = map;
    const eco = new Set<string>();
    const bio = new Set<string>();
    for (const p of view.pins) if (p.kind === 'region') (p.scheme === 'ecoregion' ? eco : bio).add(p.id);
    for (const r of ui.rows) if (r.sel.kind === 'region' && (r.role === 'ecoregion' || r === ui.rows[0])) (r.sel.scheme === 'ecoregion' ? eco : bio).add(r.sel.id);
    if (!m) return;
    if (loaded.ecoregion) {
      m.setFilter('ecoregion-mark-halo', idsFilter([...eco]));
      m.setFilter('ecoregion-mark-line', idsFilter([...eco]));
    }
    if (loaded.biome) {
      m.setFilter('biome-mark-halo', idsFilter([...bio]));
      m.setFilter('biome-mark-line', idsFilter([...bio]));
    }
  });

  // The data layer (PCA, a trait mean, Rao's Q, FDis, AOA) under the region
  // layers; one raster source at a time, swapped when the layer changes.
  let shownTile = '';
  $effect(() => {
    const m = map;
    const entry = tiles.index?.layers.find((l) => l.id === tileLayerId(view.layer, view.layerTrait));
    if (!m || !styled || !DATA_URL) return;
    const want = entry?.id ?? '';
    if (want === shownTile) return;
    if (shownTile) {
      m.removeLayer('data');
      m.removeSource('data');
    }
    shownTile = want;
    if (!entry) return;
    m.addSource('data', { type: 'raster', url: `pmtiles://${DATA_URL}/tiles/${entry.file}`, tileSize: 256 });
    m.addLayer(
      { id: 'data', type: 'raster', source: 'data', paint: { 'raster-resampling': 'nearest', 'raster-fade-duration': 0 } },
      m.getLayer('biome-fill') ? 'biome-fill' : undefined
    );
  });

  // Where each pinned region's dot sits, worked out once per pin.
  const anchors: Record<string, [number, number] | null> = $state({});
  $effect(() => {
    const s = view.selection;
    const near = s?.kind === 'cell' ? ([s.lon, s.lat] as [number, number]) : undefined;
    for (const p of view.pins) {
      const k = selectionKey(p);
      if (p.kind !== 'region' || k in anchors) continue;
      anchors[k] = null;
      anchorOf(p.scheme, p.id, near).then((a) => (anchors[k] = a));
    }
  });

  // Cells are small squares, pinned regions a dot, each in its series color.
  let markers: Marker[] = [];
  function markEl(color: string, round: boolean) {
    const el = document.createElement('div');
    const s = round ? 11 : 10;
    el.style.cssText = `width:${s}px;height:${s}px;background:${color};border:2px solid #fff;box-sizing:content-box;border-radius:${round ? '50%' : '1px'};box-shadow:0 0 0 1px rgba(16,24,32,.25);pointer-events:none`;
    return el;
  }
  $effect(() => {
    const m = map;
    if (!m) return;
    markers.forEach((mk) => mk.remove());
    const items: [Selection, [number, number], boolean][] = [];
    for (const p of view.pins) {
      if (p.kind === 'cell') items.push([p, [p.lon, p.lat], false]);
      else {
        const a = anchors[selectionKey(p)];
        if (a) items.push([p, a, true]);
      }
    }
    const s = view.selection;
    if (s?.kind === 'cell' && pinIndex(s) < 0) items.push([s, [s.lon, s.lat], false]);
    markers = items.map(([sel, ll, round]) => new Marker({ element: markEl(colorOf(sel), round) }).setLngLat(ll).addTo(m));
  });

  const zoomIn = () => map?.zoomIn();
  const zoomOut = () => map?.zoomOut();
  const fit = () => map?.fitBounds(WORLD, { padding: 12, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400 });
</script>

<svelte:window onkeydown={onKey} />
<div class="map" bind:this={container}></div>

<div class="map-ctrl" role="group" aria-label="Zoom">
  <button type="button" aria-label="Zoom in" onclick={zoomIn}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M10 4v12M4 10h12" /></svg></button>
  <button type="button" aria-label="Zoom out" onclick={zoomOut}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 10h12" /></svg></button>
  <button type="button" aria-label="Fit the world" onclick={fit}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5V3.5h4M16.5 7.5V3.5h-4M3.5 12.5v4h4M16.5 12.5v4h-4" /></svg></button>
</div>
{#if coords}<div class="coords">{coords}</div>{/if}

{#if menu}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class="scrim" onclick={() => (menu = null)} oncontextmenu={(e) => { e.preventDefault(); menu = null; }}></div>
  <div class="menu" role="menu" style="left: {menu.x}px; top: {menu.y}px">
    {#each menu.rows as r (r.role)}
      {@const pinned = pinIndex(r.sel) >= 0}
      <button type="button" role="menuitem" disabled={!pinned && view.pins.length >= MAX_PINS} onclick={() => { togglePin(r.sel); menu = null; }}>
        <span class="mk">{pinned ? 'Unpin' : 'Pin'} {ROLE_LABEL[r.role].toLowerCase()}</span>
        <span class="mn">{title(r.sel)}</span>
      </button>
    {/each}
    <button type="button" role="menuitem" onclick={() => { select(menu!.rows[0].sel); menu = null; }}><span class="mk">Select this place</span></button>
    {#if view.pins.length >= MAX_PINS}<p class="full">Compare holds four. Remove one to add another.</p>{/if}
  </div>
{/if}
{#if tip && !menu}
  <div class="tip" style="left: {tip.x + 14}px; top: {Math.max(8, tip.y - 52)}px">
    <div>{tip.name}</div>
    <div class="t2">{tip.sub}</div>
  </div>
{/if}

<style>
  .map { position: absolute; inset: 0; }
  .map :global(canvas:focus-visible) { outline: 2px solid #23598c; outline-offset: -2px; }
  .map-ctrl { position: absolute; bottom: 12px; right: 12px; z-index: 2; display: flex; flex-direction: column; background: var(--x-panel); border: 1px solid var(--x-line-2); border-radius: 6px; overflow: hidden; }
  .map-ctrl button { width: 36px; height: 36px; border: 0; background: transparent; color: var(--x-text); cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
  .map-ctrl button + button { border-top: 1px solid var(--x-line-2); }
  .map-ctrl button:hover { background: var(--x-panel-2); }
  .map-ctrl svg { width: 18px; height: 18px; }
  .coords { position: absolute; left: 12px; bottom: 10px; z-index: 2; font-size: 12px; color: var(--x-text-2); background: rgba(255, 255, 255, 0.88); padding: 2px 8px; border-radius: 4px; pointer-events: none; }
  .tip { position: absolute; z-index: 5; pointer-events: none; background: #ffffff; box-shadow: 0 2px 8px rgba(16, 24, 32, 0.12); border: 1px solid var(--x-line-2); border-radius: 6px; padding: 8px 10px; font-size: 13px; line-height: 1.4; max-width: 280px; color: var(--x-text); }
  .t2 { color: var(--x-text-2); }
  .scrim { position: absolute; inset: 0; z-index: 4; }
  .menu { position: absolute; z-index: 5; width: 288px; padding: 4px; background: #ffffff; border: 1px solid var(--x-line-2); border-radius: 6px; box-shadow: 0 2px 8px rgba(16, 24, 32, 0.12); display: flex; flex-direction: column; }
  .menu button { display: flex; flex-direction: column; align-items: flex-start; gap: 0; padding: 6px 10px; border: 0; border-radius: 4px; background: none; font: inherit; font-size: 13px; text-align: left; cursor: pointer; color: var(--x-text); min-height: 34px; justify-content: center; }
  .menu button:hover:not(:disabled) { background: var(--x-panel-2); }
  .menu button:disabled { opacity: 0.5; cursor: default; }
  .mk { font-weight: 500; }
  .mn { color: var(--x-text-2); max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .full { margin: 4px 10px 6px; font-size: 12px; color: #9a5200; }
  @media (max-width: 760px) {
    .map-ctrl { bottom: 8px; right: 8px; flex-direction: row; }
    .map-ctrl button { width: 34px; height: 34px; }
    .map-ctrl button + button { border-top: 0; border-left: 1px solid var(--x-line-2); }
    .coords { display: none; }
  }
</style>
