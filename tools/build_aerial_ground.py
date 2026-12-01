"""Bake the 3D ground texture offline from the checked-in photograph and map.

From the repo root: python -m pip install Pillow==13.0.0
                    python tools/build_aerial_ground.py

The source date, projection, bounds and EA/OGL credit are in oxford-aerial.json.
RGB is shadow-lifted sRGB. Alpha is confidence in using the photograph on the
current ground. The full-resolution historical map layer keeps its original RGB.
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps

DATA = Path(__file__).resolve().parents[1] / "web" / "data"
MAX_SIDE = 1024

# Reviewed against the 11 January 2014 photograph. The low-lying field within
# Christ Church Meadow is flooded, while adjacent Merton Field is dry.
FLOODED_AREAS = {
    "w3662825",   # low field in Christ Church Meadow
    "w3662793",   # School Field
    "w3662833",   # Water Meadow
    "w38755629",  # Angel and Greyhound Meadow
    "w306941758",  # Long Meadow
    "w306941760",  # Wildflower Meadow
}

# The 2014 car park extends north-west of the 2018 Richard Record building.
# Protect that former yard in addition to the present-day buildings and paving.
RECORD_YARD = [-17, 146, 1, 128, 23, 127, 34, 149, 36, 162, 4, 183, -12, 173]
# The 2014 photograph shows the former Milham Ford building and asphalt
# service yard. The Anniversary Building, pavilion and garden opened in 2021.
HILDAS_REDEVELOPMENT = [-14, 97, -17, 130, -57, 156, -70, 155, -78, 143,
                        -76, 118, -70, 99, -49, 100, -40, 94, -24, 97]

# Southern Christ Church football markings traced from the 2014 orthophoto.
# OSM covers the northern pitch. Both are drawn by football-pitches.js in season.
SOUTHERN_FOOTBALL_PITCH = [-46.8, 343.8, 7.6, 314.5, 53.0, 397.2, -0.7, 427.2]


def confidence_mask(world, size):
    west, north, east, south = world["bounds"]
    scale_x, scale_z = size[0] / (east - west), size[1] / (south - north)
    protected = Image.new("L", size)
    draw = ImageDraw.Draw(protected)

    def pixels(ring):
        return [((x - west) * scale_x, (z - north) * scale_z)
                for x, z in zip(ring[::2], ring[1::2])]

    def protect(rings):
        if len(rings) == 1:
            draw.polygon(pixels(rings[0]), fill=255)
            return
        # A courtyard/island can overlap another protected feature. Subtract
        # the holes from this polygon before taking the union with the others.
        polygon = Image.new("1", size)
        pen = ImageDraw.Draw(polygon)
        pen.polygon(pixels(rings[0]), fill=1)
        for hole in rings[1:]:
            pen.polygon(pixels(hole), fill=0)
        protected.paste(255, mask=polygon)

    missing = FLOODED_AREAS.difference(a["id"] for a in world["areas"])
    if missing:
        raise ValueError(f"Review the 2014 flood mask for changed map areas: {sorted(missing)}")
    # Preserve mapped pitches, river, paving, parking, construction, play
    # surfaces and track. Park, grass, garden and woodland can take colour.
    for area in world["areas"]:
        if area["k"] not in (0, 1, 2, 7) or area["id"] in FLOODED_AREAS:
            protect(area["r"])
    for building in world["buildings"]:
        protect(building["r"])
    for outline in world["colliders"]:
        protect([outline["p"], *outline.get("holes", [])])
    for bridge in world["bridges"]:
        protect(bridge["r"])
    for feature in world["mapFeatures"]:
        if feature["kind"] == "court":
            for polygon in feature["polygons"]:
                protect(polygon)
    protect([RECORD_YARD])
    protect([HILDAS_REDEVELOPMENT])
    protect([SOUTHERN_FOOTBALL_PITCH])
    for road in world["roads"]:
        # Use the same total width (including sidewalks) as City.buildGround.
        width = road["w"] + (6 if road.get("s") else 0)
        draw.line(pixels(road["p"]), fill=255, width=max(1, round(width * scale_x)), joint="curve")

    # Leave a small margin for leaning roofs and alignment differences. Taper
    # on the usable side, keeping the interiors fully clear under filtering.
    confidence = ImageOps.invert(protected.filter(ImageFilter.MaxFilter(7))
                                .filter(ImageFilter.GaussianBlur(1.6)))
    confidence.paste(0, mask=protected)
    # Bilinear sampling interpolates these levels at runtime. Four bits keep
    # the alpha plane smaller without losing the fully protected endpoints.
    return confidence.point(lambda alpha: round(alpha / 17) * 17)


def build():
    source = json.loads((DATA / "oxford-aerial.json").read_text())
    world = json.loads((DATA / "world.json").read_text())
    if (source["captureDate"] != "2014-01-11" or not source["northUp"] or
            source["bounds"] != world["bounds"] or source["origin"] != world["origin"]):
        raise ValueError("Review the survey alignment and flood mask for this map")
    with Image.open(DATA / source["image"]) as original:
        if original.size != (source["width"], source["height"]):
            raise ValueError("Unexpected aerial image dimensions")
        factor = min(1, MAX_SIDE / max(original.size))
        size = tuple(round(side * factor) for side in original.size)
        photo = original.convert("RGB").resize(size, Image.Resampling.LANCZOS)
    # The source has strong baked-in winter shadows. A shared curve retains
    # hue and lifts dark areas before mixing with the simulator's lit material.
    curve = [round(28 + 217 * (value / 255) ** .82) for value in range(256)]
    photo = photo.point(curve * 3)
    photo.putalpha(confidence_mask(world, size))
    output = DATA / "oxford-aerial-ground.webp"
    photo.save(output, quality=78, alpha_quality=100, method=6)
    print(f"{output.name}: {size[0]} × {size[1]}, {output.stat().st_size:,} bytes")


if __name__ == "__main__":
    build()
