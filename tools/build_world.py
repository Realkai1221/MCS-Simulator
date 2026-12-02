#!/usr/bin/env python3
"""Build the Oxford outdoor world from the checked-in OpenStreetMap geometry.

Adapted from the Imperial simulator. Distances are metres, +x east and +z south.
Unmapped colours, storey heights, vegetation and furnishings are illustrative.
Run from any directory with python3 tools/build_world.py; no downloads are needed.
"""
import argparse
import gzip
import hashlib
import json
import math
import re
from pathlib import Path

from fetch_osm import BBOX, ORIGIN, STREET_NAMES

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "oxford.osm.json.gz"
OUT = ROOT / "web" / "data" / "world.json"
SURVEY_HEIGHTS = ROOT / "data" / "oxford-heights.json"
STREET_ROOFS = ROOT / "data" / "oxford-street-roofs.json"
TREE_SURVEY = ROOT / "data" / "cherwell-tree-survey.json"
PLAIN_TREE_SURVEY = ROOT / "data" / "plain-tree-survey.json"

EARTH_R = 6378137.0

# ---------------------------------------------------------------- art direction (edit freely)
WALLS = {
    "stucco": ["#efe9dd", "#e9e2d2", "#f3eee5", "#e5ddcc"],
    "redbrick": ["#a65a44", "#9c513d", "#ae654e", "#a15c48"],
    "stockbrick": ["#cdb991", "#c3ad83", "#d3c099"],
    "stone": ["#dcd3bf", "#d4cab3", "#e2dacb"],
    "concrete": ["#bdb9b0", "#b2ada4", "#c7c3ba"],
    "glass": ["#90a6b3", "#879eac"],
    "terracotta": ["#cdb393"],
}
ROOFS = {
    "flat": ["#a29d95", "#98928a", "#aca79f"],
    "slate": ["#5e6571", "#666d79"],
    "copper": ["#79a994"],
}
# Known buildings: wall palette, approximate height in metres (None = keep OpenStreetMap's), window style.
NAMED = {
    "Magdalen Tower": ("stone", 43.9, 0),
    "Big School": ("redbrick", 9.0, 1),
    "School Field Pavilion": ("redbrick", None, 1),
    "Colin Sanders Building": ("redbrick", None, 1),
    "Richard Record Building": ("redbrick", None, 1),
    "Michael Peagram Building": ("stone", None, 1),
    "Music School": ("stockbrick", None, 1),
}
FLOOR_H = {
    "house": 3.3, "terrace": 3.3, "residential": 3.2, "apartments": 3.1, "semidetached_house": 3.3,
    "dormitory": 3.2, "hotel": 3.3, "university": 3.9, "college": 3.9, "school": 3.7, "museum": 6.0,
    "public": 5.5, "civic": 5.0, "church": 6.0, "cathedral": 7.0, "government": 4.0, "train_station": 5.0,
}
DEFAULT_LEVELS = {
    "house": 2, "detached": 2, "terrace": 2, "residential": 3, "apartments": 3, "semidetached_house": 2,
    "dormitory": 3, "hotel": 3, "university": 3, "college": 3, "school": 2, "garage": 1, "garages": 1,
    "shed": 1, "kiosk": 1, "hut": 1, "service": 1, "toilets": 1, "church": 3, "retail": 2,
    "commercial": 3, "office": 3, "bandstand": 1, "roof": 1, "construction": 2, "pavilion": 1,
    "greenhouse": 1, "yes": 2,
}
NO_WINDOWS = {"garage", "garages", "shed", "roof", "kiosk", "hut", "service", "bandstand", "toilets", "carport"}
ROAD_W = {  # carriageway width (m), has pavements
    "trunk": (14, True), "trunk_link": (8, True), "primary": (13, True), "primary_link": (8, True),
    "secondary": (11, True), "secondary_link": (7, True), "tertiary": (9, True), "unclassified": (8, True),
    "residential": (7.5, True), "living_street": (7, True), "service": (4.5, False), "pedestrian": (5, False),
    "footway": (2.2, False), "path": (2.0, False), "cycleway": (2.2, False), "bridleway": (3.0, False),
    "steps": (2.6, False), "track": (3.0, False),
}
ROAD_CLASS = {  # 0 major, 1 minor, 2 service, 3 pedestrian street, 4 footpath, 5 steps, 6 cycleway, 7 gravel path
    "trunk": 0, "trunk_link": 0, "primary": 0, "primary_link": 0, "secondary": 0, "secondary_link": 0,
    "tertiary": 1, "unclassified": 1, "residential": 1, "living_street": 1, "service": 2, "pedestrian": 3,
    "footway": 4, "path": 4, "bridleway": 7, "track": 7, "steps": 5, "cycleway": 6,
}
AREA_KIND = ["park", "grass", "garden", "pitch", "water", "paved", "parking", "wood", "construction", "playground", "track"]
FURN = ["bench", "bin", "postbox", "phonebox", "bikedock", "bikerack", "lamp", "busstop", "drinking", "statue",
        "picnic", "fountain"]
FACTS = [
    "MAGDALEN COLLEGE SCHOOL · FOUNDED 1480",
    "SCHOOL HOUSE · COWLEY PLACE, 1894",
    "MAGDALEN TOWER · 144 FEET",
    "BIG SCHOOL · OPENED 1966",
]


