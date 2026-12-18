#!/usr/bin/env python3
"""Download land-status layers for San Diego County and write them to data/.

Sources (all public ArcGIS REST services):
  - County, incorporated cities, tribal land: US Census TIGERweb
  - Military installations: US Census TIGERweb Special Land Use Areas
  - Public and protected land by managing agency: California Protected Areas
    Database (CPAD), CA Natural Resources Agency
  - Wilderness: US Forest Service EDW (covers all agencies' wilderness)
Private land is computed as the county minus every other layer.

Usage:  pip install shapely && python3 scripts/fetch_land_status.py
"""
import json
import sys
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

from shapely import make_valid
from shapely.geometry import mapping, shape, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
BBOX = (-117.62, 32.52, -116.07, 33.52)  # San Diego County, lon/lat
SIMPLIFY = 0.00008                        # degrees, about 8 m

TIGER = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb"
SOURCES = {
    "county":     f"{TIGER}/tigerWMS_Current/MapServer/82",
    "landmass":   f"{TIGER}/USLandmass/MapServer/0",
    "water":      f"{TIGER}/Hydro/MapServer/1",
    "city":       f"{TIGER}/tigerWMS_Current/MapServer/28",
    "tribal":     f"{TIGER}/tigerWMS_Current/MapServer/36",
    "trust":      f"{TIGER}/tigerWMS_Current/MapServer/38",
    "military":   f"{TIGER}/Special_Land_Use_Areas/MapServer/3",
    "cpad":       "https://gis.cnra.ca.gov/arcgis/rest/services/Boundaries/CPAD_AgencyClassification/MapServer/0",
    "wilderness": "https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_Wilderness_01/MapServer/0",
    "blm_wild":   "https://gis.blm.gov/arcgis/rest/services/lands/BLM_Natl_NLCS_WLD_WSA/MapServer/0",
    "blm_wsa":    "https://gis.blm.gov/arcgis/rest/services/lands/BLM_Natl_NLCS_WLD_WSA/MapServer/1",
}

# CPAD managing agency -> short code used by js/eligibility.js
def cpad_agency(mng, level):
    m = (mng or "").lower()
    rules = [
        ("bureau of land management", "BLM"),
        ("forest service", "USFS"),
        ("department of defense", "DOD"),
        ("national park service", "NPS"),
        ("fish and wildlife service", "FWS"),
        ("department of parks and recreation", "STATEPARK"),
        ("department of fish and wildlife", "CDFW"),
        ("state lands commission", "SLC"),
        ("water", "WATER"), ("irrigation", "WATER"), ("public utilities", "WATER"), ("sweetwater authority", "WATER"),
        ("university", "STATE_OTHER"), ("department of", "STATE_OTHER"),
        ("county of", "LOCAL"), ("city of", "LOCAL"), ("port district", "LOCAL"),
        ("joint powers", "LOCAL"), ("parks and recreation", "LOCAL"), ("fire district", "LOCAL"), ("transit", "LOCAL"),
    ]
    for key, code in rules:
        if key in m:
            return code
    # Land trusts, conservancies, HOAs, clubs and other private holders
    return "PRESERVE"


def query(url, where="1=1", fields="*", extra=None):
    """Page through an ArcGIS layer, returning GeoJSON features in the county bbox."""
    feats, offset = [], 0
    while True:
        params = {
            "where": where, "outFields": fields, "f": "geojson", "outSR": 4326,
            "geometry": json.dumps({"xmin": BBOX[0], "ymin": BBOX[1], "xmax": BBOX[2], "ymax": BBOX[3],
                                    "spatialReference": {"wkid": 4326}}),
            "geometryType": "esriGeometryEnvelope", "inSR": 4326,
            "spatialRel": "esriSpatialRelIntersects", "returnGeometry": "true",
            "maxAllowableOffset": SIMPLIFY / 2, "geometryPrecision": 6,
            "resultOffset": offset, "resultRecordCount": 1000,
        }
        params.update(extra or {})
        body = urllib.parse.urlencode(params).encode()
        for attempt in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(url + "/query", data=body), timeout=180) as r:
                    gj = json.load(r)
                break
            except Exception as e:  # network hiccup: back off and retry
                if attempt == 3:
                    raise
                print(f"  retry ({e})", file=sys.stderr)
                time.sleep(2 ** attempt)
        if "error" in gj:
            raise RuntimeError(f"{url}: {gj['error']}")
        page = gj.get("features", [])
        feats += page
        if not page or not (gj.get("exceededTransferLimit") or gj.get("properties", {}).get("exceededTransferLimit")):
            return feats
        offset += len(page)


