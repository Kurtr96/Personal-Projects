#!/usr/bin/env python3
"""Download gold mines and prospects in San Diego County from the USGS
Mineral Resources Data System (MRDS) and write data/gold_mines.geojson.

MRDS is the same source behind many online "gold mine maps". It records
mines, prospects and occurrences, with development status and commodities.
Note: USGS stopped systematically updating MRDS in 2011.

Usage:  python3 scripts/fetch_gold_mines.py   (standard library only)
"""
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WFS = ("https://mrdata.usgs.gov/services/wfs/mrds?service=WFS&version=1.0.0"
       "&request=GetFeature&typeName=mrds&bbox=-117.62,32.52,-116.07,33.52")
COUNTY_FIPS = "f06073"  # San Diego County
NS = {"gml": "http://www.opengis.net/gml", "ms": "http://mapserver.gis.umn.edu/mapserver"}


def text(el, tag):
    found = el.find(f"ms:{tag}", NS)
    return (found.text or "").strip() if found is not None else ""


def main():
    # The server rejects Python's default user agent, so send a generic one.
    req = urllib.request.Request(WFS, headers={"User-Agent": "gold-prospecting-gis/1.0"})
    with urllib.request.urlopen(req, timeout=300) as r:
        root = ET.fromstring(r.read())
    feats = []
    for el in root.iter(f"{{{NS['ms']}}}mrds"):
        commodities = text(el, "code_list").split()
        if text(el, "fips_code") != COUNTY_FIPS or "AU" not in commodities:
            continue
        coords = el.find(".//gml:Point/gml:coordinates", NS)
        if coords is None:
            continue
        lon, lat = (float(v) for v in re.split(r"[,\s]+", coords.text.strip())[:2])
        feats.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [round(lon, 5), round(lat, 5)]},
            "properties": {
                "name": text(el, "site_name") or "Unnamed site",
                "status": text(el, "dev_stat") or "Unknown",
                "commodities": " ".join(commodities),
                "url": text(el, "url"),
                "dep_id": text(el, "dep_id"),
            },
        })
    out = ROOT / "data" / "gold_mines.geojson"
    out.write_text(json.dumps({"type": "FeatureCollection", "features": feats}, separators=(",", ":")))
    statuses = {}
    for f in feats:
        statuses[f["properties"]["status"]] = statuses.get(f["properties"]["status"], 0) + 1
    print(f"wrote {out.relative_to(ROOT)}: {len(feats)} gold sites {statuses}")


if __name__ == "__main__":
    main()
