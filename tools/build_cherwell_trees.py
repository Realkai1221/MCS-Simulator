"""Build the School Field and school-bank crown estimates.

Install numpy, rasterio, pyproj and shapely>=2. Run
python tools/build_cherwell_trees.py --cache /path/to/ea-cache
then python tools/build_world.py. Original EA data stays in the local cache.
"""
import argparse
import gzip
import heapq
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
from urllib.request import urlretrieve
from zipfile import ZipFile

import numpy as np
from pyproj import datadir
from pyproj.transformer import TransformerGroup
import rasterio
from rasterio.windows import Window
from shapely import contains_xy
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

import build_terrain as terrain

ROOT = terrain.ROOT
SOURCE = "https://environment.data.gov.uk/tiles/collections/survey/national_lidar_programme_vom/2023/1/SP5005"
FILENAME = "VOM_SP5005_P_12740_20230402_20230404.tif"
SHA256 = "180ebd0fb68c6b4421e3d6b15e76b0c3e2ed56d9a07b1456b2dc99f979de43b9"
GRID_SHA256 = "5d6ed64d2119952c4c559fa1fccbc594b6520fc3ec3ef2fc10be13202c4384fa"
OG_LICENSE = "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"


def pairs(flat):
    return list(zip(flat[::2], flat[1::2]))


def polygon(rings):
    return Polygon(pairs(rings[0]), [pairs(r) for r in rings[1:]])


def study_area(world):
    field = polygon(next(a["r"] for a in world["areas"] if a["id"] == "w3662793"))
    river = polygon(next(a["r"] for a in world["areas"] if a["id"] == "r1046961")).buffer(0)
    school = unary_union([Polygon(pairs(z["r"])) for z in world["zones"]
                          if z["n"] == "Magdalen College School" and z.get("campus")])
    # The school polygons are simplified for map labels. Use the actual water
    # edge for dry ground and the registered field geometry for the island.
    shore = river.boundary.buffer(18)
    site = field.union(school).intersection(shore).difference(river)
    exclusions = [polygon(b["r"]).buffer(1) for b in world["buildings"]]
    exclusions += [LineString(pairs(r["p"])).buffer(r["w"] / 2 + .65) for r in world["roads"]]
    exclusions += [polygon(b["r"]).buffer(1.4) for b in world["bridges"]]
    exclusions += [polygon(a["r"]).buffer(.65) for a in world["areas"] if a["k"] == 3]
    return site, site.difference(unary_union(exclusions))


def sources(cache, archive):
    cache.mkdir(parents=True, exist_ok=True)
    grid = cache / terrain.GRID
    tile = cache / FILENAME
    if not grid.exists():
        with tempfile.TemporaryDirectory(dir=cache) as temp:
            download = Path(temp) / grid.name
            urlretrieve(terrain.GRID_URL, download)
            if terrain.digest(download) != GRID_SHA256:
                raise ValueError("OSTN15 transformation grid checksum mismatch")
            download.replace(grid)
    if not tile.exists():
        with tempfile.TemporaryDirectory(dir=cache) as temp:
            if archive is None:
                archive = Path(temp) / "tile.zip"
                urlretrieve(SOURCE, archive)
            extracted = Path(temp) / FILENAME
            with ZipFile(archive) as zipped:
                extracted.write_bytes(zipped.read(FILENAME))
            if terrain.digest(extracted) != SHA256:
                raise ValueError("Review the changed EA Vegetation Object Model before rebuilding")
            extracted.replace(tile)
    if terrain.digest(grid) != GRID_SHA256 or terrain.digest(tile) != SHA256:
        raise ValueError("Cached vegetation tile or OSTN15 grid checksum mismatch")
    datadir.append_data_dir(str(cache))
    group = TransformerGroup("EPSG:4258", "EPSG:27700", always_xy=True)
    if not group.best_available or "(2)" not in group.transformers[0].description:
        raise ValueError("OSTN15 is required to align the vegetation and terrain")
    return tile, group.transformers[0]


