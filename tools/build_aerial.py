"""Rebuild the georeferenced Oxford aerial photograph used by the map and terrain.

From the repository root, using a temporary virtual environment:
  python -m pip install ecw2tiff==0.2.0 Pillow==13.0.0 pyproj==3.8.0
  python tools/build_aerial.py --cache /tmp/mcs-aerial-source

The Environment Agency's public 2014 RGB archive contains multiple ECW tiles.
We verify and decode the four required source files locally. A small reprojection
mesh uses the same WGS84-to-game coordinates as build_world.py and the official
OSTN15 grid for the British National Grid coordinates of each source pixel.
"""

import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import shutil
import ssl
from tempfile import TemporaryDirectory
from urllib.request import urlopen
from zipfile import ZipFile

import certifi
from ecw2tiff import EcwReader
from PIL import Image, ImageEnhance
from pyproj import datadir
from pyproj.transformer import TransformerGroup

DATA = Path(__file__).resolve().parents[1] / "web" / "data"
ARCHIVE = ("https://environment.data.gov.uk/tiles/collections/survey/"
           "vertical_aerial_photography_tiles_irrgb/2014/0.2/SP5005")
GRID = "uk_os_OSTN15_NTv2_OSGBtoETRS.tif"
GRID_HASH = "5d6ed64d2119952c4c559fa1fccbc594b6520fc3ec3ef2fc10be13202c4384fa"
TILES = {
    "SP5105": ("00061064", "110be5f206b8429e0f5c04098b60efecedd0413cd18fcf8dd0a2d602ff00b24f"),
    "SP5106": ("00060945", "ea70b1e428dc9234b7ffdae409011d8a4809b194cd1e1d7ec88fe9d3733bc877"),
    "SP5205": ("00061213", "f2443203f5573b3a5a8e6e8eddb5de09719473c32c971dd55abffefc29dc8c85"),
    "SP5206": ("00061053", "4a47baab981ed2478fe4d4e2597a6b247861d68d9c631cac93b555ef05c868da"),
}
PIXEL = 0.2
MAX_SIDE = 4096


def download(url, path):
    if not path.exists():
        temp = path.with_suffix(".part")
        with urlopen(url, timeout=90, context=ssl.create_default_context(cafile=certifi.where())) as src:
            with temp.open("wb") as out:
                shutil.copyfileobj(src, out)
        temp.replace(path)
    return path


def check(content, expected, name):
    if sha256(content).hexdigest() != expected:
        raise ValueError(f"Unexpected checksum for {name}")


def projection(cache, origin):
    grid = download("https://cdn.proj.org/" + GRID, cache / GRID)
    check(grid.read_bytes(), GRID_HASH, GRID)
    datadir.append_data_dir(str(cache))
    group = TransformerGroup(4326, 27700, always_xy=True)
    if not group.best_available:
        raise ValueError("OSTN15 transformation grid is unavailable")
    to_grid = group.transformers[0]
    lat, lon = origin
    metres = math.radians(1) * 6378137.0

    def grid_from_world(x, z):
        return to_grid.transform(lon + x / (metres * math.cos(math.radians(lat))), lat - z / metres)

    return grid_from_world


def source_crop(archive, cache, extent):
    left, bottom, right, top = extent
    w, h = round((right - left) / PIXEL), round((top - bottom) / PIXEL)
    mosaic = Image.new("RGB", (w, h))
    coverage = Image.new("1", (w, h))
    with ZipFile(archive) as source:
        for tile, (number, checksum) in TILES.items():
            name = f"Ortho_IRRGB_P{number}_20140111_20140111_20cm_res.ecw"
            raw = source.read(name)
            check(raw, checksum, name)
            path = cache / name
            path.write_bytes(raw)
            reader = EcwReader(str(path))
            header = reader.info
            if (header["bands"], header["cell_size"], header["datum"]) != (3, (PIXEL, -PIXEL), "OSGB36"):
                raise ValueError(f"Unexpected georeferencing for {tile}")
            east, north = header["origin"]
            dx, dy = round((east - left) / PIXEL), round((top - north) / PIXEL)
            x, y = max(0, -dx), max(0, -dy)
            width, height = min(header["width"], w - dx) - x, min(header["height"], h - dy) - y
            if width <= 0 or height <= 0:
                continue
            pixels, fw, fh, channels = reader.tile(x, y, width, height)
            if (fw, fh, channels) != (width, height, 3):
                raise ValueError(f"Incomplete decoded tile {tile}")
            block = Image.frombytes("RGB", (fw, fh), pixels)
            mosaic.paste(block, (dx + x, dy + y))
            coverage.paste(1, (dx + x, dy + y, dx + x + fw, dy + y + fh))
    if coverage.getextrema() != (1, 1):
        raise ValueError("Source tiles do not cover the requested map")
    return mosaic


