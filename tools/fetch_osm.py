#!/usr/bin/env python3
"""Fetch the public outdoor map around Magdalen College School from the OpenStreetMap API.

Keeps only the geometry and visual tags used by the game. No edits or API key are
required. The checked-in compressed source can always be rebuilt offline.
"""
import gzip
import json
import os
import ssl
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "oxford.osm.json.gz"
BBOX = (51.7455, -1.2533, 51.7536, -1.2408)  # includes the southern tip of Christ Church Sports Ground
ORIGIN = (51.7500, -1.2448)
API = "https://api.openstreetmap.org/api/0.6"

VISUAL_TAGS = {
    "name", "type", "building", "building:part", "building:levels", "building:min_level",
    "building:colour", "building:material", "height", "min_height", "roof:shape", "roof:height",
    "roof:colour", "roof:levels", "highway", "width", "sidewalk", "surface", "area", "area:highway",
    "landuse", "natural", "water", "leisure", "sport", "amenity", "tourism", "historic", "man_made",
    "place", "bridge", "diameter_crown", "artwork_type", "memorial",
}
LANDUSE = {"grass","greenery","recreation_ground","village_green","meadow","forest","flowerbed","construction"}
LEISURE = {"pitch","swimming_area","garden","park","playground","track","picnic_table"}
AMENITIES = {"parking","bench","bicycle_parking","waste_basket","recycling","drinking_water","fountain","post_box","telephone","bicycle_rental","school","university"}
NATURAL = {"water","wood","grassland","tree","tree_row"}
WHITE_BRIDGES = {46710104,49588154}
STREET_NAMES = {"Cowley Place","Iffley Road","The Plain","Cowley Road","St Clements Street"}
STREET_TAGS = {"oneway","lanes","junction","sidewalk:left","sidewalk:right","sidewalk:both",
               "cycleway:both","cycleway:left","cycleway:right","cycleway:left:lane","cycleway:right:lane",
               "cycleway:left:width","cycleway:right:width","cycleway:width"}
CROSSING_TAGS = {"crossing","crossing:markings","crossing_ref","tactile_paving"}