# Published names and uses. Footprints are always generated from the OSM objects.
SITE_PLAN = "https://www.mcsoxford.org/wp-content/uploads/2019/07/3D-School-Site-Map-April-2019.pdf"
SPORTS = "https://www.mcsoxford.org/junior-school/co-curricular/sport/"
SCIENCE_PROJECT = "https://www.mcsoxford.org/wp-content/uploads/2026/02/MCS-Science-Library-Partnerships-Building_hr2.pdf"
CITY_REPORT = "https://mycouncil.oxford.gov.uk/documents/s87805/Magdalen%20College%20School%2025.02092.FUL%20-%20Committee%20Report.pdf"
PARKING_PLAN = "https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/n371q34a42u6wi84.pdf#page=32"
HILDAS_HISTORY = "https://www.st-hildas.ox.ac.uk/about-us/our-buildings"
HILDAS_PROJECT = "https://gortscott.com/projects/st-hildas-college"
FEATURES = [
    ("junior-school", "Junior School", "school", "w130878031",
     "https://www.mcsoxford.org/about-us/our-history/mcs-history/",
     "The Junior School occupies part of the former boarding house on Cowley Place. The map highlights the shared School House footprint."),
    ("junior-school-garden", "Junior School Garden", "garden", ("w904311977", "w904311964"),
     "https://www.openstreetmap.org/way/904311977",
     "Two lawns and planted borders lie beside School House. From The Plain, the stone building stands to the left of the garden."),
    ("the-spit", "The Spit Playground", "playground", "w904311981",
     "https://app.kampus24.com/public/images/uploads/file/O0wK-mcs-new-map.pdf",
     "The school’s illustrated plan places this playground on The Spit beside Magdalen Bridge."),
    ("big-school", "Big School", "school", "w130878465", CITY_REPORT,
     "Big School opened in 1966. Its six-sided assembly hall is built of brick and concrete."),
    ("1928-building", "1928 Building", "school", "w130879259", CITY_REPORT,
     "The low, timber-clad school building takes its name from the school’s 1928 move to Cowley Place."),
    ("science-block", "Science Block", "school", "w130878463", SCIENCE_PROJECT,
     "The Iffley Road science building dates to 1959. The map shows its footprint before the planned redevelopment."),
    ("colin-sanders", "Colin Sanders Building", "school", "w130878464", CITY_REPORT,
     "This building dates to the 1950s and was enlarged in the 1980s."),
    ("quincentenary", "Quincentenary Building", "school", "w130878971",
     "https://mycouncil.oxford.gov.uk/documents/s87926/Magdalen%20College%20School%2025.02092.FUL%20-%20Presentation.pdf#page=18",
     "The Quinn Building has two parallel pitched roofs. Its ridges rise about 8.2 and 8.5 metres above the ground. Rooflights face Iffley Road and paired windows overlook Milham Ford."),
    ("richard-record", "Richard Record Building", "school", "w708451828",
     "https://www.mcsoxford.org/ows/ow-news/ows-and-friends-ow-news-the-richard-record-sixth-form-centre/",
     "The Richard Record Sixth Form Centre opened in 2018."),
    ("music-school", "Music School", "school", "w940696211", SITE_PLAN,
     "The Music School stands at the south end of the Iffley Road buildings, beside Milham Ford."),
    ("michael-peagram", "Michael Peagram Building", "school", "w256325726", SITE_PLAN,
     "The dining and art building has a glazed frontage behind pale columns. Two rows of rooflights bring daylight into the top floor."),
    ("studio", "Studio", "school", "w940696210", "https://www.mcsoxford.org/junior-school/co-curricular/drama/",
     "The Studio is used for school drama. Its pale translucent facade sits beneath a green upper storey."),
    ("sports-hall", "Sports Hall", "school", "w823903897", SPORTS,
     "The school uses the Sports Hall for badminton and indoor cricket."),
    ("school-car-park", "School Car Park", "parking", "w191317937", PARKING_PLAN,
     "The entrance quad opens off Cowley Place beside the Richard Record Sixth Form Centre. The parking bay rows follow the school’s 2025 site plan."),
    ("milham-ford", "Milham Ford courts", "court", "w926160943", SPORTS,
     "Milham Ford has all-weather courts for tennis and netball."),
    ("christ-church-sports-ground", "Christ Church Sports Ground", "sports-ground", "r12604939", SPORTS,
     "Christ Church’s playing fields are used by MCS for cricket, rugby, football and grass tennis."),
    ("hildas-hall", "Hall Building", "college", "r12605133", HILDAS_HISTORY,
     "St Hilda’s grew around Cowley House, now part of the Hall Building. Its library wing runs along Cowley Place."),
    ("st-hildas", "Anniversary Building", "college", "r12605131", HILDAS_PROJECT,
     "Gort Scott’s Anniversary Building follows the bend in Cowley Place. The lodge opens towards the gardens and the tower rises above the roof terrace."),
    ("hildas-pavilion", "Riverside Pavilion", "college", "w932829500", HILDAS_PROJECT,
     "This five-sided garden pavilion stands apart from the Anniversary Building. Its glazed river face looks across the Cherwell."),
    ("hildas-south", "South Building", "college", "r12604937", HILDAS_HISTORY,
     "St Hilda’s South Building faces the college lawn. Look for the gables and projecting bays of the Victorian villa."),
]


# ---------------------------------------------------------------- helpers
def h01(*parts) -> float:
    """Stable pseudo-random number in [0, 1) from any values."""
    s = "|".join(str(p) for p in parts).encode()
    return int(hashlib.md5(s).hexdigest()[:8], 16) / 0x100000000


def pick(lst, *seed):
    return lst[int(h01(*seed) * len(lst)) % len(lst)]


def parse_len(v):
    if v is None:
        return None
    v = str(v).split(";")[0].strip().lower().replace(",", ".")
    num = re.sub(r"[^0-9.]", "", v)
    if not num or num.count(".") > 1:
        return None
    x = float(num)
    if v.endswith("ft") or v.endswith("'"):
        x *= 0.3048
    return x


def parse_int(v):
    try:
        return int(float(str(v).split(";")[0]))
    except (TypeError, ValueError):
        return None


def area(ring):
    a = 0.0
    for i in range(len(ring)):
        x1, z1 = ring[i]
        x2, z2 = ring[(i + 1) % len(ring)]
        a += x1 * z2 - x2 * z1
    return a / 2


def centroid(ring):
    a = area(ring)
    if abs(a) < 1e-6:
        xs = [p[0] for p in ring]
        zs = [p[1] for p in ring]
        return sum(xs) / len(xs), sum(zs) / len(zs)
    cx = cz = 0.0
    for i in range(len(ring)):
        x1, z1 = ring[i]
        x2, z2 = ring[(i + 1) % len(ring)]
        f = x1 * z2 - x2 * z1
        cx += (x1 + x2) * f
        cz += (z1 + z2) * f
    return cx / (6 * a), cz / (6 * a)


def inside(pt, ring):
    x, z = pt
    c = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, zi = ring[i]
        xj, zj = ring[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi:
            c = not c
        j = i
    return c


def inside_poly(pt, poly):
    """poly = [outer, hole, hole...]"""
    if not inside(pt, poly[0]):
        return False
    return not any(inside(pt, h) for h in poly[1:])


def simplify(ring, tol=0.08):
    """Drop repeated and nearly collinear points from a closed ring (no closing duplicate)."""
    pts = []
    for p in ring:
        if not pts or abs(p[0] - pts[-1][0]) > 0.02 or abs(p[1] - pts[-1][1]) > 0.02:
            pts.append(p)
    if len(pts) > 1 and abs(pts[0][0] - pts[-1][0]) < 0.02 and abs(pts[0][1] - pts[-1][1]) < 0.02:
        pts.pop()
    changed = True
    while changed and len(pts) > 3:
        changed = False
        for i in range(len(pts)):
            a, b, c = pts[i - 1], pts[i], pts[(i + 1) % len(pts)]
            abx, abz = b[0] - a[0], b[1] - a[1]
            acx, acz = c[0] - a[0], c[1] - a[1]
            lac = math.hypot(acx, acz)
            if lac < 1e-6 or abs(abx * acz - abz * acx) / lac < tol:
                pts.pop(i)
                changed = True
                break
    return pts


def seg_dist(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az
    L = dx * dx + dz * dz
    t = 0.0 if L < 1e-9 else max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / L))
    qx, qz = ax + t * dx, az + t * dz
    return math.hypot(px - qx, pz - qz), qx, qz, dx, dz


def obb(ring):
    """Minimum-area oriented box: (cx, cz, angle, length, width) with length along `angle`."""
    best = None
    for i in range(len(ring)):
        x1, z1 = ring[i]
        x2, z2 = ring[(i + 1) % len(ring)]
        ang = math.atan2(z2 - z1, x2 - x1)
        c, s = math.cos(ang), math.sin(ang)
        us = [x * c + z * s for x, z in ring]
        vs = [-x * s + z * c for x, z in ring]
        a = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or a < best[0]:
            u0, v0 = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
            best = (a, u0 * c - v0 * s, u0 * s + v0 * c, ang, max(us) - min(us), max(vs) - min(vs))
    _, cx, cz, ang, L, W = best
    if W > L:
        ang += math.pi / 2
        L, W = W, L
    return cx, cz, ang, L, W