def survey_grid(tile, projection, site, origin):
    # A halo lets crowns lean beyond a bank and compete with opposite-bank crowns.
    x0, z0, x1, z1 = site.bounds
    xs = np.arange(math.floor(x0)-19, math.ceil(x1)+20)
    zs = np.arange(math.floor(z0)-19, math.ceil(z1)+20)
    x, z = np.meshgrid(xs, zs)
    lat, lon = origin
    kz = math.radians(1)*6378137
    kx = kz*math.cos(math.radians(lat))
    east, north = projection.transform(lon+x/kx, lat-z/kz)
    with rasterio.open(tile) as src:
        if src.crs.to_epsg() != 27700 or src.res != (1, 1):
            raise ValueError("Expected the EA 1 m British National Grid product")
        col, row = ~src.transform * (east,north)
        col, row = np.floor(col).astype(int), np.floor(row).astype(int)
        a, b = col.min(), row.min()
        window = Window(a, b, col.max()-a+1, row.max()-b+1)
        raster = src.read(1, window=window, masked=True).filled(0)
        h = raster[row-b, col-a]
    # VOM is already in metres above local ground. Do not subtract a DTM.
    return xs,zs,np.where((h >= 2.5) & (h < 55),h,0)


def mapped_nodes(origin):
    with gzip.open(ROOT / "data/oxford.osm.json.gz") as f:
        records = json.load(f)["elements"]
    lat, lon = origin
    kz = math.radians(1)*6378137
    kx = kz*math.cos(math.radians(lat))
    return {(round((n["lon"]-lon)*kx,1), round((lat-n["lat"])*kz,1)): n["id"] for n in records
            if n["type"] == "node" and n.get("tags",{}).get("natural") == "tree"}


def mapped_stems(origin):
    return set(mapped_nodes(origin))


def smooth(h):
    # Separable 5 m binomial smoothing suppresses small branch-tip maxima.
    result = h
    for axis in (0,1):
        result = sum(w*np.roll(result,i-2,axis) for i,w in enumerate((1,4,6,4,1)))/16
    result[[0,-1],:] = result[:,[0,-1]] = 0
    return result


def markers(h, smoothed, xs, zs, stems):
    # Keep corroborated mapped trunks even if the VOM apex is off-centre.
    seeds = []
    for x,z in sorted(stems):
        ix, iz = round(x-xs[0]), round(z-zs[0])
        if not (6<=ix<len(xs)-6 and 6<=iz<len(zs)-6):
            continue
        patch = smoothed[iz-5:iz+6,ix-5:ix+6]
        jj,ii = np.ogrid[-5:6,-5:6]
        score = patch - .30*(ii*ii+jj*jj)
        for mz,mx,_ in seeds:
            score[(iz+jj-mz)**2 + (ix+ii-mx)**2 < 5] = -100
        r,c = np.unravel_index(np.argmax(score),score.shape)
        if score[r,c]>=2.8 and patch[r,c]>=3.5:
            seeds.append((iz+r-5,ix+c-5,(x,z)))
    max3 = np.maximum.reduce([np.roll(smoothed,(i,j),(0,1)) for i in (-1,0,1) for j in (-1,0,1)])
    rz,cx = np.where((smoothed==max3) & (smoothed>=3.7) & (h>=4))
    for k in np.argsort(-smoothed[rz,cx],kind="stable"):
        r,c = int(rz[k]),int(cx[k])
        # A taller crown can carry several local branch peaks. Separate compact
        # crowns at 4 m, while resolving only distinct tops in mature cover.
        spacing = min(7.8, max(4.2,.35*smoothed[r,c]))
        if all((mr-r)**2+(mc-c)**2 >= spacing**2 for mr,mc,_ in seeds):
            seeds.append((r,c,None))
    return seeds


def watershed(h, smoothed, seeds):
    # Highest connecting saddle wins; geodesic distance breaks ties on flat plateaux.
    labels = np.full(h.shape,-1,dtype=np.int32)
    queue = []
    for i,(r,c,_) in enumerate(seeds):
        heapq.heappush(queue,(-float(smoothed[r,c]),0,i,r,c))
        labels[r,c] = i
    nr,nc = h.shape
    while queue:
        level,dist,i,r,c = heapq.heappop(queue)
        for dr,dc in ((-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)):
            rr,cc = r+dr,c+dc
            if not (0<rr<nr-1 and 0<cc<nc-1) or labels[rr,cc]>=0 or h[rr,cc]<2.5:
                continue
            labels[rr,cc]=i
            heapq.heappush(queue,(max(level,-float(smoothed[rr,cc])),dist+1,i,rr,cc))
    return labels