def clean(geom):
    g = geom if geom.is_valid else geom.buffer(0)
    return g


def polygonal(g):
    """Keep only the polygon parts of a geometry (make_valid can add lines)."""
    if g.geom_type in ("Polygon", "MultiPolygon"):
        return g
    parts = [p for p in getattr(g, "geoms", []) if p.geom_type in ("Polygon", "MultiPolygon")]
    return unary_union(parts) if parts else None


def to_feature(geom, props):
    g = make_valid(geom.simplify(SIMPLIFY, preserve_topology=True))
    g = polygonal(g)
    if g is None or g.is_empty:
        return None
    return {"type": "Feature", "properties": props, "geometry": mapping(g)}


def grid_split(geom, step=0.1):
    """Cut a huge geometry into grid cells so browsers draw it reliably."""
    x0, y0, x1, y1 = geom.bounds
    out, y = [], y0
    while y < y1:
        x = x0
        while x < x1:
            piece = geom.intersection(box(x, y, x + step, y + step))
            if not piece.is_empty and piece.area > 1e-9:
                out.append(piece)
            x += step
        y += step
    return out


def write(name, feats):
    feats = [f for f in feats if f]
    gj = {"type": "FeatureCollection", "features": feats}
    txt = json.dumps(gj, separators=(",", ":"))
    # trim coordinate precision to 5 decimals (~1 m) to keep files small
    import re
    txt = re.sub(r"(\d+\.\d{5})\d+", r"\1", txt)
    (DATA / name).write_text(txt)
    print(f"  wrote data/{name}: {len(feats)} features, {len(txt) / 1e6:.1f} MB")