class Grid:
    """Bucketed line segments for distance queries."""

    def __init__(self, cell=12.0):
        self.cell = cell
        self.b = {}

    def add(self, a, b, payload=None):
        c = self.cell
        x0, x1 = sorted((a[0], b[0]))
        z0, z1 = sorted((a[1], b[1]))
        for ix in range(int(math.floor(x0 / c)), int(math.floor(x1 / c)) + 1):
            for iz in range(int(math.floor(z0 / c)), int(math.floor(z1 / c)) + 1):
                self.b.setdefault((ix, iz), []).append((a, b, payload))

    def near(self, x, z, r):
        c = self.cell
        seen = set()
        for ix in range(int(math.floor((x - r) / c)), int(math.floor((x + r) / c)) + 1):
            for iz in range(int(math.floor((z - r) / c)), int(math.floor((z + r) / c)) + 1):
                for s in self.b.get((ix, iz), ()):
                    if id(s) not in seen:
                        seen.add(id(s))
                        yield s

    def nearest(self, x, z, r):
        best = None
        for a, b, p in self.near(x, z, r):
            d, qx, qz, dx, dz = seg_dist(x, z, a[0], a[1], b[0], b[1])
            if d <= r and (best is None or d < best[0]):
                best = (d, qx, qz, dx, dz, p)
        return best


