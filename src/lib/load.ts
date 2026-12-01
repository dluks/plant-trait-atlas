import { source } from './app.svelte';
import type { CellResult, RegionResult } from './data/source';
import { biomeName, regionAt, regionNames, regions } from './regions.svelte';
import { roleOf, type Role, type Selection } from './selection';

export type Loaded = CellResult | RegionResult;
const cache = new Map<string, Promise<Loaded | null>>();

const key = (s: Selection) => (s.kind === 'cell' ? `c:${s.lon},${s.lat}` : `${s.scheme}:${s.id}`);

/** Fetch a selection's histograms once; later calls reuse the same promise. */
export function load(s: Selection): Promise<Loaded | null> {
  const k = key(s);
  if (!cache.has(k))
    cache.set(
      k,
      source.ready.then((): Promise<Loaded | null> => (s.kind === 'cell' ? source.cell(s.lon, s.lat) : source.region(s.scheme, s.id)))
    );
  return cache.get(k)!;
}

export const isCell = (d: Loaded): d is CellResult => 'aoa' in d;

export function title(s: Selection): string {
  if (s.kind === 'cell') {
    const ns = s.lat >= 0 ? 'N' : 'S';
    const ew = s.lon >= 0 ? 'E' : 'W';
    return `${Math.abs(s.lat).toFixed(2)}° ${ns}, ${Math.abs(s.lon).toFixed(2)}° ${ew}`;
  }
  if (s.scheme === 'biome') return biomeName(s.id);
  return s.name ?? regionNames.ecoregion[s.id]?.name ?? `Ecoregion ${s.id}`;
}

export interface Row {
  role: Role;
  sel: Selection;
}

/**
 * What a selection shows in the panel: a cell with the ecoregion and biome it
 * lies in, an ecoregion with its biome, or a biome alone. A cell's ecoregion
 * comes from the data where the web store records it (the ecoregion covering
 * most of the cell), else from the boundaries.
 */
export async function expand(sel: Selection): Promise<Row[]> {
  const rows: Row[] = [{ role: roleOf(sel), sel }];
  if (sel.kind === 'region' && sel.scheme === 'biome') return rows;
  let ecoId: string | undefined;
  let biomeId: string | undefined;
  if (sel.kind === 'cell') {
    const d = await load(sel).catch(() => null);
    ecoId = d && isCell(d) ? d.ecoregion?.id : undefined;
    if (!ecoId) {
      const f = await regionAt('ecoregion', sel.lon, sel.lat);
      ecoId = f?.properties.id;
    }
    if (ecoId) {
      await regions('ecoregion');
      const e = regionNames.ecoregion[ecoId];
      rows.push({ role: 'ecoregion', sel: { kind: 'region', scheme: 'ecoregion', id: ecoId, name: e?.name } });
      biomeId = e?.biome;
    }
    if (!biomeId) biomeId = (await regionAt('biome', sel.lon, sel.lat))?.properties.id;
  } else {
    await regions('ecoregion');
    biomeId = regionNames.ecoregion[sel.id]?.biome;
  }
  if (biomeId) rows.push({ role: 'biome', sel: { kind: 'region', scheme: 'biome', id: biomeId, name: biomeName(biomeId) } });
  return rows;
}

/** Two significant digits, for values in trait units. */
export function fmt(v: number): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 100) return Math.round(v).toLocaleString('en-US');
  return Number(v.toPrecision(2)).toString();
}
