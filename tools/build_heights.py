"""Sample 1 m Environment Agency LiDAR for Oxford buildings and mapped trees.

With the requirements for build_terrain.py and Shapely 2 installed, run:
  python tools/build_world.py
  python tools/build_heights.py --cache /tmp/oxford-ea-sp50nw
  python tools/build_world.py

The first step refreshes the footprint geometry if the OSM source has changed.
The persisted estimates are tied to each exact geometry or tree position. The
ordinary world build uses the checked-in height data and requires no GIS tools.
"""
import argparse
from contextlib import ExitStack
import gzip
import json
import math
from pathlib import Path
import tempfile
from urllib.request import urlretrieve
from zipfile import ZipFile

import numpy as np
from pyproj import datadir
from pyproj.transformer import TransformerGroup
import rasterio
from rasterio.features import geometry_mask
from rasterio.mask import geometry_window
from shapely.geometry import Point, Polygon, mapping
from shapely.strtree import STRtree

import build_terrain as terrain
from build_world import SRC, OUT, SURVEY_HEIGHTS, protected_building_height, survey_key

SURFACES = {
    "last": ("last_return_dsm", "SP50nw_LZ_DSM_1m.tif",
             "4f985d00550aa21e330c73c01269cc7084156f28cb1eb4f4219f0d0a208e5af1"),
    "first": ("first_return_dsm", "SP50nw_FZ_DSM_1m.tif",
              "1ccfea4476965f40debeb79ab3249f8d5a440ed9538b8a2eebbba1559f709853"),
}
BASE = "https://environment.data.gov.uk/tiles/collections/survey/lidar_composite_"


def surface(cache, kind):
    product, filename, checksum = SURFACES[kind]
    path = cache / filename
    if not path.exists():
        with tempfile.TemporaryDirectory() as stage:
            zip_path = Path(stage) / "surface.zip"
            urlretrieve(f"{BASE}{product}/2022/1/SP5005", zip_path)
            with ZipFile(zip_path) as source:
                path.write_bytes(source.read(filename))
    if terrain.digest(path) != checksum:
        raise ValueError(f"The published surface for {kind} returns has changed.")
    return path


def relative_samples(rasters, shape):
    """Read matching cells, preserving polygon holes and source no-data masks."""
    boundary = mapping(shape)
    try:
        window = geometry_window(rasters[0], [boundary])
    except rasterio.errors.WindowError:
        return np.empty((2, 0))
    mask = geometry_mask([boundary], out_shape=(round(window.height), round(window.width)),
                         transform=rasters[0].window_transform(window), invert=True)
    values = [r.read(1, window=window, masked=True).astype("float64").filled(np.nan)[mask] for r in rasters]
    ground, last, first = values
    return np.array([last - ground, first - ground])


def roof_height(rasters, footprint):
    # Stay clear of footprint edges and courtyard walls, where a 1 m cell can
    # contain pavement, overhanging branches, a roof or several surfaces.
    interior = footprint.buffer(-1.5)
    if interior.is_empty or interior.area < 15:
        return None
    last, first = relative_samples(rasters, interior)
    # Roofs normally have a single strong surface. Branches over roofs commonly
    # produce separated first and last returns. Reject incoherent footprints.
    valid = (last >= 2.5) & (last < 65) & (np.abs(first - last) <= 1.5)
    if len(last) < 15 or valid.sum() < max(15, 0.80 * len(last)):
        return None
    q15, median, q85, q97 = np.percentile(last[valid], [15, 50, 85, 97])
    if q85 - q15 > max(6, 0.5 * median) or q97 - q85 > max(3.5, 0.25 * median):
        return None
    return round(float(q85), 1)


def canopy_height(rasters, point, buildings):
    # Roofs also give high first returns. Omit mapped trees whose crown sample
    # could overlap a mapped building. Generated tree rows/scatter are never used.
    if buildings.query(point.buffer(4.5), predicate="intersects").size:
        return None
    _, crown = relative_samples(rasters, point.buffer(3.5))
    valid = crown[(crown >= 3.5) & (crown <= 42)]
    if len(crown) < 24 or len(valid) < 0.75 * len(crown):
        return None
    q25, q75, q85, q97 = np.percentile(valid, [25, 75, 85, 97])
    if q75 - q25 < 0.80 or q85 - q25 > 10 or q97 - q85 > 4:
        return None
    return round(float(q85), 1)


def build(cache):
    ground = terrain.sources(cache)
    surfaces = [surface(cache, kind) for kind in ("last", "first")]
    datadir.append_data_dir(str(cache))
    group = TransformerGroup("EPSG:4258", "EPSG:27700", always_xy=True)
    if not group.best_available or "(2)" not in group.transformers[0].description:
        raise ValueError("OSTN15 transformation is required")
    project = group.transformers[0].transform
    with gzip.open(SRC) as source:
        records = json.load(source)["elements"]
    osm = {e["type"][0] + str(e["id"]): e for e in records if e.get("tags")}
    world = json.loads(OUT.read_text())
    lat0, lon0 = world["origin"]
    kz = math.radians(1) * 6378137
    kx = kz * math.cos(math.radians(lat0))

    def projected_ring(ring):
        return [project(lon0 + x/kx, lat0 - z/kz) for x, z in zip(ring[::2], ring[1::2])]

    roofs, trees, footprints = {}, {}, []
    with ExitStack() as stack:
        rasters = [stack.enter_context(rasterio.open(path)) for path in [ground, *surfaces]]
        if any((r.crs, r.transform, r.shape) != (rasters[0].crs, rasters[0].transform, rasters[0].shape)
               for r in rasters[1:]):
            raise ValueError("The surface and bare-earth grids must be co-registered")
        for record in world["buildings"]:
            rings = [projected_ring(r) for r in record["r"]]
            footprint = Polygon(rings[0], rings[1:])
            if not footprint.is_valid:
                footprint = footprint.buffer(0)
            if footprint.is_empty:
                continue
            footprints.append(footprint)
            element = osm[record["id"]]
            if protected_building_height(element):
                continue
            estimate = roof_height(rasters, footprint)
            if estimate is not None:
                roofs[survey_key(record["id"], record["r"])] = estimate
        index = STRtree(footprints)
        for key, element in osm.items():
            tags = element["tags"]
            if element["type"] != "node" or tags.get("natural") != "tree" or "height" in tags:
                continue
            point = Point(*project(element["lon"], element["lat"]))
            estimate = canopy_height(rasters, point, index)
            if estimate is not None:
                trees[survey_key(key, [element["lat"], element["lon"]])] = estimate
    meta = {
        "source": "Environment Agency 2022 1 m LiDAR composites, tile SP50nw, survey P_10719",
        "localSurveyDate": "2020-03-15", "units": "metres above local ground",
        "ground": terrain.TILE,
        "lastReturn": f"{BASE}last_return_dsm/2022/1/SP5005",
        "firstReturn": f"{BASE}first_return_dsm/2022/1/SP5005",
        "attribution": "© Environment Agency copyright and/or database right 2022. All rights reserved.",
        "licence": "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
    }
    payload = {"metadata": meta, "buildings": dict(sorted(roofs.items())), "trees": dict(sorted(trees.items()))}
    SURVEY_HEIGHTS.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(roofs)} roof-height estimates and {len(trees)} mapped crown-height estimates")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "oxford-ea-sp50nw")
    build(parser.parse_args().cache.resolve())