class PointGrid:
    def __init__(self, cell=8.0):
        self.cell = cell
        self.b = {}

    def add(self, x, z):
        self.b.setdefault((int(x // self.cell), int(z // self.cell)), []).append((x, z))

    def any_within(self, x, z, r):
        c = self.cell
        for ix in range(int((x - r) // c), int((x + r) // c) + 1):
            for iz in range(int((z - r) // c), int((z + r) // c) + 1):
                for px, pz in self.b.get((ix, iz), ()):
                    if (px - x) ** 2 + (pz - z) ** 2 < r * r:
                        return True
        return False


class PolyIndex:
    """Bucketed polygons for point-in-polygon queries."""

    def __init__(self, cell=40.0):
        self.cell = cell
        self.b = {}

    def add(self, poly, payload=None):
        xs = [p[0] for p in poly[0]]
        zs = [p[1] for p in poly[0]]
        c = self.cell
        item = (poly, payload)
        for ix in range(int(min(xs) // c), int(max(xs) // c) + 1):
            for iz in range(int(min(zs) // c), int(max(zs) // c) + 1):
                self.b.setdefault((ix, iz), []).append(item)

    def hit(self, x, z):
        for poly, payload in self.b.get((int(x // self.cell), int(z // self.cell)), ()):
            if inside_poly((x, z), poly):
                return payload if payload is not None else True
        return None


def rnd(v, k=1):
    return round(v, k)


def flat(ring, k=1):
    out = []
    for x, z in ring:
        out.append(rnd(x, k))
        out.append(rnd(z, k))
    return out


def survey_key(osm_id, geometry):
    # Source IDs alone survive edits to the OSM geometry. Retain survey estimates
    # only while the geometry/position is exactly the one originally sampled.
    digest = hashlib.sha256(json.dumps(geometry, separators=(",", ":")).encode()).hexdigest()
    return f"{osm_id}:{digest[:16]}"


def protected_building_height(element):
    tags = element["tags"]
    named = NAMED.get(tags.get("name"))
    if element["id"] == 130878031 or (named and named[1] is not None):
        return True
    if any(k in tags for k in ("height", "min_height", "building:levels", "building:min_level",
                               "roof:height", "roof:levels", "building:part", "bridge")):
        return True
    return tags.get("building") in {"roof", "bridge", "carport", "construction"}


def add_street_frontages(buildings, elements, roads, names, bounds):
    """Find a public street elevation on the original footprint, excluding party walls."""
    corridors = Grid(16)
    for road in roads:
        if road.get("n") is None or names[road["n"]] not in {"Cowley Road", "St Clements Street", "Iffley Road"}:
            continue
        points = list(zip(road["p"][::2], road["p"][1::2]))
        for a, b in zip(points, points[1:]):
            if a != b:
                corridors.add(a, b, names[road["n"]])

    occupied = PolyIndex(24)
    for rec in buildings:
        if not rec.get("m"):
            occupied.add([list(zip(r[::2], r[1::2])) for r in rec["r"]])
    for rec in buildings:
        element = elements[rec["id"]]
        tags = element["tags"]
        kind = tags.get("building")
        if rec["id"] == "w130878030":
            kind = "house"  # No. 14 completes the documented three-storey Cowley row.
        if kind not in {"house", "terrace", "residential", "detached", "semidetached_house"} or rec.get("m"):
            continue
        ring = list(zip(rec["r"][0][::2], rec["r"][0][1::2]))
        cx, cz = centroid(ring)
        if not (bounds[0] <= cx <= bounds[2] and bounds[1] <= cz <= bounds[3]) or len(rec["r"]) != 1:
            continue
        if abs(area(ring)) > (650 if kind == "terrace" else 200):
            continue
        candidates = []
        for i, (a, b) in enumerate(zip(ring, ring[1:]+ring[:1])):
            dx, dz = b[0]-a[0], b[1]-a[1]
            length = math.hypot(dx, dz)
            if not 3.2 <= length <= (60 if kind == "terrace" else 11):
                continue
            x, z = (a[0]+b[0])/2, (a[1]+b[1])/2
            street = corridors.nearest(x, z, 19)
            if not street:
                continue
            dist, qx, qz, sx, sz, _ = street
            parallel = abs(dx*sx+dz*sz) / (length*math.hypot(sx,sz))
            # Both road direction and its position relative to the outer normal
            # must agree. Check sightlines from both ends and the middle.
            if parallel < .88 or (dz*(qx-x)-dx*(qz-z)) < .8*length*dist:
                continue
            if any(occupied.hit(a[0]+f*dx+(qx-x)*t, a[1]+f*dz+(qz-z)*t)
                   for f in (.16,.5,.84) for t in (.07,.2,.4,.65,.85)):
                continue
            candidates.append((dist,-length,i))
        if not candidates:
            continue
        _, negative_length, i = min(candidates)
        units = max(1,round(-negative_length/5.4)) if kind=="terrace" else 1
        levels = parse_int(tags.get("building:levels")) or max(2,min(4,round((rec["h"]-1.6)/3.1)))
        if not 2 <= levels <= 4:
            continue
        finish = "brick" if rec["c"] in WALLS["redbrick"]+WALLS["stockbrick"] else "render"
        # Oxford's appraisal identifies the adjoining two- and three-storey
        # Cowley Road rows. Preserve the low cottages' red brick and scale.
        if rec["id"] in {"w1328788559","w1328788560","w1328788561"}:
            levels,finish = 2,"brick"
            rec["c"] = pick(["#a3634e","#a46955","#a76d56"],element["id"])
        if rec["id"] in {"w1328788556","w1328788557","w1328788558","w130878030"}:
            levels = 3
        if rec["id"] in {"w1017849665","w1017849666"}:
            finish = "render"
            rec["c"] = pick(WALLS["stucco"],element["id"])
        rec["front"] = {"edge":i,"units":units,"levels":levels,"finish":finish}
        if rec["id"] == "w307739368":
            rec["front"]["redDressings"] = True
            rec["front"]["doubleFrontedEnd"] = True
        if rec["id"] in {"w990783270","w990783271","w990783272"}:
            rec["front"]["shop"] = True


def apply_tree_survey(world, survey):
    """Share fitted stems between collision, maps and rendering. Keep existing tree slots when possible."""
    baseline = world["trees"]
    superseded = {tuple(root) for root in survey["replaces"]}
    fits = {tuple(crown[:2]): crown for crown in survey["crowns"]}
    original_roots = set(zip(baseline[::4], baseline[1::4]))
    extra = iter(crown for root, crown in fits.items() if root not in original_roots)
    measured = set(world["heightSurvey"]["treeIndices"])
    trees, crowns, older_heights, styles = [], [], [], []

    def add_crown(row):
        crowns.append([len(trees) // 4, *row[4:]])
        trees.extend(row[:4])

    for offset in range(0, len(baseline), 4):
        root = tuple(baseline[offset:offset + 2])
        if root in fits or root in superseded:
            row = fits.get(root) or next(extra, None)
            if row:
                add_crown(row)
            continue
        old_index, index = offset // 4, len(trees) // 4
        trees.extend(baseline[offset:offset + 4])
        if old_index in measured:
            older_heights.append(index)
        if old_index != index:
            styles.append([index, old_index])
    for row in extra:
        add_crown(row)
    world["trees"] = trees
    world["treeCrowns"] = crowns
    world["heightSurvey"]["treeIndices"] = older_heights
    world["vegetationSurvey"] = {k: survey[k] for k in ("source", "survey", "start", "end", "attribution", "license")}
    if styles:
        world["treeStyleIndices"] = styles


# ---------------------------------------------------------------- load
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUT)
    parser.add_argument("--without-vegetation-survey", action="store_true",
                        help="build the baseline tree locations for fitting the 2023 crowns")
    args = parser.parse_args()
    survey = json.loads(SURVEY_HEIGHTS.read_text())
    roof_survey = json.loads(STREET_ROOFS.read_text())
    with gzip.open(SRC, "rt", encoding="utf-8") as snapshot:
        data = json.load(snapshot)
    nodes, ways, rels = {}, {}, {}
    for e in data["elements"]:
        store = {"node": nodes, "way": ways, "relation": rels}[e["type"]]
        old = store.get(e["id"])
        if old is None or (e.get("tags") and not old.get("tags")):
            if old is not None and e["type"] == "node" and "lat" not in e:
                e["lat"], e["lon"] = old["lat"], old["lon"]
            store[e["id"]] = e

    lat0, lon0 = ORIGIN
    kx = math.cos(math.radians(lat0)) * math.pi / 180 * EARTH_R
    kz = math.pi / 180 * EARTH_R

    def proj(lat, lon):
        return ((lon - lon0) * kx, -(lat - lat0) * kz)

    def node_xz(nid):
        n = nodes.get(nid)
        return proj(n["lat"], n["lon"]) if n and "lat" in n else None

    def way_pts(w):
        pts = [node_xz(n) for n in w.get("nodes", [])]
        return [p for p in pts if p is not None]

    def assemble(member_ids):
        segs = [list(ways[i]["nodes"]) for i in member_ids if i in ways and len(ways[i].get("nodes", [])) >= 2]
        rings = []
        while segs:
            cur = segs.pop(0)
            grown = True
            while cur[0] != cur[-1] and grown:
                grown = False
                for i, s in enumerate(segs):
                    if s[0] == cur[-1]:
                        cur = cur + s[1:]
                    elif s[-1] == cur[-1]:
                        cur = cur + s[-2::-1]
                    elif s[-1] == cur[0]:
                        cur = s[:-1] + cur
                    elif s[0] == cur[0]:
                        cur = s[::-1][:-1] + cur
                    else:
                        continue
                    segs.pop(i)
                    grown = True
                    break
            if cur[0] == cur[-1] and len(cur) >= 4:
                rings.append(cur)
        return rings

    def polys_of(el):
        """List of polygons [outer, holes...] in metres (outer CCW-positive, holes negative)."""
        if el["type"] == "way":
            ns = el.get("nodes", [])
            if len(ns) < 4 or ns[0] != ns[-1]:
                return []
            raw = [[node_xz(n) for n in ns]]
            raw_inner = []
        else:
            if el.get("tags", {}).get("type") not in ("multipolygon", "building", None):
                return []
            outer_ids = [m["ref"] for m in el.get("members", []) if m["type"] == "way" and m.get("role") in ("outer", "")]
            inner_ids = [m["ref"] for m in el.get("members", []) if m["type"] == "way" and m.get("role") == "inner"]
            raw = [[node_xz(n) for n in r] for r in assemble(outer_ids)]
            raw_inner = [[node_xz(n) for n in r] for r in assemble(inner_ids)]
        result = []
        holes = []
        for r in raw_inner:
            if any(p is None for p in r):
                continue
            r = simplify(r)
            if len(r) >= 3:
                if area(r) > 0:
                    r.reverse()
                holes.append(r)
        for r in raw:
            if any(p is None for p in r):
                continue
            r = simplify(r)
            if len(r) < 3 or abs(area(r)) < 0.5:
                continue
            if area(r) < 0:
                r.reverse()
            mine = [h for h in holes if inside(h[0], r)]
            result.append([r] + mine)
        return result

    bx0, bz0 = proj(BBOX[2], BBOX[1])  # north-west corner
    bx1, bz1 = proj(BBOX[0], BBOX[3])  # south-east corner

    tagged = [e for e in list(ways.values()) + list(rels.values()) if e.get("tags")]

    # ------------------------------------------------------------ zones (campus + parks)
    campus = []
    zones = []
    for e in tagged:
        t = e["tags"]
        if t.get("amenity") == "school" and t.get("name") == "Magdalen College School":
            campus += polys_of(e)
        if t.get("amenity") == "university" and t.get("name") == "St Hilda's College":
            for p in polys_of(e):
                zones.append({"n": "St Hilda’s College", "r": flat(p[0]), "college": 1})
        if t.get("leisure") == "park" and t.get("name"):
            for p in polys_of(e):
                zones.append({"n": t["name"], "r": flat(p[0], 0)})
    for p in campus:
        zones.insert(0, {"n": "Magdalen College School", "r": flat(p[0], 0), "campus": 1})
    campus_idx = PolyIndex(60)
    for p in campus:
        campus_idx.add(p)

    def in_campus(x, z):
        return bool(campus_idx.hit(x, z))

    # ------------------------------------------------------------ buildings
    outlines, parts = [], []
    for e in tagged:
        t = e["tags"]
        if t.get("building:part") not in (None, "no"):
            parts.append(e)
        elif t.get("building") not in (None, "no") and t.get("location") != "underground":
            outlines.append(e)

    def source_id(element):
        return element["type"][0] + str(element["id"])

    def building_record(e, poly, is_part):
        t = e["tags"]
        btype = t.get("building", "yes") if not is_part else t.get("building", t.get("building:part", "yes"))
        if btype in ("yes", None) and is_part:
            btype = "yes"
        name = t.get("name", "")
        # The university also has a building named School House.
        named = ("stone", 13.5, 1) if e["id"] == 130878031 else NAMED.get(name)
        levels = parse_int(t.get("building:levels"))
        min_level = parse_int(t.get("building:min_level"))
        roof_levels = parse_int(t.get("roof:levels")) or 0
        fh = FLOOR_H.get(btype, 3.5)
        if t.get("tourism") == "museum":
            fh = max(fh, 6.0)
        rings = [flat(r) for r in poly]
        measured = None
        if not protected_building_height(e):
            measured = survey["buildings"].get(survey_key(source_id(e), rings))
        h = parse_len(t.get("height"))
        if h is None and named and named[1]:
            h = float(named[1])
        if h is None and measured is not None:
            h = measured
        if h is None:
            lv = levels if levels is not None else DEFAULT_LEVELS.get(btype, 2)
            h = max(2.5, lv * fh + roof_levels * 2.6)
        min_h = parse_len(t.get("min_height"))
        if min_h is None:
            min_h = (min_level or 0) * fh
        if btype == "roof" or t.get("building:part") == "roof":
            min_h = max(min_h, h - 0.5) if parse_len(t.get("min_height")) is None else min_h
        if h <= min_h + 0.2:
            h = min_h + 0.5
        if levels:
            fh = max(2.6, min(6.5, (h - min_h) / max(1, levels)))

        pitched = btype in {"house", "terrace", "detached", "semidetached_house", "pavilion", "church"} or e["id"] == 130878031
        shape = (t.get("roof:shape") or ("gabled" if pitched else "flat")).lower()
        rs = {"gabled": 1, "hipped": 2, "half-hipped": 2, "pyramidal": 3, "dome": 4, "onion": 4, "round": 4}.get(shape, 0)
        rh = parse_len(t.get("roof:height"))
        if rh is None:
            rh = -1.0
        # colours
        mat = (t.get("building:material") or "").lower()
        cx, cz = centroid(poly[0])
        seed = e["id"]
        if t.get("building:colour") or t.get("colour"):
            wall = t.get("building:colour") or t.get("colour")
        else:
            if named:
                fam = named[0]
            elif mat in ("brick",):
                fam = "redbrick"
            elif mat in ("stone", "sandstone", "limestone", "granite", "marble"):
                fam = "stone"
            elif mat in ("concrete", "metal", "steel"):
                fam = "concrete"
            elif mat == "glass":
                fam = "glass"
            elif mat in ("plaster", "stucco", "render"):
                fam = "stucco"
            elif t.get("tourism") == "museum" or btype in ("museum", "church", "cathedral", "civic", "public", "government"):
                fam = "stone"
            elif in_campus(cx, cz) and btype not in ("house", "terrace"):
                r = h01("campus", seed)
                fam = "concrete" if r < 0.45 else "stone" if r < 0.7 else "redbrick" if r < 0.85 else "glass"
            elif btype in ("house", "terrace", "residential", "apartments", "semidetached_house", "dormitory", "hotel"):
                r = h01("res", seed)
                fam = "stucco" if r < 0.55 else "redbrick" if r < 0.8 else "stockbrick"
            else:
                r = h01("other", seed)
                fam = "stucco" if r < 0.3 else "stone" if r < 0.55 else "redbrick" if r < 0.8 else "concrete"
            wall = pick(WALLS[fam], "w", seed)
        if t.get("roof:colour"):
            roof = t["roof:colour"]
        elif rs == 4:
            roof = pick(ROOFS["copper"], seed)
        elif rs in (1, 2, 3):
            roof = pick(ROOFS["slate"], "r", seed)
        else:
            roof = pick(ROOFS["flat"], "r", seed)
        win = 1
        if btype in NO_WINDOWS or (h - min_h) < 3.5 or t.get("building:part") == "roof":
            win = 0
        if mat == "glass" or (wall in WALLS["glass"]):
            win = 2
        if named and named[2] is not None:
            win = named[2]
        rec = {
            "id": source_id(e),
            "r": rings,
            "h": rnd(h, 1),
            "c": wall,
            "rc": roof,
            "w": win,
            "f": rnd(fh, 2),
        }
        if measured is not None:
            rec["heightSource"] = "lidar"
        if name and (e["id"] in (130878031, 130878465, 191317781, 77881357) or name in NAMED):
            rec["n"] = name
        if min_h > 0.05:
            rec["m"] = rnd(min_h, 1)
        if rs:
            rec["rs"] = rs
            if rh >= 0:
                rec["rh"] = rnd(rh, 1)
        roof_key = survey_key(source_id(e), rings)
        # EA SP50nw, March 2020. The narrow scorebox and multi-ridge pavilion
        # have individually fitted profiles. Keep their map and label heights
        # consistent with the exterior even on the offline build.
        if roof_key == "w191317781:4c05d15d7cc8e378" and not t.get("height"):
            rec.update(h=6.5, rs=2, rc="#775247", heightSource="lidar")
        if roof_key == "w904311982:bdd8c9a4ad72fc0a" and not t.get("height"):
            rec.update(h=3.0, c="#373a38", rc="#535652", w=0, heightSource="lidar")
        fit = roof_survey["buildings"].get(roof_key)
        frontage = roof_survey["frontages"].get(roof_key)
        if not fit and frontage and frontage.get("rear"):
            x,z,dx,dz = frontage["edge"]
            depth, rear = frontage["ridgeDepth"], frontage["rear"]
            fit = {"ridge":[round(x-dz*depth,3),round(z+dx*depth,3),dx,dz],
                   "slope":frontage["slope"], "peak":frontage["peak"],
                   "rear":[round(rear["depth"]-depth,3),rear["height"]]}
        if fit and t.get("height") is None and not is_part and not min_h:
            rec["roofFit"] = {k:fit[k] for k in ("ridge","slope","peak","rear","stacks") if k in fit}
            rec["h"] = fit["peak"]
            rec["heightSource"] = "lidar"
            if not t.get("roof:colour"):
                rec["rc"] = pick(ROOFS["slate"],"r",seed)
        return rec

    part_polys = []
    for e in parts:
        for p in polys_of(e):
            part_polys.append((p, e))
    buildings = []
    colliders = []
    labels = []
    dash = []
    def parts_inside(poly):
        found = []
        xs = [p[0] for p in poly[0]]
        zs = [p[1] for p in poly[0]]
        for p, e in part_polys:
            c = centroid(p[0])
            if min(xs) <= c[0] <= max(xs) and min(zs) <= c[1] <= max(zs) and inside_poly(c, poly):
                found.append((p, e))
        return found

    used_parts = set()
    for e in outlines:
        t = e["tags"]
        for poly in polys_of(e):
            outer = poly[0]
            ar = abs(area(outer))
            ground = parse_len(t.get("min_height")) in (None, 0.0) and not parse_int(t.get("building:min_level"))
            if t.get("building") in ("roof", "carport", "bridge") or t.get("bridge") or t.get("layer", "0").startswith("-"):
                ground = False
            record = building_record(e, poly, False)
            if ground:
                colliders.append({"p": flat(outer), "h": record["h"], **({"holes": [flat(r) for r in poly[1:]]} if len(poly) > 1 else {})})
            name = t.get("name")
            cx, cz = centroid(outer)
            if name:
                rad = max(math.hypot(x - cx, z - cz) for x, z in outer)
                labels.append({"n": name, "x": rnd(cx), "z": rnd(cz), "r": rnd(rad)})
            inner_parts = parts_inside(poly)
            part_area = sum(abs(area(p[0])) for p, _ in inner_parts)
            for p, pe in inner_parts:
                if pe["id"] not in used_parts:
                    used_parts.add(pe["id"])
                    buildings.append(building_record(pe, p, True))
            if not inner_parts or part_area < 0.6 * ar:
                buildings.append(record)
    for p, pe in part_polys:  # parts not inside any outline
        if pe["id"] not in used_parts:
            used_parts.add(pe["id"])
            buildings.append(building_record(pe, p, True))

    # ------------------------------------------------------------ roads
    roads = []
    road_grid = Grid(12)
    names = []
    name_idx = {}

    def nid_of(name):
        if name not in name_idx:
            name_idx[name] = len(names)
            names.append(name)
        return name_idx[name]

    for w in ways.values():
        t = w.get("tags", {})
        hw = t.get("highway")
        if hw not in ROAD_W or t.get("area") == "yes":
            continue
        layer = t.get("layer", "0")
        if t.get("tunnel") in ("yes", "culvert") or layer.startswith("-") or t.get("indoor") or t.get("level", "0") not in ("0", ""):
            continue
        pts = way_pts(w)
        if len(pts) < 2:
            continue
        width, pave = ROAD_W[hw]
        cls = ROAD_CLASS[hw]
        name = t.get("name", "")
        surf = t.get("surface", "")
        detail = {}
        if name in STREET_NAMES and cls <= 1:
            # Measured two-way widths: MCS Transport Statement 507.0017/TS/5,
            # sections 3.5–3.11. Split arms use the mapped lane count.
            one_way = t.get("oneway") == "yes" or t.get("junction") == "roundabout"
            lanes = int(t["lanes"]) if t.get("lanes","").isdigit() else 1
            if t.get("junction") == "roundabout":
                width = 5.4 if lanes == 1 else 7.0
                detail["roundabout"] = 1
            elif one_way:
                width = 3.8 if name == "Cowley Place" else 4.5 if lanes == 1 else 6.4
            else:
                width = {"Cowley Place":6.5,"Iffley Road":6.5,"St Clements Street":6.6,"Cowley Road":8.6}.get(name,width)
            if one_way:
                detail["oneway"] = 1
            detail["pavements"] = [side for side in ("left","right")
                if t.get("sidewalk:"+side,t.get("sidewalk:both",t.get("sidewalk","both"))) not in ("no","none")]
            for side in ("left","right"):
                if t.get("cycleway:"+side,t.get("cycleway:both")) == "lane":
                    key = "cycleway:"+side
                    detail[side+"Cycle"] = parse_len(t.get(key+":width",t.get("cycleway:width",""))) or 1.2
                    if t.get(key+":lane") == "exclusive":
                        detail[side+"Solid"] = 1
            crossings = []
            for index, nid in enumerate(w["nodes"]):
                tags = nodes[nid].get("tags",{})
                if tags.get("highway") != "crossing":
                    continue
                kind = "unmarked"
                if tags.get("crossing_ref") == "zebra" or "zebra" in tags.get("crossing:markings",""):
                    kind = "zebra"
                elif tags.get("crossing") == "traffic_signals":
                    kind = "signal"
                crossings.append({"i":index,"kind":kind,"tactile":tags.get("tactile_paving")=="yes"})
            if crossings:
                detail["crossings"] = crossings
        if cls == 4 and surf in ("gravel", "fine_gravel", "compacted", "dirt", "ground", "unpaved"):
            cls = 7
        if t.get("width"):
            wv = parse_len(t["width"])
            if wv and 1 <= wv <= 30:
                width = wv
        if t.get("sidewalk") in ("no", "none"):
            pave = False
        rec = {"id":source_id(w), "k": cls, "w": width, "p": flat(pts)}
        if detail:
            rec["street"] = detail
        if t.get("footway") in ("sidewalk","crossing","traffic_island"):
            rec["footway"] = t["footway"]
        if t.get("bridge") not in (None, "no"):
            rec["bridge"] = 1
        if pave:
            rec["s"] = 1
        if name:
            rec["n"] = nid_of(name)
        roads.append(rec)
        for i in range(len(pts) - 1):
            road_grid.add(pts[i], pts[i + 1], (cls, width, rec.get("n")))

    elements = {source_id(e):e for e in tagged}
    add_street_frontages(buildings, elements, roads, names, (bx0,bz0,bx1,bz1))

    # ------------------------------------------------------------ areas
    areas = []
    area_polys = {k: [] for k in AREA_KIND}
    for e in tagged:
        t = e["tags"]
        kind = None
        if t.get("leisure") == "park":
            kind = "park"
        elif t.get("landuse") in ("grass", "greenery", "recreation_ground", "village_green", "meadow") or t.get("natural") == "grassland":
            kind = "grass"
        elif t.get("leisure") == "garden" or t.get("landuse") == "flowerbed":
            kind = "garden"
        elif t.get("leisure") == "pitch":
            kind = "pitch"
        elif t.get("natural") == "water" or t.get("water") or t.get("leisure") == "swimming_area":
            kind = "water"
        elif (t.get("highway") == "pedestrian" and t.get("area") == "yes") or t.get("area:highway") or t.get("place") == "square" or t.get("man_made") == "courtyard":
            kind = "paved"
        elif t.get("amenity") == "parking" and t.get("parking", "surface") == "surface":
            kind = "parking"
        elif t.get("natural") == "wood" or t.get("landuse") == "forest":
            kind = "wood"
        elif t.get("landuse") == "construction":
            kind = "construction"
        elif t.get("leisure") == "playground":
            kind = "playground"
        elif t.get("leisure") == "track":
            kind = "track"
        if not kind:
            continue
        for p in polys_of(e):
            rec = {"id":source_id(e), "k": AREA_KIND.index(kind), "r": [flat(r) for r in p]}
            if t.get("sport"):
                rec["sport"] = t["sport"]
            if t.get("name"):
                rec["n"] = t["name"]
            areas.append(rec)
            area_polys[kind].append(p)
            if t.get("name") and kind in ("park", "grass", "paved", "garden", "water"):
                cx, cz = centroid(p[0])
                rad = max(math.hypot(x - cx, z - cz) for x, z in p[0])
                if rad < 400:
                    labels.append({"n": t["name"], "x": rnd(cx), "z": rnd(cz), "r": rnd(rad)})

    bridges = []
    for e in tagged:
        if e["tags"].get("man_made") == "bridge":
            for shape in polys_of(e):
                rec = {"id":source_id(e), "r":[flat(r) for r in shape]}
                if e["tags"].get("name"):
                    rec["n"] = e["tags"]["name"]
                bridges.append(rec)

    # ------------------------------------------------------------ obstacles index for scattering
    bld_index = PolyIndex(30)
    for b in buildings:
        ring = [(b["r"][0][i], b["r"][0][i + 1]) for i in range(0, len(b["r"][0]), 2)]
        bld_index.add([ring])
    for c in colliders:
        ring = [(c["p"][i], c["p"][i + 1]) for i in range(0, len(c["p"]), 2)]
        bld_index.add([ring])
    water_index = PolyIndex(60)
    for p in area_polys["water"]:
        water_index.add(p)

    def blocked(x, z, clear=2.5):
        if bld_index.hit(x, z) or water_index.hit(x, z):
            return True
        for a, b, (cls, width, _) in road_grid.near(x, z, width_max + clear):
            d = seg_dist(x, z, a[0], a[1], b[0], b[1])[0]
            if d < width / 2 + (4.0 if cls in (0, 1) else 0) + clear:
                return True
        return False

    width_max = 20.0

    # ------------------------------------------------------------ trees
    trees = []
    surveyed_trees = []
    tree_pts = PointGrid(8)

    def add_tree(x, z, h=None, crown=None, seed=0):
        if not (bx0 - 600 <= x <= bx1 + 600 and bz0 - 600 <= z <= bz1 + 600):
            return
        if h is None:
            h = 11 + 9 * h01("th", seed, x, z)
        if crown is None:
            crown = 3.2 + 2.6 * h01("tc", seed, x, z)
        trees.extend([rnd(x), rnd(z), rnd(h), rnd(crown)])
        tree_pts.add(x, z)

    for n in nodes.values():
        t = n.get("tags", {})
        if t.get("natural") == "tree" and "lat" in n:
            x, z = proj(n["lat"], n["lon"])
            hh = parse_len(t.get("height"))
            measured = None if "height" in t else survey["trees"].get(survey_key(source_id(n), [n["lat"], n["lon"]]))
            if measured is not None:
                hh = measured
            cr = parse_len(t.get("diameter_crown"))
            index = len(trees) // 4
            add_tree(x, z, hh if hh and 3 < hh < 45 else None, cr / 2 if cr and 2 < cr < 30 else None, n["id"])
            if measured is not None and len(trees) // 4 > index:
                surveyed_trees.append(index)
    for w in ways.values():
        if w.get("tags", {}).get("natural") == "tree_row":
            pts = way_pts(w)
            for i in range(len(pts) - 1):
                (ax, az), (bx, bz) = pts[i], pts[i + 1]
                L = math.hypot(bx - ax, bz - az)
                k = max(1, int(L // 9))
                for j in range(k + 1):
                    x, z = ax + (bx - ax) * j / k, az + (bz - az) * j / k
                    if not tree_pts.any_within(x, z, 5):
                        add_tree(x, z, seed=w["id"])
    scatter = {"park": (15, 0.42), "garden": (10, 0.5), "wood": (7, 0.85)}
    for kind, (step, prob) in scatter.items():
        for poly in area_polys[kind]:
            xs = [p[0] for p in poly[0]]
            zs = [p[1] for p in poly[0]]
            x0, x1 = max(min(xs), bx0 - 400), min(max(xs), bx1 + 400)
            z0, z1 = max(min(zs), bz0 - 400), min(max(zs), bz1 + 400)
            gx = x0
            while gx < x1:
                gz = z0
                while gz < z1:
                    if h01(kind, gx, gz) < prob:
                        x = gx + (h01("jx", gx, gz) - 0.5) * step * 0.9
                        z = gz + (h01("jz", gx, gz) - 0.5) * step * 0.9
                        if inside_poly((x, z), poly) and not tree_pts.any_within(x, z, step * 0.45) and not blocked(x, z, 2.0):
                            add_tree(x, z, seed=kind)
                    gz += step
                gx += step

    # Small trees shown on the Cowley Place verge and in the paved quad on the
    # 2025 site plan (PARKING_PLAN). Crown positions follow the drawing; heights are estimates.
    for x, z, h, crown in [(-1.3, 118.9, 4, 1.25), (-2.1, 125, 4.2, 1.4),
                           (-2, 127.4, 3.4, 1.15), (-3.3, 134.6, 4.2, 1.4),
                           (-4.3, 138.7, 5.2, 1.7), (-7, 139.8, 4.5, 1.4),
                           (-10.6, 146.6, 4.5, 1.5), (-0.5, 150.7, 5.5, 1.9),
                           (26.3, 98.3, 7.5, 3.2)]:
        if not tree_pts.any_within(x, z, 2):
            add_tree(x, z, h, crown)

    # Two retained lawn trees shown in the completed St Hilda’s garden plan.
    # The plan supplies location and crown spread. Heights are illustrative.
    for x, z, height, crown in [(-55.3,90.1,13,8.0), (-74.5,140.5,10,6.0)]:
        if not tree_pts.any_within(x,z,4):
            add_tree(x,z,height,crown)

    # ------------------------------------------------------------ furniture
    furn = []

    def add_furn(kind, x, z, ang=0.0):
        furn.extend([FURN.index(kind), rnd(x), rnd(z), rnd(ang, 2)])

    def facing_path(x, z):
        hit = road_grid.nearest(x, z, 8)
        if not hit:
            return 0.0
        _, qx, qz, _, _, _ = hit
        return math.atan2(qx - x, qz - z)

    for n in nodes.values():
        t = n.get("tags", {})
        if "lat" not in n or not t:
            continue
        x, z = proj(n["lat"], n["lon"])
        a = t.get("amenity")
        kind = None
        if a == "bench":
            kind = "bench"
        elif a in ("waste_basket", "recycling"):
            kind = "bin"
        elif a == "post_box":
            kind = "postbox"
        elif a == "telephone":
            kind = "phonebox"
        elif a == "bicycle_rental":
            kind = "bikedock"
        elif a == "bicycle_parking":
            kind = "bikerack"
        elif a in ("drinking_water",):
            kind = "drinking"
        elif a == "fountain":
            kind = "fountain"
        elif t.get("highway") == "street_lamp":
            kind = "lamp"
        elif t.get("highway") == "bus_stop":
            kind = "busstop"
        elif t.get("leisure") == "picnic_table":
            kind = "picnic"
        elif t.get("tourism") == "artwork" and t.get("artwork_type", "statue") in ("statue", "sculpture", "bust"):
            kind = "statue"
        elif t.get("historic") == "memorial" and t.get("memorial") in ("statue", "bust"):
            kind = "statue"
        if kind:
            add_furn(kind, x, z, facing_path(x, z) if kind in ("bench", "busstop", "phonebox", "bikedock", "picnic") else 0.0)

    # street lamps along roads and park paths (OpenStreetMap has very few mapped here)
    lamp_pts = PointGrid(10)
    for r in roads:
        if r["k"] not in (0, 1, 4, 7, 8):
            continue
        pts = [(r["p"][i], r["p"][i + 1]) for i in range(0, len(r["p"]), 2)]
        spacing = 30 if r["k"] in (0, 1, 8) else 34
        if r["k"] in (4, 7):
            mid = pts[len(pts) // 2]
            if not any(inside_poly(mid, p) for p in area_polys["park"]):
                continue
        offset = r["w"] / 2 + (1.4 if r["k"] in (0, 1) else 0.9)
        carry = spacing * 0.5
        side = 1
        for i in range(len(pts) - 1):
            (ax, az), (bx, bz) = pts[i], pts[i + 1]
            L = math.hypot(bx - ax, bz - az)
            if L < 1e-3:
                continue
            ux, uz = (bx - ax) / L, (bz - az) / L
            d = carry
            while d < L:
                x = ax + ux * d + uz * offset * side
                z = az + uz * d - ux * offset * side
                if not lamp_pts.any_within(x, z, 12) and not bld_index.hit(x, z):
                    add_furn("lamp", x, z, math.atan2(-uz * side, ux * side))  # arm points at the road
                    lamp_pts.add(x, z)
                side = -side if r["k"] in (0, 1, 8) else side
                d += spacing
            carry = d - L

    # ------------------------------------------------------------ write
    # All destinations are outdoor viewpoints, expressed relative to the fixed map origin.
    # Start on the quad, looking towards the Science Block's teaching wing.
    spawn = {"x":40, "z":99, "yaw":round(math.atan2(-14,12),4), "pitch":.055}
    landmarks = [
        {"id":"school-house","name":"School House","x":24,"z":8,"description":"Arthur Blomfield’s 1894 building has coursed rubble walls, pale stone dressings, slate gables and a clock cupola."},
        {"id":"white-bridges","name":"The White Bridges","x":-58,"z":-26.9,"description":"These two white footbridges cross separate channels between School Field and the school side of the Cherwell."},
        {"id":"school-field","name":"School Field","x":-184,"z":105,"yaw":-1.76,"pitch":-.04,"description":"The Cherwell divides around the school’s cricket field. From the square, look towards the pavilion and the trees along the eastern bank."},
        {"id":"pavilion","name":"School Field Pavilion","x":-145,"z":149,"yaw":-1.454,"pitch":-.12,
         "description":"The pavilion’s clock faces the cricket square above a white timber veranda. The dark scorebox stands beside it."},
        {"id":"cherwell","name":"River Cherwell","x":-99,"z":-12,"description":"The river divides around School Field. The two channels give the white bridges their distinctive setting."},
        {"id":"science-block","name":"Science Block",**spawn,
         "description":"The science teaching wing faces the main school quad.",
         "arrival":"You are on the quad facing the Science Block."},
        {"id":"school-quad","name":"Main School Quad","x":31.5,"z":133,"yaw":-1.102263,"pitch":.14,
         "arrival":"From the edge of the quad, follow the paving beside Colin Sanders past the Kingball courts.",
         "description":"Four Kingball courts sit on the school playground between the Iffley Road buildings and Cowley Place."},
        {"id":"school-frontage","name":"Cowley Place Frontage","x":-11.6,"z":95.0,"yaw":-1.52,"pitch":-.055,
         "arrival":"Across Cowley Place, the 1928 Building looks out over the rose beds and hoop-top railings.",
         "description":"A pruned tree stands on the lawn between the long classroom wing and the pale blue windows of the hall."},
        {"id":"cowley-place-walk","name":"Cowley Place Walk","x":12.09,"z":35.26,"yaw":2.629,"pitch":.16,
         "arrival":"Follow the bend towards Big School, or turn back towards the Junior School and the zebra crossing.",
         "description":"The flagstones by Big School give way to asphalt as Cowley Place passes the 1928 Building and bends towards the Peagram Building."},
        {"id":"music-courtside","name":"Music School Courtside Walk","x":97,"z":167,"yaw":.38,"pitch":.045,
         "arrival":"Follow the flags between the Music School windows and the blue Milham Ford courts towards the Quinn Building.",
         "description":"The walk turns around the Music School to meet the paved recess beneath the Quinn’s court-facing windows."},
        {"id":"christ-church-courts","name":"Christ Church All-Weather Courts","x":-99.9,"z":369.2,"yaw":-.526704,"pitch":.095,
         "arrival":"The two shared courts stretch towards the pavilion, with the fast court on the right.",
         "description":"White tennis lines and a second set of netball markings share the western surface beside the twin-gabled building."},
        {"id":"christ-church-pavilion","name":"Christ Church Sports Pavilion","x":-24,"z":314.8,"yaw":1.1004,"pitch":-.07,
         "arrival":"You arrive on the playing field looking towards the sports pavilion.",
         "description":"The pavilion faces Christ Church Sports Ground with a scoreboard and sheltered balconies overlooking the field."},
        {"id":"magdalen-bridge","name":"Magdalen Bridge","x":-16.54,"z":-71.64,"yaw":0.790477,"pitch":-.018,
         "arrival":"You arrive on the pavement at The Plain end of Magdalen Bridge. Follow the stone balustrade over the Cherwell.",
         "description":"Six of the bridge’s eleven openings carry the two river channels. Look back from School Field to see the arches and the cutwaters between them."},
        {"id":"big-school","name":"Big School","x":40,"z":17,"yaw":round(math.atan2(10,-26),4),
         "arrival":"You arrive facing the stained-glass end of the hall from Iffley Road.",
         "description":"Opened in 1966, this six-sided assembly hall combines brick walls, a concrete frame and a folded lead roof."},
        {"id":"tower-view","name":"Magdalen Tower View","x":-72,"z":-111,"description":"Magdalen College’s 144-foot bell tower rises above the High Street. The choir sings from the top on May Morning."},
    ]
    dash = [{"n":p["name"], "x":p["x"], "z":p["z"]} for p in landmarks]
    # Resolve original outline geometry, including holes, independently of mesh
    # simplification into building parts. Map selections survive renderer changes.
    highlights = []
    for key, name, kind, ids, source, description in FEATURES:
        osm_ids = [ids] if isinstance(ids, str) else list(ids)
        shapes = []
        for osm_id in osm_ids:
            elements = ways if osm_id.startswith("w") else rels
            mapped = polys_of(elements[int(osm_id[1:])])
            if not mapped:
                raise ValueError(f"Missing mapped footprint for {name} ({osm_id})")
            shapes.extend(mapped)
        shapes.sort(key=lambda poly: abs(area(poly[0])), reverse=True)
        x, z = centroid(shapes[0][0])
        if not inside_poly((x, z), shapes[0]):
            # Future OSM outlines can become concave: a segment midpoint moved
            # towards the centroid gives an interior point near the boundary.
            ring = shapes[0][0]
            for a, b in zip(ring, ring[1:] + ring[:1]):
                midpoint = ((a[0]+b[0])/2, (a[1]+b[1])/2)
                near = ((x+99*midpoint[0])/100, (z+99*midpoint[1])/100)
                if inside_poly(near, shapes[0]):
                    x, z = near
                    break
        polygons = [[flat(ring) for ring in poly] for poly in shapes]
        if key == "junior-school":
            # The street-facing wing and School House share one mapped outline.
            x, z = 7.8, 14.7
        feature = {"id":key, "name":name, "kind":kind, "r":polygons[0], "polygons":polygons, "osmIds":osm_ids,
                   "x":rnd(x), "z":rnd(z), "playable":bx0<=x<=bx1 and bz0<=z<=bz1,
                   "description":description, "source":source}
        if key == "milham-ford":
            feature["courtIds"] = []
            for court in areas:
                if court.get("sport") != "tennis":
                    continue
                outline = list(zip(court["r"][0][::2],court["r"][0][1::2]))
                if inside_poly(centroid(outline), shapes[0]):
                    feature["courtIds"].append(court["id"])
        if key == "christ-church-sports-ground":
            feature["owner"] = "Christ Church"
        if kind == "college":
            feature["owner"] = "St Hilda’s College"
        highlights.append(feature)

    world = {
        "v": 1,
        "origin": [lat0, lon0],
        "spawn": spawn,
        "bounds": [rnd(bx0), rnd(bz0), rnd(bx1), rnd(bz1)],
        "facts": FACTS,
        "landmarks": landmarks,
        "mapFeatures": highlights,
        "zones": zones,
        "buildings": buildings,
        "colliders": colliders,
        "roads": roads,
        "names": names,
        "areas": areas,
        "barriers": [],
        "bridges": bridges,
        "trees": trees,
        "furnitureKinds": FURN,
        "furniture": furn,
        "labels": labels,
        "dash": sorted(dash, key=lambda d: d["n"]),
        "credits": "© OpenStreetMap contributors",
        "attribution": "https://www.openstreetmap.org/copyright",
        "license": data["license"],
        "sourceDate": data["date"],
        "heightSurvey": {**survey["metadata"],
                         "buildingCount": sum(b.get("heightSource") == "lidar" for b in buildings),
                         "treeIndices": surveyed_trees},
    }
    if not args.without_vegetation_survey:
        vegetation = json.loads(TREE_SURVEY.read_text())
        # The island is in the same EA flight. Its fitted trees retain their mapped root slots.
        vegetation["crowns"].extend(json.loads(PLAIN_TREE_SURVEY.read_text())["crowns"])
        apply_tree_survey(world, vegetation)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(world, separators=(",", ":"))
    args.output.write_text(text)
    print(f"Wrote {args.output} ({len(text) / 1e6:.2f} MB)")
    print(f"  origin {lat0:.6f}, {lon0:.6f}; bounds x {bx0:.0f}..{bx1:.0f} z {bz0:.0f}..{bz1:.0f}")
    print(f"  buildings {len(buildings)} (colliders {len(colliders)}), roads {len(roads)}, areas {len(areas)}, "
          f"bridges {len(bridges)}, trees {len(world['trees']) // 4}, furniture {len(furn) // 4}, labels {len(labels)}, "
          f"tour destinations {len(dash)}")
    print("  landmarks: " + ", ".join(place["name"] for place in landmarks))


if __name__ == "__main__":
    main()