def main():
    DATA.mkdir(exist_ok=True)

    print("County boundary")
    county_f = query(SOURCES["county"], "STATE='06' AND COUNTY='073'", "NAME")
    county = unary_union([clean(shape(f["geometry"])) for f in county_f])
    # TIGER counties run 3 nautical miles offshore; clip to the coastline.
    land = unary_union([clean(shape(f["geometry"])) for f in query(SOURCES["landmass"], "1=1", "NAME") if f.get("geometry")])
    county = clean(county.intersection(land))
    # The landmass layer runs offshore too, so also cut out the ocean and bays
    # (Census areal hydrography: H2053 ocean/sea, H2051 bay/estuary/gulf/sound).
    sea = [clean(shape(f["geometry"])) for f in query(SOURCES["water"], "MTFCC IN ('H2053','H2051')", "NAME,MTFCC")
           if f.get("geometry")]
    if sea:
        county = clean(county.difference(unary_union(sea)))
    county = polygonal(county)
    # Remove thin ribbons (under ~4 m wide) left where the water cut meets the border, and specks.
    county = clean(county.buffer(-2e-5).buffer(2e-5))  # ~2 m
    county = unary_union([p for p in getattr(county, "geoms", [county]) if p.area > 1e-6])
    write("county.geojson", [to_feature(county, {"name": "San Diego County"})])

    def clip(features, props_fn, group_key=None, min_share=0.0):
        """Clip to the county and optionally dissolve by a key.
        min_share drops features with less than that share of their area inside
        the county (slivers of neighbouring cities)."""
        groups = {}
        for f in features:
            if not f.get("geometry"):
                continue
            full = clean(shape(f["geometry"]))
            g = full.intersection(county)
            if g.is_empty or g.area < 1e-8 or g.area < min_share * full.area:
                continue
            p = props_fn(f["properties"])
            k = group_key(p) if group_key else id(f)
            if k in groups:
                groups[k][0].append(g)
            else:
                groups[k] = ([g], p)
        return [(unary_union(gs), p) for gs, p in groups.values()]

    layers = {}

    print("Incorporated cities")
    layers["city"] = clip(query(SOURCES["city"], "STATE='06'", "NAME"),
                          lambda p: {"name": p.get("NAME")}, min_share=0.2)

    print("Tribal land")
    trib = query(SOURCES["tribal"], "1=1", "NAME") + query(SOURCES["trust"], "1=1", "NAME")
    layers["tribal"] = clip(trib, lambda p: {"name": p.get("NAME")}, lambda p: p["name"])

    print("Military installations")
    layers["military"] = clip(query(SOURCES["military"], "1=1", "NAME"),
                              lambda p: {"name": p.get("NAME")}, lambda p: p["name"])

    print("Wilderness")
    wild = [dict(f, properties={"name": f["properties"].get("wildernessname"), "kind": "wilderness"})
            for f in query(SOURCES["wilderness"], "1=1", "wildernessname")]
    wild += [dict(f, properties={"name": f["properties"].get("NLCS_NAME"), "kind": "wilderness"})
             for f in query(SOURCES["blm_wild"], "1=1", "NLCS_NAME")]
    wild += [dict(f, properties={"name": f["properties"].get("NLCS_NAME"), "kind": "wsa"})
             for f in query(SOURCES["blm_wsa"], "1=1", "NLCS_NAME")]
    layers["wilderness"] = clip(wild, lambda p: p, lambda p: p["name"])

    print("Public and protected land (CPAD); this is the big one")
    cpad = query(SOURCES["cpad"], "COUNTY='San Diego'", "UNIT_NAME,MNG_AGNCY,AGNCY_LEV,ACCESS_TYP")
    layers["ownership"] = clip(
        cpad,
        lambda p: {"name": p.get("UNIT_NAME"), "agency": cpad_agency(p.get("MNG_AGNCY"), p.get("AGNCY_LEV")),
                   "agency_name": p.get("MNG_AGNCY"), "access": p.get("ACCESS_TYP")},
        lambda p: (p["agency"], p["agency_name"], p["name"]),
    )

    print("Private land (county minus everything else)")
    taken = unary_union([g for lyr in layers.values() for g, _ in lyr if lyr is not layers["wilderness"]])
    private = county.difference(taken)
    layers["private"] = [(g, {"name": "Private or unmapped land"}) for g in grid_split(private)]

    titles = {
        "private": "Private land", "ownership": "Public and protected land (CPAD)",
        "wilderness": "Wilderness or Wilderness Study Area", "tribal": "Tribal land", "military": "Military installation",
        "city": "Incorporated city",
    }
    CPAD_HOME = ("CPAD home page", "https://www.calands.org/cpad/")
    TIGER_HOME = ("TIGERweb home page", "https://tigerweb.geo.census.gov/tigerwebmain/TIGERweb_main.html")
    sources = {
        "private": ("Computed: county minus all mapped public, tribal, military and city land", []),
        "ownership": ("California Protected Areas Database (CPAD), CA Natural Resources Agency",
                      [CPAD_HOME, ("CPAD map service", SOURCES["cpad"])]),
        "wilderness": ("USFS National Wilderness Areas; BLM Wilderness and Wilderness Study Areas",
                       [("USFS wilderness service", SOURCES["wilderness"]),
                        ("BLM wilderness service", SOURCES["blm_wild"]),
                        ("BLM study area service", SOURCES["blm_wsa"])]),
        "tribal": ("US Census TIGER, American Indian reservations and off-reservation trust land",
                   [TIGER_HOME, ("Reservations service", SOURCES["tribal"]), ("Trust land service", SOURCES["trust"])]),
        "military": ("US Census TIGER, Military Installations",
                     [TIGER_HOME, ("Military installations service", SOURCES["military"])]),
        "city": ("US Census TIGER, Incorporated Places", [TIGER_HOME, ("Incorporated places service", SOURCES["city"])]),
    }
    county_links = [TIGER_HOME, ("County service", SOURCES["county"]),
                    ("Landmass service", SOURCES["landmass"]), ("Water service", SOURCES["water"])]
    links = lambda pairs: [{"label": l, "url": u} for l, u in pairs]
    manifest = {"updated": date.today().isoformat(), "layers": [
        {"layer": "county", "file": "county.geojson", "title": "County boundary and coastline",
         "source": "US Census TIGER counties, clipped to land", "links": links(county_links)}]}
    # bottom to top
    for name in ["private", "ownership", "city", "tribal", "military", "wilderness"]:
        write(f"{name}.geojson", [to_feature(g, p) for g, p in layers[name]])
        manifest["layers"].append({"layer": name, "file": f"{name}.geojson",
                                   "title": titles[name], "source": sources[name][0],
                                   "links": links(sources[name][1])})
    (DATA / "manifest.json").write_text(json.dumps(manifest, indent=2))
    print("Done. Wrote data/manifest.json")


if __name__ == "__main__":
    main()
