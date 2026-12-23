import type { RegionScheme } from './data/source';

export type Selection =
  | { kind: 'cell'; lon: number; lat: number }
  | { kind: 'region'; scheme: RegionScheme; id: string; name?: string };

/**
 * One list of map layers. The active layer also decides what a click selects:
 * on a region layer (biomes, ecoregions) it selects that region, on any other
 * layer it selects the 1 km cell.
 */
export type Layer = 'pca' | 'trait' | 'raoq' | 'fdis' | 'cv' | 'aoa' | RegionScheme;

export const isRegionLayer = (l: Layer): l is RegionScheme => l === 'biome' || l === 'ecoregion';

export interface ViewState {
  layer: Layer;
  layerTrait: string;
  selection: Selection | null;
  pins: Selection[];
  openTrait: string | null;
  /** how histograms are drawn: smoothed curves, or the 20 bins as step outlines */
  chart: ChartStyle;
}

export type ChartStyle = 'curves' | 'bins';
/** The chart style a fresh visit opens on; kept out of the URL. */
export const DEFAULT_CHART: ChartStyle = 'curves';

export const MAX_PINS = 4;
/** The layer a fresh visit opens on; kept out of the URL. */
export const DEFAULT_LAYER: Layer = 'biome';

/**
 * Line colors of the four series a chart can hold. A cell, an ecoregion and a
 * biome each have their own slot (ink, vermillion, blue); a pin keeps the slot
 * of its kind when it is free and takes the first free one otherwise. The
 * fourth slot (reddish purple) is also dashed, so no two series rely on hue alone.
 */
export const SERIES = ['#1a2229', '#d55e00', '#0072b2', '#cc79a7'];
export const SERIES_DASH = [null, null, null, '5 3'];
/** The dashed gray of the global reference distribution. */
export const GLOBAL_COLOR = '#8a949d';
/** an unpinned selection while all four colors are pinned */
export const NEUTRAL_COLOR = '#5f6a74';

export type Role = 'cell' | 'ecoregion' | 'biome';
export const ROLE_SLOT: Record<Role, number> = { cell: 0, ecoregion: 1, biome: 2 };
export const ROLE_LABEL: Record<Role, string> = { cell: 'Cell', ecoregion: 'Ecoregion', biome: 'Biome' };
export const roleOf = (s: Selection): Role => (s.kind === 'cell' ? 'cell' : s.scheme);

export const sameSelection = (a: Selection, b: Selection) =>
  a.kind === 'cell' && b.kind === 'cell'
    ? a.lon === b.lon && a.lat === b.lat
    : a.kind === 'region' && b.kind === 'region' && a.scheme === b.scheme && a.id === b.id;

/** A stable key per selection, also its URL encoding. */
export const selectionKey = (s: Selection) =>
  s.kind === 'cell' ? `c:${s.lon.toFixed(3)},${s.lat.toFixed(3)}` : `${s.scheme === 'biome' ? 'b' : 'e'}:${s.id}`;

function decSel(v: string): Selection | null {
  const [k, rest] = [v.slice(0, 1), v.slice(2)];
  if (k === 'c') {
    const [lon, lat] = rest.split(',').map(Number);
    return Number.isFinite(lon) && Number.isFinite(lat) ? { kind: 'cell', lon, lat } : null;
  }
  if ((k === 'b' || k === 'e') && rest) return { kind: 'region', scheme: k === 'b' ? 'biome' : 'ecoregion', id: rest };
  return null;
}

/** View state to and from a URL query, so any view can be shared or put on a slide. */
export function toQuery(v: ViewState): string {
  const q = new URLSearchParams();
  if (v.layer !== DEFAULT_LAYER) q.set('layer', v.layer === 'trait' ? `trait:${v.layerTrait}` : v.layer);
  if (v.selection) q.set('sel', selectionKey(v.selection));
  if (v.pins.length) q.set('pins', v.pins.map(selectionKey).join(';'));
  if (v.openTrait) q.set('trait', v.openTrait);
  if (v.chart !== DEFAULT_CHART) q.set('view', v.chart);
  return q.toString();
}

export function fromQuery(query: string, defaults: ViewState): ViewState {
  const q = new URLSearchParams(query);
  const v: ViewState = { ...defaults, pins: [] };
  const layer = q.get('layer');
  if (layer?.startsWith('trait:')) {
    v.layer = 'trait';
    v.layerTrait = layer.slice(6);
  } else if (layer && ['pca', 'raoq', 'fdis', 'cv', 'aoa', 'biome', 'ecoregion'].includes(layer)) v.layer = layer as Layer;
  const sel = q.get('sel');
  v.selection = sel ? decSel(sel) : null;
  v.pins = (q.get('pins') ?? '')
    .split(';')
    .filter(Boolean)
    .map(decSel)
    .filter((s): s is Selection => s !== null)
    .slice(0, MAX_PINS);
  v.openTrait = q.get('trait');
  const chart = q.get('view');
  if (chart === 'curves' || chart === 'bins') v.chart = chart;
  return v;
}