def request(path):
    context = ssl.create_default_context()
    if not context.cert_store_stats().get("x509_ca") and os.path.exists("/etc/ssl/cert.pem"):
        context.load_verify_locations("/etc/ssl/cert.pem")
    req = urllib.request.Request(f"{API}/{path}", headers={"User-Agent":"MCS-Simulator outdoor map builder/1.0", "Accept":"application/json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=70, context=context) as response:
                return json.load(response)["elements"]
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def drawn(tags):
    return (tags.get("building") not in (None,"no") or tags.get("building:part") not in (None,"no")
            or tags.get("highway") or tags.get("area:highway") or tags.get("natural") in NATURAL
            or tags.get("landuse") in LANDUSE or tags.get("leisure") in LEISURE
            or tags.get("amenity") in AMENITIES or tags.get("water")
            or tags.get("man_made") in ("bridge","courtyard")
            or tags.get("place") == "square" or tags.get("tourism") == "artwork")


def inside(x, y, ring):
    odd = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        if (ay > y) != (by > y) and x < (bx-ax)*(y-ay)/(by-ay) + ax:
            odd = not odd
    return odd


def sanitize(elements):
    nodes, ways, relations = ({e["id"]:e for e in elements if e["type"]==k} for k in ("node","way","relation"))
    chosen_relations = [e for e in relations.values() if e.get("tags",{}).get("type")=="multipolygon" and drawn(e["tags"])]
    school = next((r for r in chosen_relations if r.get("tags",{}).get("name")=="Magdalen College School"), {})
    school_rings = []
    for member in school.get("members",[]):
        if member["type"]=="way" and member["role"]=="outer":
            refs = ways[member["ref"]]["nodes"]
            if refs[0] != refs[-1]:
                raise ValueError("School boundary topology changed; verify the footpath filter before refreshing.")
            school_rings.append([(nodes[i]["lon"],nodes[i]["lat"]) for i in refs])

    def visual(e):
        tags=e.get("tags",{})
        if (not drawn(tags) or tags.get("indoor") or tags.get("location")=="underground" or tags.get("tunnel")
                or tags.get("level","0") not in ("0","") or tags.get("layer","0").startswith("-")):
            return {}
        if e["type"]=="node" and not (tags.get("natural")=="tree" or tags.get("amenity") in AMENITIES-{"school","university"}
                or tags.get("highway") in ("street_lamp","bus_stop","crossing") or tags.get("tourism")=="artwork" or tags.get("leisure")=="picnic_table"):
            return {}
        if "highway" in tags and e["type"]=="way" and e["id"] not in WHITE_BRIDGES:
            if tags.get("access") in ("no","private","permit","customers") or tags.get("service")=="driveway":
                return {}
            if tags["highway"] in ("path","track","steps","cycleway","footway","service","pedestrian"):
                pts=[nodes[n] for n in e.get("nodes",[])]
                if any(inside(pt["lon"],pt["lat"],ring) for pt in pts for ring in school_rings):
                    return {}
        cleaned={k:v for k,v in tags.items() if k in VISUAL_TAGS}
        if e["type"]=="way" and tags.get("highway") and tags.get("name") in STREET_NAMES:
            cleaned.update((k,tags[k]) for k in sorted(STREET_TAGS & tags.keys()))
        if e["type"]=="way" and tags.get("footway") in ("sidewalk","crossing","traffic_island"):
            cleaned["footway"]=tags["footway"]
        if e["type"]=="node" and tags.get("highway")=="crossing":
            cleaned.update((k,tags[k]) for k in sorted(CROSSING_TAGS & tags.keys()))
        if cleaned.get("amenity") not in AMENITIES:
            cleaned.pop("amenity",None)
        # Game labels use civic landmarks, public streets, fields and green space.
        if e["type"]=="node" or tags.get("building") in ("residential","house","apartments","terrace","detached","semidetached_house"):
            cleaned.pop("name",None)
        return cleaned

    kept = []
    member_way_ids=set()
    for r in chosen_relations:
        members=[m for m in r.get("members",[]) if m["type"]=="way" and m["role"] in ("outer","inner","")]
        if any(m["ref"] not in ways for m in members):
            raise ValueError(f"Incomplete relation {r['id']}")
        member_way_ids.update(m["ref"] for m in members)
        kept.append({"type":"relation","id":r["id"],"members":members,"tags":visual(r)})
    referenced_nodes=set()
    for w in ways.values():
        tags=visual(w)
        if not tags and w["id"] not in member_way_ids:
            continue
        rec={"type":"way","id":w["id"],"nodes":w["nodes"]}
        if tags:
            rec["tags"]=tags
        kept.append(rec)
        referenced_nodes.update(w["nodes"])
    for n in nodes.values():
        tags=visual(n)
        if not tags and n["id"] not in referenced_nodes:
            continue
        rec={"type":"node","id":n["id"],"lat":n["lat"],"lon":n["lon"]}
        if tags:
            rec["tags"]=tags
        kept.append(rec)
    return sorted(kept,key=lambda e:(e["type"],e["id"]))


def main():
    s,w,n,e=BBOX
    records=request(f"map.json?bbox={w},{s},{e},{n}")
    ways={e["id"] for e in records if e["type"]=="way"}
    # Map queries return incomplete relations at the edge. In particular, the
    # paired channels and playing-field island must share one closed water polygon.
    for r in list(records):
        tags=r.get("tags",{})
        if r["type"]!="relation" or tags.get("type")!="multipolygon" or not drawn(tags):
            continue
        if any(m["type"]=="way" and m["ref"] not in ways for m in r["members"]):
            print(f"Completing area relation {r['id']}",flush=True)
            full=request(f"relation/{r['id']}/full.json")
            records.extend(full)
            ways.update(e["id"] for e in full if e["type"]=="way")
    data={"attribution":"© OpenStreetMap contributors","license":"https://opendatacommons.org/licenses/odbl/1-0/",
          "date":datetime.now(timezone.utc).date().isoformat(),"bbox":BBOX,"elements":sanitize(records)}
    packed=gzip.compress(json.dumps(data,separators=(",",":"),ensure_ascii=False).encode(),mtime=0)
    OUT.parent.mkdir(parents=True,exist_ok=True)
    tmp=OUT.with_suffix(".new")
    tmp.write_bytes(packed)
    tmp.replace(OUT)
    print(f"Saved {len(data['elements']):,} visual map elements to {OUT.name} ({len(packed):,} bytes)")

if __name__=="__main__":
    main()
