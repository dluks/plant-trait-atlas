import { BIOMES } from './biomes';

/**
 * The two 1 km cells of the AGU 2026 poster, Box 1: predicted plant height
 * with the same community-weighted mean and different distributions.
 *
 * Source: product try6-hyd_hist_pow-xf_1km_kl_b20 (histograms.zarr, DVC
 * 574192ca1e604179e86432b3eec38591.dir), via the poster's hook-cell search
 * (hook_cells_clean_any.json, best_pairs, CWM class 60). `p` holds the 20 bin
 * masses; the bins are equal width on the power-transformed scale, and
 * `EDGES_M` gives their edges back in meters. Copied as delivered.
 */
export interface HookCell {
  name: string;
  biome: string;
  lat: number;
  lon: number;
  /** community-weighted mean in meters */
  meanM: number;
  p: number[];
}

export const EDGES_M = [0.03522, 0.12122, 0.21884, 0.33031, 0.45846, 0.60683, 0.78002, 0.98401, 1.22673, 1.51886, 1.8751, 2.31614, 2.87184, 3.58671, 4.52953, 5.81133, 7.62129, 10.3045, 14.5486, 21.8992, 36.49294];

export const HOOK_CELLS: [HookCell, HookCell] = [
  {
    name: 'Croatia',
    biome: BIOMES[3], // "Temperate Broadleaf & Mixed Forests" in the source
    lat: 44.24786,
    lon: 15.88357,
    meanM: 4.9726,
    p: [0.074127, 0.133408, 0.121857, 0.127319, 0.082611, 0.041122, 0.028137, 0.020523, 0.015121, 0.013046, 0.019958, 0.026917, 0.018234, 0.025436, 0.013351, 0.016846, 0.017136, 0.046432, 0.086304, 0.072113]
  },
  {
    name: 'Eastern Cape, South Africa',
    biome: BIOMES[11], // "Mediterranean" in the source
    lat: -33.93505,
    lon: 25.21161,
    meanM: 4.9688,
    p: [0.019135, 0.032899, 0.038743, 0.059893, 0.057909, 0.056032, 0.05298, 0.057878, 0.052278, 0.053468, 0.057482, 0.04471, 0.045518, 0.043275, 0.041078, 0.02884, 0.06505, 0.103275, 0.068178, 0.021378]
  }
];
