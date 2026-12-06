import { atlasSource } from './data/atlas';
import { mockSource } from './data/mock';
import { loadTiles, type TilesIndex } from './data/tiles';
import type { DataSource } from './data/source';
import { TRAITS } from './data/traits';
import {
  DEFAULT_CHART,
  DEFAULT_LAYER,
  MAX_PINS,
  NEUTRAL_COLOR,
  ROLE_SLOT,
  roleOf,
  sameSelection,
  selectionKey,
  SERIES,
  SERIES_DASH,
  type ChartStyle,
  type Role,
  type Selection,
  type ViewState
} from './selection';

export const DEFAULT_VIEW: ViewState = {
  layer: DEFAULT_LAYER,
  layerTrait: 'X3106',
  selection: null,
  pins: [],
  openTrait: null,
  chart: DEFAULT_CHART
};

/** The one place view state lives; components read and write it directly. */
export const view: ViewState = $state(structuredClone(DEFAULT_VIEW));

/** Transient interface state that does not belong in the URL. */
export const ui = $state({
  /** biome id under the pointer in the legend */
  legendBiome: '',
  /** phone layout: which sheet shows under the map */
  mtab: 'layers' as 'layers' | 'selection' | 'compare',
  /** the selection as the panel lists it: a cell with its ecoregion and biome, and so on */
  rows: [] as { role: Role; sel: Selection }[],
  /** bumped when a region is chosen from a list, so the map moves to show it */
  reveal: 0,
  /** phone layout: how far the bottom sheet is pulled up */
  sheet: 'peek' as 'peek' | 'half' | 'full',
  /** phone layout: map pixels the sheet covers at the bottom, so the map keeps its subject above it */
  sheetInset: 0,
  /** bumped to fly the map to the selected cell (the phone's example) */
  flyCell: 0
});

/** The phone layout: narrow screens, and phones held sideways. */
export const PHONE_QUERY = '(max-width: 760px), (max-height: 520px) and (max-width: 1100px)';
export const isPhone = () => typeof matchMedia !== 'undefined' && matchMedia(PHONE_QUERY).matches;

/** The example place offered to first-time visitors on phones: the Croatian cell from the home page figure. */
export const EXAMPLE_CELL = { kind: 'cell', lon: 15.884, lat: 44.248 } as const;

/**
 * The web store's base URL is set at build time (VITE_DATA_URL); without it
 * the site runs on synthetic histograms so the interface can be reviewed.
 */
export const DATA_URL = (import.meta.env.VITE_DATA_URL as string | undefined)?.replace(/\/$/, '');
export const source: DataSource = DATA_URL ? atlasSource(DATA_URL) : mockSource;

/** Whether the source's metadata (units, bin edges, the global mean) has loaded. */
export const status = $state({ ready: false, failed: false });
source.ready.then(
  () => (status.ready = true),
  () => (status.failed = true)
);

/** A trait's units: the source's once loaded, the built-in list before. */
export const unitOf = (id: string) => (status.ready && source.unit(id)) || (TRAITS.find((t) => t.id === id)?.unit ?? '');

/** tiles.json of the map layers, once loaded (stays null on the preview build). */
export const tiles = $state<{ index: TilesIndex | null }>({ index: null });
if (DATA_URL) loadTiles(DATA_URL).then((t) => (tiles.index = t));

/** The trait shown large in the selection panel: the one opened there, else the map's trait. */
export const focusTrait = () => view.openTrait ?? view.layerTrait;

export function select(sel: Selection | null) {
  view.selection = sel;
}

// The chart style a visitor last chose, remembered in this browser only.
const CHART_KEY = 'pta-chart';
export function storedChart(): ChartStyle {
  try {
    const v = localStorage.getItem(CHART_KEY);
    return v === 'curves' || v === 'bins' ? v : DEFAULT_CHART;
  } catch {
    return DEFAULT_CHART;
  }
}
/** Switch between smoothed curves and bin outlines, and remember the choice. */
export function setChart(style: ChartStyle) {
  view.chart = style;
  try {
    localStorage.setItem(CHART_KEY, style);
  } catch {
    // Storage can be blocked (private windows); the choice still holds for this visit.
  }
}