def crown_ellipse(points, heights, top):
    weights = .5 + .5 * heights / top
    center = np.average(points, axis=0, weights=weights)
    variance, axes = np.linalg.eigh(np.cov(points.T, aweights=weights))
    if variance[0] < .12:
        return None
    low, high = np.percentile((points - center) @ axes, [2, 98], axis=0)
    radii = (high - low) / 2 + .45
    minor, major = sorted(radii)
    if major < 1.5 or minor < 1.0:
        return None
    major_axis = axes[:, np.argmax(radii)]
    angle = math.atan2(major_axis[1], major_axis[0]) % math.pi
    center += axes @ ((low + high) / 2)
    return center, major, minor, angle


def fit_crowns(world, tile, projection):
    site, safe = study_area(world)
    xs, zs, h = survey_grid(tile, projection, site, world["origin"])
    x, z = np.meshgrid(xs, zs)
    dry = contains_xy(safe, x, z)
    smoothed = smooth(h)
    stems = mapped_stems(world["origin"])
    seeds = markers(h, smoothed, xs, zs, stems)
    labels = watershed(h, smoothed, seeds)
    crowns, retained = [], set()
    roots = []
    for label, (row, col, stem) in enumerate(seeds):
        # Limit lateral influence from very low branches joining unrelated trees.
        near_peak = (x - xs[col])**2 + (z - zs[row])**2 <= 16**2
        rows, cols = np.where((labels == label) & near_peak)
        if rows.size < 10:
            continue
        heights = h[rows, cols]
        top = np.percentile(heights, 97.5)
        canopy = heights >= max(2.5, .20 * top)
        rows, cols = rows[canopy], cols[canopy]
        if rows.size < 9 or top < 4:
            continue
        points = np.column_stack((xs[cols], zs[rows]))
        ellipse = crown_ellipse(points, h[rows, cols], top)
        if ellipse is None:
            continue
        center, major, minor, angle = ellipse
        if stem:
            if not safe.covers(Point(stem)):
                continue
            root = np.array(stem)
        else:
            candidates = points[dry[rows, cols]]
            if len(candidates) < max(4, .18 * len(rows)):
                continue
            squared_distances = np.sum((candidates - center)**2, axis=1)
            root = candidates[np.argmin(squared_distances)]
            if math.dist(root, center) > min(5.5, .62 * major):
                continue
        # Exact OSM stems take priority in close pairs. Otherwise, retain distinct
        # survey-supported crowns with room for independent roots on dry ground.
        min_spacing = 1.3 if stem else 3.1
        if any(math.dist(p, root) < min_spacing for p in roots):
            continue
        roots.append(root)
        if stem:
            retained.add(stem)
        dx, dz = center - root
        dimensions = [round(float(n), 1) for n in (*root, top, major, minor)]
        crowns.append([*dimensions, round(angle, 3), round(float(dx), 1), round(float(dz), 1)])
    original = zip(world["trees"][::4], world["trees"][1::4])
    replaces = [p for p in original if p in retained or (p not in stems and site.covers(Point(p)))]
    return sorted(crowns), sorted(replaces), [round(n, 1) for n in site.bounds]


def build(cache, archive, baseline):
    tile, projection = sources(cache, archive)
    with tempfile.TemporaryDirectory() as temp:
        if not baseline:
            baseline = Path(temp) / "world.json"
            subprocess.run([sys.executable, str(ROOT / "tools/build_world.py"),
                            "--without-vegetation-survey", "--output", str(baseline)], check=True)
        world = json.loads(baseline.read_text())
    crowns, replaces, bounds = fit_crowns(world, tile, projection)
    asset = {
        "version": 1, "source": SOURCE, "survey": "P_12740", "start": "2023-04-02", "end": "2023-04-04",
        "sourceSHA256": SHA256, "attribution": "© Environment Agency copyright and/or database right 2022.",
        "license": OG_LICENSE, "mapAttribution": "© OpenStreetMap contributors", "bounds": bounds,
        "columns": ["rootX", "rootZ", "height", "majorRadius", "minorRadius", "angle", "crownDX", "crownDZ"],
        "crowns": crowns, "replaces": replaces,
    }
    out = ROOT / "data/cherwell-tree-survey.json"
    out.write_text(json.dumps(asset, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"{len(crowns)} local crowns; {len(replaces)} original roots superseded; {out.stat().st_size} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "oxford-ea-sp50nw")
    parser.add_argument("--archive", type=Path, help="Use an existing SP5005 2023 VOM zip")
    parser.add_argument("--baseline", type=Path, help="Use a world file built without the vegetation survey")
    args = parser.parse_args()
    build(args.cache.resolve(), args.archive, args.baseline)
