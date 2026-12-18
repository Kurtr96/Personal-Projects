#!/usr/bin/env python3
"""Render the near-water filter as transparent map tiles.

Reads data/far_from_water.geojson (from scripts/fetch_water.py; too large to
load in a browser) and writes data/water_tiles/{z}/{x}/{y}.png: land more
than 100 ft from mapped water is solid gray, the rest transparent. The map
shows these tiles in the same pane as closed land, so the gray never doubles.

Zoom 14 tiles (about 8 m per pixel here) are drawn from the geometry; lower
zooms are built by downsampling. Fully transparent tiles are not written.

Usage:  pip install shapely pillow && python3 scripts/build_water_tiles.py
"""
import json
import math
import shutil
from pathlib import Path

from PIL import Image, ImageDraw
from shapely import STRtree
from shapely.geometry import box, shape

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "far_from_water.geojson"
OUT = ROOT / "data" / "water_tiles"
MAX_Z, MIN_Z = 14, 8
SIZE = 256
GRAY = (42, 46, 51, 255)  # same as the "closed" fill in js/eligibility.js


def lonlat_to_tile(lon, lat, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def tile_bounds(x, y, z):
    n = 2 ** z
    lon0 = x / n * 360 - 180
    lon1 = (x + 1) / n * 360 - 180
    lat0 = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 1) / n))))
    lat1 = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    return lon0, lat0, lon1, lat1


def draw_tile(geoms, x, y, z):
    img = Image.new("L", (SIZE, SIZE), 0)
    d = ImageDraw.Draw(img)
    to_px = lambda lon, lat: tuple((v - o) * SIZE for v, o in zip(lonlat_to_tile(lon, lat, z), (x, y)))
    for g in geoms:
        for poly in getattr(g, "geoms", [g]):
            if poly.geom_type != "Polygon" or poly.is_empty:
                continue
            d.polygon([to_px(*c) for c in poly.exterior.coords], fill=255)
            for ring in poly.interiors:
                d.polygon([to_px(*c) for c in ring.coords], fill=0)
    return img


def save(mask, z, x, y):
    """Write a tile from an 8-bit mask; skip fully transparent ones."""
    if mask.getbbox() is None:
        return False
    rgba = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    rgba.paste(Image.new("RGBA", (SIZE, SIZE), GRAY), mask=mask)
    p = OUT / str(z) / str(x) / f"{y}.png"
    p.parent.mkdir(parents=True, exist_ok=True)
    rgba.quantize(colors=16, method=Image.Quantize.FASTOCTREE).save(p, optimize=True)  # small palette PNG
    return True


def main():
    feats = json.loads(SRC.read_text())["features"]
    geoms = [shape(f["geometry"]) for f in feats]
    tree = STRtree(geoms)
    minx = min(g.bounds[0] for g in geoms); miny = min(g.bounds[1] for g in geoms)
    maxx = max(g.bounds[2] for g in geoms); maxy = max(g.bounds[3] for g in geoms)
    if OUT.exists():
        shutil.rmtree(OUT)

    masks = {}  # (x, y) -> mask at the current zoom
    x0, y1 = (int(v) for v in lonlat_to_tile(minx, miny, MAX_Z))
    x1, y0 = (int(v) for v in lonlat_to_tile(maxx, maxy, MAX_Z))
    total = (x1 - x0 + 1) * (y1 - y0 + 1)
    for i, x in enumerate(range(x0, x1 + 1)):
        for y in range(y0, y1 + 1):
            b = box(*tile_bounds(x, y, MAX_Z))
            hits = [geoms[j] for j in tree.query(b)]  # drawing clips to the tile
            mask = draw_tile(hits, x, y, MAX_Z) if hits else Image.new("L", (SIZE, SIZE), 0)
            masks[(x, y)] = mask
            save(mask, MAX_Z, x, y)
        print(f"  zoom {MAX_Z}: column {i + 1}/{x1 - x0 + 1}", end="\r")
    print(f"  zoom {MAX_Z}: {total} tiles checked")

    for z in range(MAX_Z - 1, MIN_Z - 1, -1):
        parents = {}
        for (x, y) in masks:
            parents.setdefault((x // 2, y // 2), None)
        new = {}
        for (px, py) in parents:
            big = Image.new("L", (SIZE * 2, SIZE * 2), 0)
            for dx in (0, 1):
                for dy in (0, 1):
                    m = masks.get((px * 2 + dx, py * 2 + dy))
                    if m is not None:
                        big.paste(m, (dx * SIZE, dy * SIZE))
            mask = big.resize((SIZE, SIZE), Image.Resampling.BOX)
            new[(px, py)] = mask
            save(mask, z, px, py)
        masks = new
        print(f"  zoom {z}: {len(masks)} tiles")

    n = sum(1 for _ in OUT.rglob("*.png"))
    mb = sum(p.stat().st_size for p in OUT.rglob("*.png")) / 1e6
    print(f"wrote {n} tiles, {mb:.1f} MB, to data/water_tiles/")


if __name__ == "__main__":
    main()
