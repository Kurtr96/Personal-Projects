#!/usr/bin/env python3
"""Build the "near water" filter from the USGS National Hydrography Dataset.

Downloads the NHD high-resolution GeoPackages for the two watersheds that
cover San Diego County (HU4 1807 Southern California Coastal and 1810
Southern Mojave-Salton Sea) from USGS's bulk download store, reads only the
features inside the county, buffers them by 100 ft, and writes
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

Usage:  pip install shapely && python3 scripts/fetch_water.py [--cache DIR]
Needs data/county.geojson from scripts/fetch_land_status.py. The downloads
(about 280 MB zipped, 740 MB unzipped) go to a temporary folder unless
--cache names one to keep them in; they are never committed.
"""
import argparse
import json
import math
import re
import sqlite3
import struct
import tempfile
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

from shapely import force_2d, make_valid, wkb
from shapely.geometry import box, mapping, shape
from shapely.ops import transform, unary_union

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
HU4S = ["1807", "1810"]
ZIP_URL = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Hydrography/NHD/HU4/GPKG/NHD_H_{}_HU4_GPKG.zip"
# table -> SQL filter on ftype
TABLES = {
    "NHDFlowline":  "ftype IN (460, 558)",
    "NHDArea":      "ftype IN (460, 484, 537)",
    "NHDWaterbody": "ftype = 390",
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


def gpkg_geom(blob):
    """Decode a GeoPackage geometry blob (header + WKB) to a 2D shapely geometry."""
    flags = blob[3]
    env = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(flags >> 1) & 0b111]
    return force_2d(wkb.loads(bytes(blob[8 + env:])))


def fetch_gpkg(hu4, cache):
    """Download and unzip one watershed's NHD GeoPackage, reusing a cached copy."""
    gpkg = cache / f"NHD_H_{hu4}_HU4_GPKG.gpkg"
    if gpkg.exists():
        return gpkg
    zpath = cache / f"NHD_{hu4}.zip"
    print(f"  downloading NHD watershed {hu4}…")
    req = urllib.request.Request(ZIP_URL.format(hu4), headers={"User-Agent": "gold-prospecting-gis/1.0"})
    with urllib.request.urlopen(req, timeout=900) as r, open(zpath, "wb") as out:
        while chunk := r.read(1 << 20):
            out.write(chunk)
    with zipfile.ZipFile(zpath) as z:
        name = next(n for n in z.namelist() if n.endswith(".gpkg"))
        with z.open(name) as src, open(gpkg, "wb") as out:
            while chunk := src.read(1 << 20):
                out.write(chunk)
    zpath.unlink()
    return gpkg


def read_features(gpkg, table, where, bounds):
    """Yield (fcode, geometry) for features in the bounding box, using the GeoPackage R-tree."""
    con = sqlite3.connect(f"file:{gpkg}?mode=ro", uri=True)
    sql = (f"SELECT t.fcode, t.SHAPE FROM {table} t JOIN rtree_{table}_SHAPE r ON t.OBJECTID = r.id "
           f"WHERE r.maxx >= ? AND r.minx <= ? AND r.maxy >= ? AND r.miny <= ? AND ({where})")
    for fcode, blob in con.execute(sql, (bounds[0], bounds[2], bounds[1], bounds[3])):
        if blob:
            yield fcode, gpkg_geom(blob)
    con.close()


def polygonal(g):
    if g.geom_type in ("Polygon", "MultiPolygon"):
        return g
    parts = [p for p in getattr(g, "geoms", []) if p.geom_type in ("Polygon", "MultiPolygon")]
    return unary_union(parts) if parts else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", type=Path, help="folder to keep the NHD downloads in")
    args = ap.parse_args()
    tmp = None
    if args.cache:
        cache = args.cache
        cache.mkdir(parents=True, exist_ok=True)
    else:
        tmp = tempfile.TemporaryDirectory()
        cache = Path(tmp.name)

    county_gj = json.loads((DATA / "county.geojson").read_text())
    county = transform(to_m, unary_union([shape(f["geometry"]) for f in county_gj["features"]]))

    county_deg = transform(to_deg, county)
    bounds = county_deg.bounds

    lines, polys, stats = [], [], {}
    for hu4 in HU4S:
        gpkg = fetch_gpkg(hu4, cache)
        for table, where in TABLES.items():
            n = 0
            for fcode, g in read_features(gpkg, table, where, bounds):
                if not g.intersects(county_deg):
                    continue
                stats[f"{table} {fcode}"] = stats.get(f"{table} {fcode}", 0) + 1
                geom = transform(to_m, g)
                (lines if table == "NHDFlowline" else polys).append(geom)
                n += 1
            print(f"  watershed {hu4} {table}: {n} features in the county")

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
    if tmp:
        tmp.cleanup()


if __name__ == "__main__":
    main()
