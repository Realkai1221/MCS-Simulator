#!/usr/bin/env python3
"""Resample the EA bare-earth survey onto the game's north-up, metre-based grid.

Install numpy rasterio pyproj in a virtual environment, then run
python tools/build_terrain.py [--cache /path/to/tile-cache].
Only the small Oxford crop is published. Original downloads stay in the cache.
"""
import argparse
import hashlib
import json
import math
import tempfile
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import rasterio
from pyproj import datadir
from pyproj.transformer import TransformerGroup
from rasterio.windows import Window

ROOT = Path(__file__).resolve().parents[1]
TILE = "https://environment.data.gov.uk/tiles/collections/survey/lidar_composite_dtm/2022/1/SP5005"
TIFF = "SP50nw_DTM_1m.tif"
GRID = "uk_os_OSTN15_NTv2_OSGBtoETRS.tif"
GRID_URL = "https://cdn.proj.org/" + GRID
CHECKSUM = "359eff1fbeab130cde4816b53e2c7b520fc6e513453f5ecddeef9a290b3cc14c"
STEP = 2
DATUM = 55


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def sources(cache):
    cache.mkdir(parents=True, exist_ok=True)
    tiff, grid = cache / TIFF, cache / GRID
    if not tiff.exists():
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / "tile.zip"
            urllib.request.urlretrieve(TILE, archive)
            with zipfile.ZipFile(archive) as tile:
                tiff.write_bytes(tile.read(TIFF))
    if not grid.exists():
        urllib.request.urlretrieve(GRID_URL, grid)
    if digest(tiff) != CHECKSUM:
        raise ValueError("The published survey tile changed. Review its version and checksum.")
    if digest(grid) != "5d6ed64d2119952c4c559fa1fccbc594b6520fc3ec3ef2fc10be13202c4384fa":
        raise ValueError("The published OSTN15 transformation grid changed.")
    return tiff


def build(cache):
    tiff = sources(cache)
    datadir.append_data_dir(str(cache))
    group = TransformerGroup("EPSG:4258", "EPSG:27700", always_xy=True)
    if not group.best_available or "(2)" not in group.transformers[0].description:
        raise RuntimeError("The OSTN15 transformation is required to align Oxford's map and terrain.")
    to_bng = group.transformers[0]
    data_dir = ROOT / "web" / "data"
    world = json.loads((data_dir / "world.json").read_text())
    west, north, east, south = world["bounds"]
    # Carry the surface beyond the playable boundary so distant views keep their relief.
    xs = np.arange(math.floor((west-32)/STEP)*STEP, math.ceil((east+32)/STEP)*STEP+1, STEP)
    zs = np.arange(math.floor((north-32)/STEP)*STEP, math.ceil((south+32)/STEP)*STEP+1, STEP)
    x, z = np.meshgrid(xs, zs)
    latitude, longitude = world["origin"]
    metres_per_degree = 6378137 * math.pi / 180
    lons = longitude + x / (metres_per_degree * math.cos(math.radians(latitude)))
    lats = latitude - z / metres_per_degree
    eastings, northings = to_bng.transform(lons, lats)

    with rasterio.open(tiff) as ds:
        # The affine maps to pixel corners. Elevations are sampled at pixel centres.
        cols, rows = ~ds.transform * (eastings, northings)
        cols, rows = cols - .5, rows - .5
        c0, r0 = int(cols.min()), int(rows.min())
        win = Window(c0, r0, int(cols.max())-c0+2, int(rows.max())-r0+2)
        samples = ds.read(1, window=win, masked=True)
        if np.ma.getmaskarray(samples).any():
            raise ValueError("Missing survey samples in the Oxford crop.")
        samples = samples.data
        cols, rows = cols-c0, rows-r0
        ix, iz = cols.astype(int), rows.astype(int)
        fx, fz = cols-ix, rows-iz
        top = samples[iz, ix]*(1-fx) + samples[iz, ix+1]*fx
        bottom = samples[iz+1, ix]*(1-fx) + samples[iz+1, ix+1]*fx
        heights = top*(1-fz) + bottom*fz
    cm = np.rint((heights-DATUM)*100).astype("<i2")
    binary = data_dir / "oxford-terrain.i16"
    binary.write_bytes(cm.tobytes(order="C"))
    # Five locations in the two channels by School Field; the DTM records the
    # water surface here, not the underwater bed. Keep the rendered river level.
    channel_points = [(-58,-26), (-88,-22), (-66,10), (-78,60), (-86,96)]
    surface_samples = [heights[(z-zs[0])//STEP, (x-xs[0])//STEP] for x,z in channel_points]
    metadata = {
        "format": "signed little-endian 16-bit centimetres, row-major north to south",
        "file": binary.name, "width": len(xs), "height": len(zs),
        "x0": int(xs[0]), "z0": int(zs[0]), "spacing": STEP, "datumODN": DATUM,
        "waterLevelODN": round(float(np.median(surface_samples)), 2),
        "rangeODN": [round(float(heights.min()), 2), round(float(heights.max()), 2)],
        "source": "Environment Agency LIDAR Composite DTM 2022, 1 metre, SP50nw",
        "survey": "P_10719", "localSurveyDate": "2020-03-15", "sourceURL": TILE,
        "catalogue": "https://environment.data.gov.uk/dataset/13787b9a-26a4-4775-8523-806d13af58fc",
        "sourceCRS": "EPSG:27700", "verticalDatum": "Ordnance Datum Newlyn",
        "transform": "ETRS89 to British National Grid using OSTN15",
        "sourceSHA256": CHECKSUM, "sha256": digest(binary),
        "attribution": "© Environment Agency copyright and/or database right 2022.",
        "license": "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
    }
    (data_dir / "oxford-terrain.json").write_text(json.dumps(metadata, indent=2, ensure_ascii=False)+"\n")
    print(f"{len(xs)} × {len(zs)} samples, {metadata['rangeODN']} m ODN, water {metadata['waterLevelODN']} m ODN")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "oxford-ea-sp50nw")
    build(p.parse_args().cache.resolve())