def build(cache):
    cache.mkdir(exist_ok=True, parents=True)
    world = json.loads((DATA / "world.json").read_text())
    west, north, east, south = world["bounds"]
    span_x, span_z = east - west, south - north
    scale = MAX_SIDE / max(span_x, span_z)
    width, height = round(span_x * scale), round(span_z * scale)
    to_grid = projection(cache, world["origin"])
    corners = [to_grid(x, z) for x in (west, east) for z in (north, south)]
    ex, ny = zip(*corners)
    # Two source metres of border accommodate interpolation at all four edges.
    extent = (math.floor(min(ex)) - 2, math.floor(min(ny)) - 2,
              math.ceil(max(ex)) + 2, math.ceil(max(ny)) + 2)
    mosaic = source_crop(download(ARCHIVE, cache / "sp50nw-2014-rgb.zip"), cache, extent)

    def sample(px, py):
        e, n = to_grid(west + px * span_x / width, north + py * span_z / height)
        return ((e - extent[0]) / PIXEL, (extent[3] - n) / PIXEL)

    mesh = []
    for y in range(0, height, 128):
        for x in range(0, width, 128):
            x1, y1 = min(width, x + 128), min(height, y + 128)
            quad = (*sample(x, y), *sample(x, y1), *sample(x1, y1), *sample(x1, y))
            mesh.append(((x, y, x1, y1), quad))
    result = mosaic.transform((width, height), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)
    # A shared RGB stretch keeps the relative colour channels intact. The winter
    # exposure has most of its luminance between 100 and 160 on a 0–255 scale.
    tone_curve = [round(18 + 225 * max(0, min(1, (value - 96) / 83))) for value in range(256)]
    result = ImageEnhance.Color(result.point(tone_curve * 3)).enhance(1.4)
    image = "oxford-aerial.webp"
    with TemporaryDirectory(dir=DATA) as staging:
        output = Path(staging) / image
        result.save(output, quality=85, method=6)
        meta = {
            "image": image, "bounds": world["bounds"], "origin": world["origin"],
            "width": width, "height": height, "captureDate": "2014-01-11",
            "source": "Environment Agency vertical aerial photography, incident-response RGB",
            "sourceUrl": "https://www.data.gov.uk/dataset/4921f8a1-d47e-458b-873b-2a489b1c8165/vertical-aerial-photography",
            "archiveUrl": ARCHIVE, "sourcePixelMetres": PIXEL, "sourceTiles": list(TILES),
            "sourceCrs": "EPSG:27700", "northUp": True,
            "processing": "North-up reprojection, shared RGB contrast stretch and 1.4× saturation.",
            "surveyNote": "Winter incident-response photograph. Floodwater is visible on parts of the floodplain.",
            "attribution": "© Environment Agency copyright and/or database right 2022. All rights reserved.",
            "licence": "Open Government Licence v3.0",
            "licenceUrl": "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
        }
        metadata = Path(staging) / "oxford-aerial.json"
        metadata.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
        output.replace(DATA / image)
        metadata.replace(DATA / metadata.name)
    print(f"{image}: {width} × {height}, {(DATA / image).stat().st_size:,} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="retain downloaded source files at this path")
    args = parser.parse_args()
    if args.cache:
        build(args.cache.resolve())
    else:
        with TemporaryDirectory() as temporary:
            build(Path(temporary))
