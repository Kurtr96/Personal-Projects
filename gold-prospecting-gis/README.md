# Gold Prospecting GIS

A web map for finding places in San Diego County where recreational gold panning is allowed. Land that's off-limits is grayed out.

## What it does

- **Basemaps:** Esri satellite (with place labels), OpenStreetMap, USGS Topo and OpenTopoMap.
- **Land status:** every part of the county is classified, using the rules in `js/eligibility.js`:
  - **Open** (gold outline, clear): BLM land and Cleveland National Forest
  - **Restricted: check first** (amber, dashed): wilderness, BLM Wilderness Study Areas, State Lands Commission and water district land
  - **Private: permission only** (light gray): private land and private preserves
  - **Closed** (dark gray): military, tribal land, state parks, county and city land, wildlife refuges and reserves, incorporated cities
- **Closed** covers everything that isn't open, with a checkbox for each kind (military, tribal, state parks, county and city land, wildlife areas, cities, other public land, private land, and restricted land to check first), so you can see what's behind the gray. All closed land is drawn in one flat shade, even where kinds overlap.
- Click any area to see who manages it, why it's classified that way, and links to the source data. The **Data sources** section in the sidebar links every dataset and map service.

The reasoning and sources behind every class are in [docs/land-eligibility.md](docs/land-eligibility.md).

## Run it

The page loads its data with `fetch`, so serve the folder over HTTP rather than opening the file directly:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Update the land data

```bash
pip install -r requirements.txt
python3 scripts/fetch_land_status.py
```

This downloads the layers into `data/` and takes about 15 seconds. Sources:

| Layer | Source |
|---|---|
| County, cities, tribal land, military, coastline | US Census TIGERweb |
| Public and protected land by managing agency | California Protected Areas Database (CPAD), CA Natural Resources Agency |
| Wilderness | USFS EDW national wilderness, BLM NLCS wilderness and Wilderness Study Areas |
| Private land | Computed: the county minus everything above |

## Project layout

```
index.html              page shell
css/app.css             styles
js/eligibility.js       land classes and rules (edit this to change classifications)
js/app.js               map, basemaps, layer loading, click info
scripts/fetch_land_status.py   data download and processing
data/                   generated GeoJSON + manifest.json
docs/land-eligibility.md       research notes and sources
vendor/                 Leaflet 1.9.4
```

## Known limits

- **Mining claims aren't shown yet.** An "open" area can still be covered by someone's active claim. Check BLM's MLRS before you go.
- **BLM withdrawals aren't mapped.** BLM's national land-status query service was returning errors when this was built.
- Private land is "whatever isn't in a public database", so a few public parcels missing from CPAD will show as private.

## Ideas for next layers

Historic mines (USGS MRDS), geology (gold-bearing Julian Schist), streams and drainages, active mining claims (BLM MLRS), and saved field notes and finds.

## Live site

Hosted with GitHub Pages at https://kurtr96.github.io/Personal-Projects/gold-prospecting-gis/ (Pages serves the repo's `main` branch from the root; `.nojekyll` at the repo root serves files as-is).
