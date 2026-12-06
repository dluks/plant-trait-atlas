# Plant trait atlas

Website for the paper "Beyond the mean: a global atlas of plant trait
distributions" and the published global trait maps (Lusk et al. 2026), with an
interactive explorer of the trait distribution maps (20-bin histograms of 37
traits per cell) at `/explore/`. Research in preparation; the data are under embargo until
publication.

- **Stack:** SvelteKit 3 (static adapter), Svelte 5, MapLibre GL JS.
- **Hosting:** GitHub Pages for the app and small files (region histograms,
  boundaries); a public bwSFS S3 bucket for the large files (display layers as
  PMTiles, per-cell histograms as a spatially chunked Zarr), read with HTTP range
  requests.
- **Status:** interface skeleton running on synthetic histograms
  (`src/lib/data/mock.ts`). The real data source replaces it once the data job on
  nemo2 has run.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173 (explorer at /explore/)
npm test           # projection, histogram and URL-state tests
npm run check      # svelte-check
npm run build      # static site in build/
```

Pushing to `main` builds and deploys to Pages (`.github/workflows/deploy.yml`);
set Settings → Pages → Source to "GitHub Actions" once.
The site is served at the custom domain https://planttraits.earth (Settings →
Pages → Custom domain), so the workflow builds it at the root (`BASE_PATH` empty)
with `VITE_SITE_URL=https://planttraits.earth`.

## Data

The explorer reads the web store written by the `web_atlas_10km` stage of
trait-distributions (`pipeline/products/web_atlas_10km`) from object storage:
`meta.json`, `global.json`, `regions/<biome|ecoregion>/<id>.json` and the Zarr
v3 store `cells.zarr` (read with zarrita over HTTP range requests). Its base URL
comes from `VITE_DATA_URL` at build time. The deploy workflow points it at the
public bwSFS bucket, `https://s3.bwsfs.uni-freiburg.de/plant-trait-atlas/10km`
(tenant `frct-plant-traits`, region `fr-repl`); a repository variable `DATA_URL`
overrides that. A local build without it runs on synthetic histograms.

`test/fixtures/atlas/` is a synthetic store in the same layout
(`scripts/make_test_store.py`, needs `zarr>=3`), which the tests serve over
HTTP. Region boundaries live in `static/regions/` (see its README).

## Layout

Routes (all prerendered; links go through `resolve` from `$app/paths`, so the
Pages base path applies):

- `/`: the study page ("Beyond the mean"), with the AGU 2026 poster details and abstract.
- `/studies/`: both studies; `/studies/trait-maps-2026/`: the published Paper 1 page.
  Its figure is cropped from Fig. 3 of the paper (CC BY 4.0) and links to the
  whole figure; both are WebP in `static/figures/`.
- `/data/`, `/about/`: data access and status; project, team and related work.
- `/explore/`: the explorer. It keeps one light theme; the reading pages follow
  the system color scheme and the theme toggle (`src/app.css` holds the tokens).
- `src/routes/+error.svelte`: the not-found page (served as `404.html`).

Code:

- `src/routes/+layout.svelte`: top navigation, theme toggle and footer.
- `src/lib/components/Meta.svelte`: each page's title, description and link
  preview tags, and the canonical link. Previews use `static/og.png` (1200 by
  630). Absolute URLs are built on `VITE_SITE_URL` (default: the Pages address),
  so set it when the site moves to its own domain.
- `src/lib/data/grid.ts`: lon/lat to EPSG:6933 and the cell index, tested
  against PROJ.
- `src/lib/data/source.ts`: the `DataSource` interface (cell, region, bin edges,
  units, global reference). `atlas.ts` reads the web store; `mock.ts` is the
  synthetic preview.
- `src/lib/data/smooth.ts`: the curves the explorer draws by default. Each
  bin's mass becomes a Gaussian (`SMOOTH_SIGMA`, in bin widths) on the
  equal-width bin scale, mirrored back inside at the outer edges, so a curve keeps
  the histogram's area and height scale. Stats are always computed from the bins.
- `src/lib/selection.ts`: view state and its URL encoding (shareable links),
  and the series colors of a cell, ecoregion and biome. An unpinned selection
  never wears a color a pin holds (rule in `slotOf`, `app.svelte.ts`). The chart
  style goes in the URL as `view=bins` only when it is not the default (curves),
  and the last choice is remembered in the browser.
- `src/lib/app.svelte.ts`: the shared state (view, pins and their colors, data source).
- `src/lib/regions.svelte.ts`: the biome and ecoregion boundaries: colors, and
  which ecoregion and biome contain a clicked place.
- `src/lib/load.ts`: histogram loading, and a selection expanded to the cell,
  its ecoregion and its biome.
- `src/lib/ticks.ts`: axis ticks in trait units, the share axis, and whether bin
  edges are log spaced (for the "log scale" axis note).
- `src/lib/components/`: `MapView` (MapLibre map, PMTiles layers, outlines and
  markers), `LayersPanel`, `SelectionPanel`, `CompareDock`, `Histogram`,
  `ChartToggle` (Curves or Bins), `LineKey`, and `CellPair` (the home page figure: the two poster cells in
  `src/lib/data/hook-cells.ts`).
