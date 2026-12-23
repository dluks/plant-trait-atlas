"""Write a small synthetic web store in the exact layout of the
`web_atlas_10km` stage (trait-distributions), for the explorer's tests.

    python scripts/make_test_store.py test/fixtures/atlas   # needs zarr>=3, pmtiles, pillow

Same array names, shapes, dtypes and codecs as the real cells.zarr (sharding
64 x 64, inner 8 x 8, bytes + zstd, index without checksum), but only the cells
around 50° N, 10° E hold data, and every value is synthetic. Also writes two
one-tile PMTiles layers and a tiles.json in the format of `web_atlas_tiles`.
"""

import json
import sys
from pathlib import Path

import numpy as np
import zarr
from zarr.codecs import BytesCodec, ShardingCodec, ZstdCodec

TRAITS = ("X4 X6 X13 X14 X15 X21 X26 X27 X46 X47 X50 X55 X78 X95 X138 X144 X145 X146 X163 X169 "
          "X237 X281 X282 X289 X297 X614 X1080 X3106 X3114 X3117 X3120 gsmax P12 P50 P88 rdmax WUE").split()
HYD = {"gsmax", "P12", "P50", "P88", "rdmax", "WUE"}
GRID = {"crs": "EPSG:6933", "x0": -17367530.44516138, "y0": 7342230.205011206,
        "px": 10000.305432810146, "py": 10001.675800308585, "width": 3474, "height": 1469, "block": 10}
H, W = GRID["height"], GRID["width"]
# Rows/columns 128..191 x 1792..1855: one whole shard, covering central Europe (50° N, 10° E is row 172, column 1833).
R0, C0, N = 128, 1792, 64


def sharding(inner):
    # As in the real store: inner bytes + zstd, index without a checksum.
    return ShardingCodec(chunk_shape=inner, codecs=[BytesCodec(), ZstdCodec(level=5)], index_codecs=[BytesCodec()])


def main(out: str) -> None:
    root = Path(out)
    g = zarr.open_group(root / "cells.zarr", mode="w", zarr_format=3)
    hist = g.create_array("hist", shape=(H, W, 37, 20), dtype="uint16", fill_value=0,
                          chunks=(64, 64, 37, 20), serializer=sharding((8, 8, 37, 20)), compressors=None,
                          dimension_names=["y", "x", "trait", "bin"])
    rr, cc = np.meshgrid(np.arange(N), np.arange(N), indexing="ij")
    centers = (np.arange(20) + 0.5) / 20
    mu = 0.3 + 0.4 * (rr[..., None] / N) + 0.01 * np.arange(37)[None, None, :]
    p = np.exp(-0.5 * ((centers[None, None, None, :] - mu[..., None]) / 0.1) ** 2)
    p /= p.sum(-1, keepdims=True)
    hist[R0:R0 + N, C0:C0 + N] = np.round(p * 65535).astype("uint16")
    for name, dtype, value in [("n_cells", "uint8", 100), ("aoa_broad_frac", "uint8", 100),
                               ("aoa_hyd_frac", "uint8", 40), ("ecoregion", "int32", 80436),
                               ("cv_emd", "uint16", 900)]:
        a = g.create_array(name, shape=(H, W), dtype=dtype, fill_value=0, chunks=(64, 64),
                           serializer=sharding((8, 8)), compressors=None, dimension_names=["y", "x"])
        a[R0:R0 + N, C0:C0 + N] = np.full((N, N), value, dtype=dtype)

    edges = [[10 ** (i / 10) for i in range(21)] for _ in TRAITS]
    meta = {"product": "web_atlas_10km (synthetic test store)", "grid": GRID,
            "traits": [{"id": t, "name": t, "units": "u" + t, "hydraulic": t in HYD,
                        "bin_edges_original": e, "bin_edges_transformed": [i / 20 for i in range(21)]}
                       for t, e in zip(TRAITS, edges)],
            "cv_quality": {"array": "cv_emd", "scale": 100000, "tertiles": [0.008, 0.012]},
            "regions": {"biome": [{"id": 4, "name": "Temperate Broadleaf & Mixed Forests"}],
                        "ecoregion": [{"id": 80436, "name": "Sarmatic mixed forests", "biome": 4}]}}
    (root / "meta.json").write_text(json.dumps(meta))
    flat = [round(1 / 20, 5)] * 20
    def region(rid, name):
        return {"id": rid, "name": name, "n_cells": 1000, "area_km2": 1000.2, "excluded_share_broad": 0.1,
                "excluded_share_hyd": 0.5, "traits": {t: ({"p": None, "p05": None, "p95": None} if t == "WUE" else
                                                         {"p": flat, "p05": [0.01] * 20, "p95": [0.1] * 20}) for t in TRAITS}}
    (root / "regions" / "biome").mkdir(parents=True, exist_ok=True)
    (root / "regions" / "biome" / "4.json").write_text(json.dumps(region(4, "Temperate Broadleaf & Mixed Forests")))
    (root / "global.json").write_text(json.dumps(region("global", "All land")))


