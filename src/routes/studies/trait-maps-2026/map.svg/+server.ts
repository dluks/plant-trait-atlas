import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { RequestHandler } from './$types';

/**
 * The illustration on the Paper 1 page: the biome outlines in an Equal Earth
 * projection, each biome in a fixed stand-in shade of viridis. Written once at
 * build time as a static SVG, so the page ships no boundary file.
 */
export const prerender = true;

const A1 = 1.340264;
const A2 = -0.081106;
const A3 = 0.000893;
const A4 = 0.003796;
const M = Math.sqrt(3) / 2;

function equalEarth(lon: number, lat: number): [number, number] {
  const l = (lon * Math.PI) / 180;
  const t = Math.asin(M * Math.sin((lat * Math.PI) / 180));
  const t2 = t * t;
  const t6 = t2 * t2 * t2;
  const x = (l * Math.cos(t)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
  const y = t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
  return [x, -y];
}

// A fixed stand-in shade per biome, for the illustration only.
const SHADE: Record<string, number> = { 1: 0.778, 2: 0.167, 3: 0.37, 4: 0.536, 5: 0.253, 6: 0.339, 7: 0.315, 8: 0.465, 9: 1, 10: 0.427, 11: 0.226, 12: 0.356, 13: 0, 14: 0.584 };
const VIRIDIS = ['#440154', '#482475', '#414487', '#355f8d', '#2a788e', '#21918c', '#22a884', '#44bf70', '#7ad151', '#bddf26', '#fde725'];
function viridis(t: number): string {
  const x = Math.max(0, Math.min(1, t)) * 10;
  const i = Math.min(9, Math.floor(x));
  const f = x - i;
  const a = [1, 3, 5].map((j) => parseInt(VIRIDIS[i].slice(j, j + 2), 16));
  const b = [1, 3, 5].map((j) => parseInt(VIRIDIS[i + 1].slice(j, j + 2), 16));
  return '#' + a.map((v, j) => Math.round(v + (b[j] - v) * f).toString(16).padStart(2, '0')).join('');
}

type Ring = [number, number][];
interface Feature {
  properties: { id: string | number };
  geometry: { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] };
}

export const GET: RequestHandler = async () => {
  const fc = JSON.parse(await readFile(resolve('static/regions/biomes.geojson'), 'utf8')) as { features: Feature[] };
  const W = 720;
  const H = 340;
  const pad = 8;
  const projected = fc.features.map((f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    return { id: String(f.properties.id), rings: polys.flat().map((r) => r.map(([lon, lat]) => equalEarth(lon, lat))) };
  });
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of projected)
    for (const r of f.rings)
      for (const [x, y] of r) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  const k = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = (W - k * (x1 - x0)) / 2;
  const oy = (H - k * (y1 - y0)) / 2;
  const paths = projected.map((f) => {
    let d = '';
    for (const r of f.rings) {
      const pts: string[] = [];
      let last: [number, number] | null = null;
      for (const [x, y] of r) {
        const p: [number, number] = [ox + k * (x - x0), oy + k * (y - y0)];
        // Points closer than about a pixel add bytes and no visible detail.
        if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 1) continue;
        pts.push(`${p[0].toFixed(1)} ${p[1].toFixed(1)}`);
        last = p;
      }
      if (pts.length > 2) d += `M${pts.join('L')}Z`;
    }
    return `<path fill="${viridis(SHADE[f.id] ?? 0.5)}" d="${d}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${paths.join('')}</svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
};
