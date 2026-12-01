import { asset } from '$app/paths';
import { BIOME_COLORS, BIOMES } from './data/biomes';
import type { RegionScheme } from './data/source';

/**
 * The biome and ecoregion boundaries in static/regions/ (Olson et al. 2001),
 * shared by the map (its GeoJSON sources) and the selection panel (which
 * ecoregion and biome a clicked cell lies in, and region names for the URL).
 */
type Ring = [number, number][];
type Polygon = Ring[];
export interface RegionFeature {
  type: 'Feature';
  geometry: { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] };
  properties: { id: string; name: string; biome?: number; shade?: number; fill?: string };
}
export interface RegionCollection {
  type: 'FeatureCollection';
  features: RegionFeature[];
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A biome color made lighter or darker by a step, for neighboring ecoregions of one biome. */
function shadeColor(hex: string, step: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  l = clamp(l + (step - 2) * 0.04, 0.1, 0.93);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const rgb = s === 0 ? [l, l, l] : [hue(h + 1 / 3), hue(h), hue(h - 1 / 3)];
  return '#' + rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}

export const biomeColor = (id: string | number) => BIOME_COLORS[Number(id) - 1] ?? '#9aa4ad';
export const biomeName = (id: string | number) => BIOMES[Number(id) - 1] ?? `Biome ${id}`;

const parts = (f: RegionFeature): Polygon[] => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);

/** The atlas has no data south of 60° S: polygons lying wholly there (Antarctica) are dropped. */
const SOUTH_LIMIT = -60;
function withoutAntarctica(data: RegionCollection): RegionCollection {
  const features: RegionFeature[] = [];
  for (const f of data.features) {
    const kept = parts(f).filter((poly) => poly[0].some(([, y]) => y > SOUTH_LIMIT));
    if (!kept.length) continue;
    f.geometry = kept.length === 1 ? { type: 'Polygon', coordinates: kept[0] } : { type: 'MultiPolygon', coordinates: kept };
    features.push(f);
  }
  return { ...data, features };
}

/** Even-odd ray casting over every ring of one polygon (holes included). */
function inPolygon(poly: Polygon, x: number, y: number): boolean {
  let inside = false;
  for (const ring of poly) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

function centroid(ring: Ring): [number, number] {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a += f;
    cx += (ring[j][0] + ring[i][0]) * f;
    cy += (ring[j][1] + ring[i][1]) * f;
  }
  return a ? [cx / (3 * a), cy / (3 * a)] : ring[0];
}
const ringArea = (ring: Ring) => Math.abs(ring.reduce((s, p, i) => s + (ring[(i + 1) % ring.length][0] - p[0]) * (ring[(i + 1) % ring.length][1] + p[1]), 0)) / 2;

interface Indexed {
  data: RegionCollection;
  byId: Map<string, RegionFeature>;
  boxes: [number, number, number, number][];
}

const cache: Partial<Record<RegionScheme, Promise<Indexed | null>>> = {};

/** Region names and an ecoregion's biome, for labels; filled in as the files load. */
export const regionNames = $state<Record<RegionScheme, Record<string, { name: string; biome?: string }>>>({ biome: {}, ecoregion: {} });

/** Load one boundary file once, with display colors and a bounding-box index. */
export function regions(scheme: RegionScheme): Promise<Indexed | null> {
  return (cache[scheme] ??= (async () => {
    const res = await fetch(asset(`regions/${scheme}s.geojson` as Parameters<typeof asset>[0])).catch(() => null);
    if (!res?.ok) return null;
    const data = withoutAntarctica((await res.json()) as RegionCollection);
    const byId = new Map<string, RegionFeature>();
    const names: Record<string, { name: string; biome?: string }> = {};
    const boxes = data.features.map((f) => {
      const p = f.properties;
      p.id = String(p.id);
      if (scheme === 'biome') {
        p.name = biomeName(p.id);
        p.fill = biomeColor(p.id);
      } else p.fill = shadeColor(biomeColor(p.biome ?? 0), Number(p.shade ?? 2));
      byId.set(p.id, f);
      names[p.id] = { name: p.name, biome: p.biome === undefined ? undefined : String(p.biome) };
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const poly of parts(f))
        for (const [x, y] of poly[0]) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      return [x0, y0, x1, y1] as [number, number, number, number];
    });
    regionNames[scheme] = names;
    return { data, byId, boxes };
  })());
}

/** A region's bounding box as [west, south, east, north], or null when it is unknown. */
export async function boundsOf(scheme: RegionScheme, id: string): Promise<[number, number, number, number] | null> {
  const r = await regions(scheme);
  const f = r?.byId.get(id);
  return r && f ? r.boxes[r.data.features.indexOf(f)] : null;
}

/** The region of a scheme that contains a point, if any. */
export async function regionAt(scheme: RegionScheme, lon: number, lat: number): Promise<RegionFeature | null> {
  const r = await regions(scheme);
  if (!r) return null;
  for (let i = 0; i < r.data.features.length; i++) {
    const [x0, y0, x1, y1] = r.boxes[i];
    if (lon < x0 || lon > x1 || lat < y0 || lat > y1) continue;
    if (parts(r.data.features[i]).some((poly) => inPolygon(poly, lon, lat))) return r.data.features[i];
  }
  return null;
}

/**
 * Where a region's dot goes on the map: the middle of the patch that holds
 * `near` (the clicked place), or of the region's largest patch.
 */
export async function anchorOf(scheme: RegionScheme, id: string, near?: [number, number]): Promise<[number, number] | null> {
  const f = (await regions(scheme))?.byId.get(id);
  if (!f) return null;
  const ps = parts(f);
  const hit = near && ps.find((poly) => inPolygon(poly, near[0], near[1]));
  const poly = hit ?? ps.reduce((a, b) => (ringArea(b[0]) > ringArea(a[0]) ? b : a));
  const c = centroid(poly[0]);
  if (inPolygon(poly, c[0], c[1])) return c;
  return near && hit ? near : poly[0][0];
}