def tiles(out: str) -> None:
    """Two tiny PMTiles layers (z0 only) and a tiles.json in the stage's format."""
    import io

    from PIL import Image
    from pmtiles.tile import Compression, TileType, zxy_to_tileid
    from pmtiles.writer import Writer

    root = Path(out) / "tiles"
    root.mkdir(parents=True, exist_ok=True)
    layers = []
    for lid, color in [("pca", (89, 199, 199)), ("trait_X3106", (33, 145, 140)), ("cv", (90, 100, 110))]:
        buf = io.BytesIO()
        Image.new("RGBA", (256, 256), (*color, 255)).save(buf, "WEBP", quality=90)
        with open(root / f"{lid}.pmtiles", "wb") as f:
            w = Writer(f)
            w.write_tile(zxy_to_tileid(0, 0, 0), buf.getvalue())
            w.finalize({"tile_type": TileType.WEBP, "tile_compression": Compression.NONE, "min_zoom": 0, "max_zoom": 0,
                        "min_lon_e7": -1800000000, "min_lat_e7": -850000000, "max_lon_e7": 1800000000,
                        "max_lat_e7": 850000000, "center_zoom": 0, "center_lon_e7": 0, "center_lat_e7": 0}, {})
        layers.append({"id": lid, "file": f"{lid}.pmtiles"})
    Image.new("RGB", (256, 256), (200, 200, 200)).save(root / "pca_key.png")
    layers[0].update(type="bivariate", x_axis={"pc": 1, "name": "Plant size"}, y_axis={"pc": 2, "name": "Cold-dry tolerance"},
                     mask="aoa_hydraulic", key="pca_key.png")
    layers[1].update(type="continuous", trait="X3106", units="m", colors=["#440154", "#21918c", "#fde725"],
                     ticks=[{"value": 0, "label": "0.5"}, {"value": 1, "label": "30"}], vmin=0, vmax=1)
    layers[2].update(type="continuous", title="CV quality: fold disagreement (EMD)", units="fraction of trait range",
                     mask="cells with a fold-disagreement value; other predicted land gray",
                     colors=["#00204d", "#7c7b78", "#ffea46"],
                     ticks=[{"value": 0.004, "label": "0.004"}, {"value": 0.02, "label": "0.02"}], vmin=0.004, vmax=0.02)
    layers.append({"id": "aoa", "type": "categorical", "file": "aoa.pmtiles",
                   "classes": [{"code": 1, "label": "Inside both AOAs", "color": "#cfe8cf"},
                               {"code": 4, "label": "Outside both AOAs", "color": "#4d4d4d"}]})
    (root / "tiles.json").write_text(json.dumps({"format": {"max_zoom": 0}, "layers": layers}))


if __name__ == "__main__":
    main(sys.argv[1])
    tiles(sys.argv[1])
