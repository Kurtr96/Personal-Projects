#!/usr/bin/env python3
"""Build the "near water" filter from the USGS National Hydrography Dataset.

Downloads NHD high-resolution flowlines, stream/wash areas and lakes/ponds for
San Diego County, buffers them by 100 ft, and writes
data/far_from_water.geojson: the parts of the county MORE than 100 ft from
mapped water, which the map grays out when the water filter is on.

Which features count (see docs/land-eligibility.md, "Water filter"):
  Flowlines  ftype 460 StreamRiver (perennial, intermittent, ephemeral)
             ftype 558 ArtificialPath (the channel line through rivers/lakes)
  Areas      ftype 460 StreamRiver, 484 Wash, 537 Area of Complex Channels
  Waterbody  ftype 390 LakePond
Left out: canals/ditches (336), pipelines (428), connectors (334), coastline
(566), underground conduits (420), reservoirs (436), swamps/marshes (466),
playas (361), estuaries (493).

Usage:  pip install shapely && python3 scripts/fetch_water.py
Needs data/county.geojson from scripts/fetch_land_status.py.
"""
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

from shapely import make_valid
from shapely.geometry import box, mapping, shape
from shapely.ops import transform, unary_union

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
NHD = "https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer"
LAYERS = {
    "flowline":  (6,  "ftype IN (460, 558)"),
    "area":      (9,  "FTYPE IN (460, 484, 537)"),
    "waterbody": (12, "FTYPE = 390"),
}
BUFFER_M = 30.48          # 100 ft
SIMPLIFY_M = 3.0
BBOX = (-117.62, 32.52, -116.07, 33.52)
TILE = 0.2                # degrees per download tile

# Local equirectangular projection in meters, centred on the county.
LON0, LAT0 = -116.85, 33.0
KX = 111320.0 * math.cos(math.radians(LAT0))
KY = 110574.0
to_m = lambda x, y, z=None: ((x - LON0) * KX, (y - LAT0) * KY)
to_deg = lambda x, y, z=None: (x / KX + LON0, y / KY + LAT0)


def query(layer, where, bbox):
    url = f"{NHD}/{layer}/query"
    feats, offset = [], 0
    while True:
        params = {
            "where": where, "outFields": "OBJECTID,ftype,fcode", "f": "geojson", "outSR": 4326,
            "geometry": ",".join(map(str, bbox)), "geometryType": "esriGeometryEnvelope",
            "inSR": 4326, "spatialRel": "esriSpatialRelIntersects",
            "maxAllowableOffset": 0.00002, "geometryPrecision": 6,
            "resultOffset": offset, "resultRecordCount": 2000,
        }
        body = urllib.parse.urlencode(params).encode()
        for attempt in range(5):
            try:
                req = urllib.request.Request(url, data=body, headers={"User-Agent": "gold-prospecting-gis/1.0"})
                with urllib.request.urlopen(req, timeout=300) as r:
                    gj = json.load(r)
                if "error" in gj:
                    raise RuntimeError(gj["error"])
                break
            except Exception as e:
                if attempt == 4:
                    raise
                print(f"    retry ({e})", file=sys.stderr)
                time.sleep(3 * 2 ** attempt)
        page = gj.get("features", [])
        feats += page
        if not page or not (gj.get("exceededTransferLimit") or gj.get("properties", {}).get("exceededTransferLimit")):
            return feats
        offset += len(page)


def tiles():
    y = BBOX[1]
    while y < BBOX[3]:
        x = BBOX[0]
        while x < BBOX[2]:
            yield (round(x, 4), round(y, 4), round(min(x + TILE, BBOX[2]), 4), round(min(y + TILE, BBOX[3]), 4))
            x += TILE
        y += TILE


def polygonal(g):
    if g.geom_type in ("Polygon", "MultiPolygon"):
        return g
    parts = [p for p in getattr(g, "geoms", []) if p.geom_type in ("Polygon", "MultiPolygon")]
    return unary_union(parts) if parts else None


def main():
    county_gj = json.loads((DATA / "county.geojson").read_text())
    county = transform(to_m, unary_union([shape(f["geometry"]) for f in county_gj["features"]]))

    lines, polys, stats = [], [], {}
    for name, (layer, where) in LAYERS.items():
        seen = set()
        for i, t in enumerate(tiles()):
            for f in query(layer, where, t):
                g = f.get("geometry")
                if not g:
                    continue
                p = f.get("properties", {})
                key = p.get("OBJECTID") or p.get("objectid") or f.get("id")
                if key in seen:  # features crossing tile edges come back twice
                    continue
                seen.add(key)
                code = p.get("fcode") or p.get("FCODE")
                stats[f"{name} {code}"] = stats.get(f"{name} {code}", 0) + 1
                geom = transform(to_m, shape(g))
                (lines if name == "flowline" else polys).append(geom)
            print(f"  {name}: tile {i + 1}, {len(seen)} features so far", end="\r")
        print(f"  {name}: {len(seen)} features              ")

    print("Buffering by 100 ft and merging…")
    near = unary_union([unary_union(lines).buffer(BUFFER_M, resolution=4)] +
                       [make_valid(p).buffer(BUFFER_M, resolution=4) for p in polys])
    near = near.intersection(county)
    far = county.difference(near)
    share = near.area / county.area
    print(f"  {share:.1%} of the county is within 100 ft of mapped water")

    far = far.simplify(SIMPLIFY_M, preserve_topology=True)
    far = transform(to_deg, far)
    # Cut into grid cells so browsers draw it reliably.
    feats = []
    x0, y0, x1, y1 = far.bounds
    step = 0.05
    y = y0
    while y < y1:
        x = x0
        while x < x1:
            piece = polygonal(make_valid(far.intersection(box(x, y, x + step, y + step))))
            if piece is not None and not piece.is_empty:
                feats.append({"type": "Feature", "properties": {}, "geometry": mapping(piece)})
            x += step
        y += step
    txt = json.dumps({"type": "FeatureCollection", "features": feats}, separators=(",", ":"))
    txt = re.sub(r"(\d+\.\d{5})\d+", r"\1", txt)
    (DATA / "far_from_water.geojson").write_text(txt)
    print(f"  wrote data/far_from_water.geojson: {len(feats)} pieces, {len(txt) / 1e6:.1f} MB")

    meta = {"updated": date.today().isoformat(), "buffer_ft": 100, "share_near_water": round(share, 4),
            "feature_counts": stats}
    (DATA / "water_meta.json").write_text(json.dumps(meta, indent=2))
    print("  feature counts by fcode:", stats)


if __name__ == "__main__":
    main()