/** Select a region chosen from a list (not on the map) and bring it into view. */
export function selectAndShow(sel: Selection) {
  view.selection = sel;
  ui.reveal++;
}

// Each pin's color slot, by selection key. Kept apart from the URL: a link
// rebuilds the slots from the order of its pins.
const slots: Record<string, number> = $state({});

function assignSlot(sel: Selection) {
  const used = new Set(view.pins.filter((p) => !sameSelection(p, sel)).map((p) => slots[selectionKey(p)]));
  let slot = ROLE_SLOT[roleOf(sel)];
  if (used.has(slot)) {
    slot = 0;
    while (used.has(slot)) slot++;
  }
  slots[selectionKey(sel)] = slot;
}

/** Give pins read from a URL their slots, in order. */
export function restoreSlots() {
  for (const k of Object.keys(slots)) delete slots[k];
  const pins = view.pins.slice();
  view.pins = [];
  for (const p of pins) pin(p);
}

export const pinIndex = (sel: Selection) => view.pins.findIndex((p) => sameSelection(p, sel));

export function pin(sel: Selection) {
  if (pinIndex(sel) >= 0 || view.pins.length >= MAX_PINS) return;
  // Keep the color the selection already shows, so pinning never recolors it.
  const shown = slotOf(sel);
  view.pins.push(sel);
  if (shown === null) assignSlot(sel);
  else slots[selectionKey(sel)] = shown;
}

export function unpin(i: number) {
  const [gone] = view.pins.splice(i, 1);
  if (gone) delete slots[selectionKey(gone)];
}

export function togglePin(sel: Selection) {
  const i = pinIndex(sel);
  if (i >= 0) unpin(i);
  else pin(sel);
}

export function clearPins() {
  view.pins = [];
  for (const k of Object.keys(slots)) delete slots[k];
}

/**
 * A selection's color slot, or null for neutral gray. A pin keeps its slot.
 * An unpinned selection never wears a color a pin holds: it takes the slot of
 * its kind when that is free, else the lowest free slot, with the unpinned
 * rows claiming slots in panel order. With all four slots pinned it is gray,
 * told apart by the dash of its kind.
 */
export function slotOf(sel: Selection): number | null {
  if (pinIndex(sel) >= 0) return slots[selectionKey(sel)] ?? ROLE_SLOT[roleOf(sel)];
  const taken = new Set(view.pins.map((p) => slots[selectionKey(p)]));
  const claim = (s: Selection) => {
    let slot: number | null = ROLE_SLOT[roleOf(s)];
    if (taken.has(slot)) slot = SERIES.findIndex((_, i) => !taken.has(i));
    if (slot === -1) return null;
    taken.add(slot);
    return slot;
  };
  for (const r of ui.rows) {
    if (pinIndex(r.sel) >= 0) continue;
    const slot = claim(r.sel);
    if (sameSelection(r.sel, sel)) return slot;
  }
  return claim(sel);
}
const NEUTRAL_DASH: Record<Role, string | null> = { cell: null, ecoregion: '6 3', biome: '10 3 2 3' };
export function colorOf(sel: Selection) {
  const slot = slotOf(sel);
  return slot === null ? NEUTRAL_COLOR : SERIES[slot];
}
export function dashOf(sel: Selection) {
  const slot = slotOf(sel);
  return slot === null ? NEUTRAL_DASH[roleOf(sel)] : SERIES_DASH[slot];
}

/** Choose the trait shown large in the selection panel. */
export function openTrait(id: string | null) {
  view.openTrait = id === view.layerTrait ? null : id;
}

/** Color the map by one trait's mean; the panel follows it. */
export function showTraitLayer(id: string) {
  view.layer = 'trait';
  view.layerTrait = id;
  view.openTrait = null;
}
