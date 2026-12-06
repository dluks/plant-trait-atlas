<script lang="ts">
  import {
    addProtocol,
    Map as MlMap,
    Marker,
    setWorkerUrl,
    type ExpressionSpecification,
    type FilterSpecification,
    type GeoJSONSourceSpecification,
    type MapMouseEvent,
    type StyleSpecification
  } from 'maplibre-gl';
  // Bundle MapLibre's worker (and the shared chunk it imports) as one ES module file.
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
  import 'maplibre-gl/dist/maplibre-gl.css';
  import { onMount, tick, untrack } from 'svelte';
  import { Protocol } from 'pmtiles';
  import { colorOf, DATA_URL, isPhone, pinIndex, select, source, tiles, togglePin, ui, view } from '#lib/app.svelte.ts';
  import { tileLayerId } from '#lib/data/tiles.ts';
  import type { RegionScheme } from '#lib/data/source.ts';
  import { expand, title, type Row } from '#lib/load.ts';
  import { anchorOf, biomeName, boundsOf, regionAt, regions } from '#lib/regions.svelte.ts';
  import { isRegionLayer, MAX_PINS, ROLE_LABEL, selectionKey, type Selection } from '#lib/selection.ts';

  let container: HTMLDivElement;
  let map: MlMap | undefined = $state();

  const OCEAN = '#dceaf5';
  const INK = '#1a2229';
  // The land without Antarctica, framed for the first view and the fit button.
  /**
   * The default frame. On a wide map it fits the longitudes of land, Alaska
   * through New Zealand (168° W to 192° E), and latitudes 58° S to 80° N,
   * whichever binds. On a phone it keeps at least 240° of longitude, never
   * zooming out past 75° S to 84° N, and crops the Pacific. Either way the
   * north edge sits at 80° N and any extra height goes to the south.
   */
  const FRAME = { south: -58, north: 80, west: -168, east: 192, phoneLon: 15, phoneMinLon: 240, pad: 12 };
  const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const latOf = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90;
  function frame(): { center: [number, number]; zoom: number } {
    const w = Math.max(120, container.clientWidth - 2 * FRAME.pad);
    // On phones the bottom sheet covers part of the map: fit the world above it.
    const inset = untrack(() => ui.sheetInset);
    const h = Math.max(120, container.clientHeight - inset - 2 * FRAME.pad);
    const fitLat = (s: number, n: number) => Math.log2((h * 2 * Math.PI) / (512 * (mercY(n) - mercY(s))));
    const fitLon = (deg: number) => Math.log2((w * 360) / (512 * deg));
    const phone = isPhone();
    const zoom = phone
      ? Math.max(fitLat(-75, 84), Math.min(fitLat(FRAME.south, FRAME.north), fitLon(FRAME.phoneMinLon)))
      : Math.min(fitLat(FRAME.south, FRAME.north), fitLon(FRAME.east - FRAME.west));
    const lon = phone ? FRAME.phoneLon : (FRAME.west + FRAME.east) / 2;
    // Height of the whole map in Mercator units at this zoom; the top sits at the north edge.
    const span = (container.clientHeight * 2 * Math.PI) / (512 * 2 ** zoom);
    const top = mercY(FRAME.north) + (FRAME.pad * 2 * Math.PI) / (512 * 2 ** zoom);
    return { center: [lon, latOf(top - span / 2)], zoom };
  }

  /** Until someone pans or zooms, the map keeps the default frame as its size changes. */
  let userMoved = false;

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
  // Hover and legend highlights go through feature state, which repaints at once. Changing a
  // filter or a data-driven paint value instead re-lays out every tile, and quick hovers then
  // queue up and play back long after the pointer has moved on.
  const DIM: ExpressionSpecification = ['case', ['boolean', ['feature-state', 'dim'], false], 0.32, 1];
  let biomeIds: string[] = [];
  let ecoBiome: [string, string][] = [];
  type Feat = { properties: Record<string, unknown> };
  const featuresOf = (d: unknown): Feat[] => ((d as { features?: Feat[] }).features ?? []);
  const idsFilter = (ids: string[]): FilterSpecification => (ids.length ? ['in', ['get', 'id'], ['literal', ids]] : NONE);

  /**
   * Region layers. Biomes and ecoregions are drawn opaque in their biome color
   * with thin white borders. Hover and selection add outlines on top, and the
   * outline layers stay on whatever map layer is active.
   */
  async function addBiomes(m: MlMap) {
    const r = await regions('biome');
    if (!r) return;
    m.addSource('biome', { type: 'geojson', promoteId: 'id', data: r.data as unknown as GeoJSONSourceSpecification['data'] });
    biomeIds = featuresOf(r.data).map((f) => String(f.properties.id));
    // Land under the data layers: the biome shapes in one gray.
    m.addLayer({ id: 'land', type: 'fill', source: 'biome', paint: { 'fill-color': '#d9dde1' } }, m.getLayer('data') ? 'data' : undefined);
    m.addLayer({ id: 'biome-fill', type: 'fill', source: 'biome', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'fill'], 'fill-opacity': DIM } });
    m.addLayer({
      id: 'biome-line', type: 'line', source: 'biome', layout: { visibility: 'none', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-opacity': 0.8, 'line-width': 0.6 }
    });
    m.addLayer({
      id: 'biome-mark-halo', type: 'line', source: 'biome', filter: NONE, layout: { 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 3.5, 'line-opacity': 0.75 }
    });
    m.addLayer({
      id: 'biome-mark-line', type: 'line', source: 'biome', filter: NONE, layout: { 'line-join': 'round' },
      paint: { 'line-color': INK, 'line-width': 1.4, 'line-opacity': 0.9 }
    });
    loaded.biome = true;
  }

  async function addEcoregions(m: MlMap) {
    const r = await regions('ecoregion');
    if (!r) return;
    m.addSource('ecoregion', { type: 'geojson', promoteId: 'id', data: r.data as unknown as GeoJSONSourceSpecification['data'] });
    ecoBiome = featuresOf(r.data).map((f) => [String(f.properties.id), String(f.properties.biome)]);
    const under = m.getLayer('biome-mark-halo') ? 'biome-mark-halo' : undefined;
    m.addLayer({ id: 'ecoregion-fill', type: 'fill', source: 'ecoregion', layout: { visibility: 'none' }, paint: { 'fill-color': ['get', 'fill'], 'fill-opacity': DIM } }, under);
    m.addLayer({
      id: 'ecoregion-line', type: 'line', source: 'ecoregion', layout: { visibility: 'none', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-opacity': 0.55, 'line-width': 0.4 }
    }, under);
    // Invisible, for finding the ecoregion under the pointer on every layer.
    m.addLayer({ id: 'ecoregion-hit', type: 'fill', source: 'ecoregion', paint: { 'fill-color': '#000000', 'fill-opacity': 0 } }, under);
    m.addLayer({
      id: 'ecoregion-hover', type: 'line', source: 'ecoregion', layout: { 'line-join': 'round' },
      paint: { 'line-color': INK, 'line-width': 1.2, 'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.85, 0] }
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
  let menuEl = $state<HTMLDivElement | null>(null);
  /** A brief message on the map: at a clicked point, or at the center. */
  let note = $state<{ text: string; x: number; y: number } | null>(null);
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  function flash(text: string, at?: { x: number; y: number }) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    const x = at ? Math.max(130, Math.min(w - 130, at.x)) : w / 2;
    const y = at ? Math.min(h - 60, at.y + 14) : h / 2 + 16;
    note = { text, x, y };
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => (note = null), 2500);
  }
  // After a click the tooltip stays hidden until the pointer moves on.
  let tipHold: { x: number; y: number } | null = null;

  const fmtLL = (lon: number, lat: number) => title({ kind: 'cell', lon, lat });
  const cellAt = (lng: number, lat: number): Extract<Selection, { kind: 'cell' }> => ({
    kind: 'cell',
    lon: Math.round(lng * 1000) / 1000,
    lat: Math.round(lat * 1000) / 1000
  });

  /** Select the cell at a place (on the preview build, only on land); false when nothing was selected. */
  async function pickAt(lng: number, lat: number): Promise<boolean> {
    // Nothing is mapped south of 60° S (Antarctica) or near the poles.
    if (lat < -60 || lat > 85) return false;
    const sel = cellAt(((lng + 540) % 360) - 180, lat);
    if (source.preview && !(await regionAt('biome', sel.lon, sel.lat))) return false;
    select(sel);
    if (isPhone()) ui.mtab = 'selection';
    return true;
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
      ...frame(),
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
      if (!userMoved) m.jumpTo(frame());
      styled = true;
      addBiomes(m).then(() => addEcoregions(m));
    });
    // When a panel slides in and narrows the map, bring the selected cell back into view.
    let settle: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      m.resize();
      if (!userMoved) m.jumpTo(frame());
      clearTimeout(settle);
      settle = setTimeout(() => {
        const s = view.selection;
        if (!userMoved || !s || s.kind !== 'cell') return;
        const p = m.project([s.lon, s.lat]);
        const { clientWidth: w, clientHeight: h } = container;
        if (p.x < 24 || p.y < 24 || p.x > w - 24 || p.y > h - 24) m.easeTo({ center: [s.lon, s.lat], duration: 400 });
      }, 120);
    });
    ro.observe(container);

    m.on('click', (e: MapMouseEvent) => {
      menu = null;
      tip = null;
      tipHold = { x: e.point.x, y: e.point.y };
      pickAt(e.lngLat.lng, e.lngLat.lat).then((ok) => {
        if (!ok) flash('No land here.', e.point);
      });
    });
    // Right click: a small menu to pin the cell, its ecoregion or its biome.
    m.on('contextmenu', async (e: MapMouseEvent) => {
      e.originalEvent.preventDefault();
      const sel = cellAt(e.lngLat.wrap().lng, e.lngLat.lat);
      tip = null;
      if (sel.lat < -60 || (source.preview && !(await regionAt('biome', sel.lon, sel.lat)))) return flash('No land here.', e.point);
      const rows = await expand(sel);
      menu = { rows, x: e.point.x, y: e.point.y };
      await tick();
      // Keep the menu inside the map: flip it left or up when it would run past an edge.
      if (!menu || !menuEl) return;
      const w = menuEl.offsetWidth;
      const h = menuEl.offsetHeight;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const x = e.point.x + w + 8 > cw ? e.point.x - w : e.point.x;
      const y = e.point.y + h + 8 > ch ? e.point.y - h : e.point.y;
      menu.x = Math.max(8, Math.min(x, cw - w - 8));
      menu.y = Math.max(8, Math.min(y, ch - h - 8));
    });
    m.on('movestart', (e: { originalEvent?: Event }) => {
      menu = null;
      if (e.originalEvent) userMoved = true;
    });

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
      if (tipHold) {
        if (Math.hypot(e.point.x - tipHold.x, e.point.y - tipHold.y) < 6) return;
        tipHold = null;
      }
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
      pickAt(c.lng, c.lat).then((ok) => {
        if (!ok) flash('No land at the map center. Pan to land, then press Enter.');
      });
    });
    return () => {
      clearTimeout(noteTimer);
      clearTimeout(settle);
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
  let shownBiome: string | null = null;
  $effect(() => {
    const m = map;
    const hl = (view.layer === 'biome' && (hoverBiome || ui.legendBiome)) || '';
    if (!m || !loaded.biome || hl === shownBiome) return;
    for (const id of biomeIds) m.setFeatureState({ source: 'biome', id }, { dim: !!hl && id !== hl });
    shownBiome = hl;
  });
  let shownLegendEco: string | null = null;
  $effect(() => {
    const m = map;
    const lb = (view.layer === 'ecoregion' && ui.legendBiome) || '';
    if (!m || !loaded.ecoregion || lb === shownLegendEco) return;
    for (const [id, b] of ecoBiome) m.setFeatureState({ source: 'ecoregion', id }, { dim: !!lb && b !== lb });
    shownLegendEco = lb;
  });
  let shownEco = '';
  $effect(() => {
    const m = map;
    const id = hoverEco;
    if (!m || !loaded.ecoregion || id === shownEco) return;
    if (shownEco) m.setFeatureState({ source: 'ecoregion', id: shownEco }, { hover: false });
    if (id) m.setFeatureState({ source: 'ecoregion', id }, { hover: true });
    shownEco = id;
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

  // Phones: as the sheet rises, keep the default frame above it, or the selected cell in view.
  $effect(() => {
    const inset = ui.sheetInset;
    const m = map;
    if (!m || !styled) return;
    if (!userMoved) {
      m.easeTo({ ...frame(), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250 });
      return;
    }
    const s = untrack(() => view.selection);
    if (s?.kind !== 'cell') return;
    const p = m.project([s.lon, s.lat]);
    const { clientWidth: w, clientHeight: h } = container;
    if (p.x < 16 || p.x > w - 16 || p.y < 60 || p.y > h - inset - 16) m.easeTo({ center: [s.lon, s.lat], offset: [0, -inset / 2 + 24], duration: 400 });
  });
  // The phone's example: fly to the selected cell, above the sheet.
  $effect(() => {
    if (!ui.flyCell || !map) return;
    const m = map;
    const s = untrack(() => view.selection);
    if (s?.kind !== 'cell') return;
    userMoved = true;
    const inset = container.clientHeight * 0.56;
    m.flyTo({ center: [s.lon, s.lat], zoom: Math.max(m.getZoom(), 4), offset: [0, -inset / 2 + 24], duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1400 });
  });

  // A region chosen from a list: fit the map to it, unless it spans the world.
  $effect(() => {
    if (!ui.reveal || !map) return;
    const m = map;
    const s = untrack(() => view.selection);
    if (s?.kind !== 'region') return;
    boundsOf(s.scheme, s.id).then((b) => {
      if (!b || untrack(() => view.selection) !== s) return;
      const quick = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600;
      userMoved = true;
      if (b[2] - b[0] > 300) m.easeTo({ ...frame(), duration: quick });
      else {
        const inset = untrack(() => ui.sheetInset);
        m.fitBounds(b, { padding: inset ? { top: 64, left: 24, right: 24, bottom: inset + 24 } : 48, maxZoom: 5, duration: quick });
      }
    });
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

  const zoomIn = () => {
    userMoved = true;
    map?.zoomIn();
  };
  const zoomOut = () => {
    userMoved = true;
    map?.zoomOut();
  };
  const fit = () => {
    userMoved = false;
    map?.easeTo({ ...frame(), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400 });
  };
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
  <div class="menu" role="menu" bind:this={menuEl} style="left: {menu.x}px; top: {menu.y}px">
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
{#if note}<div class="note" role="status" style="left: {note.x}px; top: {note.y}px">{note.text}</div>{/if}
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
  .note { position: absolute; z-index: 5; transform: translateX(-50%); pointer-events: none; background: #ffffff; border: 1px solid var(--x-line-2); border-radius: 6px; box-shadow: 0 2px 8px rgba(16, 24, 32, 0.12); padding: 8px 12px; font-size: 13px; color: var(--x-text); max-width: calc(100% - 32px); text-align: center; }
  .menu { position: absolute; z-index: 5; width: 288px; padding: 4px; background: #ffffff; border: 1px solid var(--x-line-2); border-radius: 6px; box-shadow: 0 2px 8px rgba(16, 24, 32, 0.12); display: flex; flex-direction: column; }
  .menu button { display: flex; flex-direction: column; align-items: flex-start; gap: 0; padding: 6px 10px; border: 0; border-radius: 4px; background: none; font: inherit; font-size: 13px; text-align: left; cursor: pointer; color: var(--x-text); min-height: 34px; justify-content: center; }
  .menu button:hover:not(:disabled) { background: var(--x-panel-2); }
  .menu button:disabled { opacity: 0.5; cursor: default; }
  .mk { font-weight: 500; }
  .mn { color: var(--x-text-2); max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .full { margin: 4px 10px 6px; font-size: 12px; color: #9a5200; }
  @media (max-width: 760px), (max-height: 520px) and (max-width: 1100px) {
    .map-ctrl { top: 10px; right: 10px; bottom: auto; border-radius: 10px; box-shadow: 0 1px 4px rgba(16, 24, 32, 0.14); }
    .map-ctrl button { width: 44px; height: 44px; }
    .coords { display: none; }
  }
</style>
