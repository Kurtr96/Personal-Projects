// Gold Prospecting GIS: map, basemaps and land-status layers.
{
  const E = window.ELIGIBILITY;
  const SD_BOUNDS = [[32.53, -117.61], [33.51, -116.08]];

  // ---------- Map and basemaps ----------
  const map = L.map('map', { zoomControl: true }).fitBounds(SD_BOUNDS);
  L.control.scale({ imperial: true, metric: true }).addTo(map);
  window.gpgisMap = map; // handy for debugging in the console

  const esriAttr = 'Imagery &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community';
  const basemaps = {
    satellite: {
      label: 'Satellite',
      layer: L.layerGroup([
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: esriAttr }),
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, pane: 'shadowPane' }),
      ]),
    },
    osm: {
      label: 'Street (OSM)',
      layer: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }),
    },
    topo: {
      label: 'USGS Topo',
      layer: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 16, attribution: 'USGS The National Map',
      }),
    },
    terrain: {
      label: 'OSM Topo',
      layer: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: 'Map data &copy; OpenStreetMap contributors, SRTM | Style &copy; OpenTopoMap (CC-BY-SA)',
      }),
    },
  };

  let current = null;
  const bmWrap = document.getElementById('basemaps');
  function setBasemap(key) {
    if (current) map.removeLayer(basemaps[current].layer);
    current = key;
    basemaps[key].layer.addTo(map);
    for (const b of bmWrap.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.key === key);
    try { localStorage.setItem('gpgis.basemap', key); } catch (_) {}
  }
  bmWrap.innerHTML = Object.entries(basemaps)
    .map(([k, b]) => `<button type="button" data-key="${k}" aria-pressed="false">${b.label}</button>`).join('');
  bmWrap.addEventListener('click', e => { const k = e.target.closest('button')?.dataset.key; if (k) setBasemap(k); });
  let saved = null;
  try { saved = localStorage.getItem('gpgis.basemap'); } catch (_) {}
  setBasemap(basemaps[saved] ? saved : 'satellite');

  // ---------- Land status ----------
  // One pane per class so the most restrictive class always draws on top.
  E.order.slice().reverse().forEach((cls, i) => {
    const p = map.createPane('cls-' + cls);
    p.style.zIndex = 410 + i;
    if (E.classes[cls].layerOpacity) p.style.opacity = E.classes[cls].layerOpacity;
  });
  map.createPane('county').style.zIndex = 450;
  map.getPane('county').style.pointerEvents = 'none';

  // Layer groups: one per class, except Closed, which gets one per kind
  // ("closed.military", "closed.tribal", ...) so each can be toggled.
  const subKeys = E.closedKinds.map(k => 'closed.' + k.key);
  const keys = [...subKeys, ...E.order.filter(c => c !== 'closed')];
  const groups = Object.fromEntries(keys.map(k => [k, L.layerGroup().addTo(map)]));
  const counts = Object.fromEntries(keys.map(k => [k, 0]));

  let visible = Object.fromEntries(keys.map(k => [k, true]));
  try {
    const saved = JSON.parse(localStorage.getItem('gpgis.visible') || '{}');
    // Older saves had a single "closed" switch: apply it to every kind.
    if ('closed' in saved) for (const k of subKeys) if (!(k in saved)) saved[k] = saved.closed;
    // Private and restricted used to be their own top-level switches.
    if ('permission' in saved && !('closed.private' in saved)) saved['closed.private'] = saved.permission;
    if ('check' in saved && !('closed.restricted' in saved)) saved['closed.restricted'] = saved.check;
    for (const k of keys) if (k in saved) visible[k] = !!saved[k];
  } catch (_) {}

  const layerMeta = {}; // manifest entries by layer id, for source links
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function styleFor(cls) {
    const c = E.classes[cls];
    return { color: c.stroke, weight: c.weight, fillColor: c.fill, fillOpacity: c.fillOpacity, dashArray: c.dashArray || null };
  }

  function swatch(c) {
    const a = (c.layerOpacity || 1) * c.fillOpacity;
    return `<span class="sw" style="background:${c.fill}${Math.round(a * 255).toString(16).padStart(2, '0')};border-color:${c.stroke};${c.dashArray ? 'border-style:dashed' : ''}"></span>`;
  }
  const countTag = n => n ? ` <span class="count">(${n})</span>` : '';

  function renderLegend() {
    document.getElementById('legend').innerHTML = E.order.map(k => {
      const c = E.classes[k];
      if (k !== 'closed') {
        return `<li><label>
          <input type="checkbox" id="vis-${k}" data-key="${k}" ${visible[k] ? 'checked' : ''}>
          ${swatch(c)}
          <span><b>${c.label}${countTag(counts[k])}</b><small>${c.note}</small></span>
        </label></li>`;
      }
      const total = subKeys.reduce((n, sk) => n + counts[sk], 0);
      return `<li><label>
          <input type="checkbox" id="vis-closed" data-parent="closed">
          ${swatch(c)}
          <span><b>${c.label}${countTag(total)}</b><small>${c.note}</small></span>
        </label>
        <ul class="kinds">${E.closedKinds.map(kind => {
          const sk = 'closed.' + kind.key;
          const src = kind.sources.map(([id, label]) => {
            const url = layerMeta[id]?.links?.[0]?.url;
            return url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>` : esc(label);
          }).join(', ');
          return `<li><label>
            <input type="checkbox" id="vis-closed-${kind.key}" data-key="${sk}" ${visible[sk] ? 'checked' : ''}>
            <span>${kind.label}${countTag(counts[sk])}</span>
          </label>${src ? `<small class="src">Source: ${src}</small>` : ''}</li>`;
        }).join('')}</ul>
      </li>`;
    }).join('');
    syncParent();
  }

  // The Closed box is checked when every kind is on, half-checked when some are.
  function syncParent() {
    const box = document.getElementById('vis-closed'); if (!box) return;
    const on = subKeys.filter(k => visible[k]).length;
    box.checked = on === subKeys.length;
    box.indeterminate = on > 0 && on < subKeys.length;
  }

  function apply(k) {
    visible[k] ? groups[k].addTo(map) : map.removeLayer(groups[k]);
  }

  document.getElementById('legend').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.parent === 'closed') {
      for (const k of subKeys) {
        visible[k] = t.checked;
        apply(k);
        const box = document.querySelector(`[data-key="${k}"]`);
        if (box) box.checked = t.checked;
      }
    } else if (t.dataset.key) {
      visible[t.dataset.key] = t.checked;
      apply(t.dataset.key);
    } else return;
    syncParent();
    try { localStorage.setItem('gpgis.visible', JSON.stringify(visible)); } catch (_) {}
  });

  const linkList = links => links?.length
    ? ' · ' + links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')
    : '';

  // Overlay layers loaded from files written by their own scripts.
  const OVERLAY_SOURCES = [
    { title: 'Near-water filter', source: 'USGS National Hydrography Dataset (high resolution): streams, washes, lakes and ponds, buffered 100 ft',
      links: [{ label: 'NHD home page', url: 'https://www.usgs.gov/national-hydrography/national-hydrography-dataset' },
              { label: 'NHD map service', url: 'https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer' }] },
    { title: 'Water lines (NHD map tiles)', source: 'USGS The National Map, Hydro Cached tile service (pre-drawn NHD)',
      links: [{ label: 'Tile service', url: 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSHydroCached/MapServer' }] },
    { title: 'Gold mines and prospects', source: 'USGS Mineral Resources Data System (MRDS), gold sites in San Diego County',
      links: [{ label: 'MRDS home page', url: 'https://mrdata.usgs.gov/mrds/' },
              { label: 'MRDS web service', url: 'https://mrdata.usgs.gov/services/wfs/mrds?service=WFS&request=GetCapabilities' }] },
  ];

  function renderSources(manifest) {
    document.getElementById('sources-list').innerHTML = [...manifest.layers, ...OVERLAY_SOURCES].map(l => `
      <li><b>${esc(l.title)}</b><small>${esc(l.source || '')}</small>
      ${l.links?.length ? `<small>${l.links.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join(' · ')}</small>` : ''}</li>`).join('');
    document.getElementById('sources').hidden = false;
  }

  function showInfo(src, props, verdict) {
    const c = E.classes[verdict.cls];
    const rows = [
      ['Layer', src.title],
      ['Kind', verdict.sub && E.closedKinds.find(k => k.key === verdict.sub)?.label],
      ['Name', props.name],
      ['Managed by', props.agency_name || props.agency],
      ['Unit', props.unit],
    ].filter(r => r[1]);
    document.getElementById('info-body').innerHTML = `
      <p class="verdict" style="background:${c.fill}33;border-left:4px solid ${c.stroke}">${esc(c.label)}</p>
      <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <p>${esc(verdict.why)}</p>
      ${src.source ? `<p><small>Source: ${esc(src.source)}${linkList(src.links)}</small></p>` : ''}`;
    document.getElementById('info').hidden = false;
  }

  function addLayer(src, gj) {
    for (const f of gj.features || []) {
      const verdict = E.classify(src.layer, f.properties || {});
      // Everything that isn't open is drawn as one of the closed kinds.
      const drawAs = verdict.cls === 'open' ? 'open' : 'closed';
      const key = drawAs === 'closed' ? 'closed.' + verdict.sub : 'open';
      if (!groups[key]) { console.warn('No layer group for', key); continue; }
      const lyr = L.geoJSON(f, { pane: 'cls-' + drawAs, style: () => styleFor(drawAs) });
      lyr.on('click', () => showInfo(src, f.properties || {}, verdict));
      lyr.addTo(groups[key]);
      counts[key]++;
    }
  }

  const status = document.getElementById('data-status');
  async function loadData() {
    let manifest;
    try {
      const r = await fetch('data/manifest.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      manifest = await r.json();
    } catch (_) {
      status.className = 'note warn';
      status.textContent = 'No land-status data yet. Run scripts/fetch_land_status.py to download it.';
      renderLegend();
      return;
    }
    status.textContent = 'Loading land status…';
    for (const l of manifest.layers) layerMeta[l.layer] = l;
    renderSources(manifest);
    for (const src of manifest.layers) {
      try {
        const r = await fetch('data/' + src.file);
        const gj = await r.json();
        if (src.layer === 'county') {
          drawCounty(gj);
        } else {
          addLayer(src, gj);
        }
      } catch (err) {
        console.warn('Could not load', src.file, err);
      }
    }
    for (const k of keys) apply(k);
    status.className = 'note';
    status.textContent = manifest.updated ? `Data downloaded ${manifest.updated}.` : '';
    renderLegend();
  }

  // Outline the county and dim everything outside it.
  function drawCounty(gj) {
    const world = [[-90, -360], [-90, 360], [90, 360], [90, -360]];
    const holes = [];
    L.geoJSON(gj).eachLayer(l => {
      const ll = l.getLatLngs();
      const polys = Array.isArray(ll[0][0]) ? ll : [ll];
      for (const p of polys) holes.push(p[0]);
    });
    L.polygon([world, ...holes], { pane: 'county', stroke: false, fillColor: '#0b0d10', fillOpacity: 0.45, interactive: false }).addTo(map);
    L.geoJSON(gj, { pane: 'county', style: { color: '#ffd34d', weight: 2.5, fill: false }, interactive: false }).addTo(map);
  }

  // ---------- Overlays: gold mines and the near-water filter ----------
  map.createPane('mines').style.zIndex = 460;
  map.createPane('hydro').style.zIndex = 455;
  map.getPane('hydro').style.pointerEvents = 'none';
  const ov = { water: false, hydro: false, mines: true };
  try { Object.assign(ov, JSON.parse(localStorage.getItem('gpgis.overlays') || '{}')); } catch (_) {}
  const TRANSPARENT = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const ovLayers = {
    mines: null,
    // Land more than 100 ft from mapped water, pre-rendered as tiles by
    // scripts/build_water_tiles.py. Drawn in the closed-land pane so the gray
    // never doubles up; missing tiles are fully transparent.
    water: L.tileLayer('data/water_tiles/{z}/{x}/{y}.png', {
      pane: 'cls-closed', minNativeZoom: 8, maxNativeZoom: 14, maxZoom: 19,
      bounds: [[32.5, -117.65], [33.55, -116.05]], errorTileUrl: TRANSPARENT,
    }),
    // USGS's pre-drawn NHD tiles (transparent PNGs); native tiles stop at zoom 16.
    hydro: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSHydroCached/MapServer/tile/{z}/{y}/{x}', {
      pane: 'hydro', maxNativeZoom: 16, maxZoom: 19, attribution: 'USGS The National Map: National Hydrography Dataset',
    }),
  };
  const ovLoading = {};

  const PRODUCED = new Set(['Producer', 'Past Producer']);
  function mineMarker(f, latlng) {
    const produced = PRODUCED.has(f.properties.status);
    return L.circleMarker(latlng, {
      pane: 'mines', radius: produced ? 6 : 5, weight: 2,
      color: '#ffcf33', fillColor: produced ? '#ffcf33' : '#15181d', fillOpacity: 1,
    });
  }
  function minePopup(p) {
    return `<b>${esc(p.name)}</b><br>${esc(p.status)}<br><small>Commodities: ${esc(p.commodities)}</small>` +
      (p.url ? `<br><a href="${esc(p.url)}" target="_blank" rel="noopener">USGS record</a>` : '');
  }

  async function loadOverlay(name) {
    if (ovLayers[name] || ovLoading[name]) return ovLoading[name];
    ovLoading[name] = (async () => {
      const r = await fetch('data/gold_mines.geojson');
      if (!r.ok) throw new Error(r.status);
      const gj = await r.json();
      ovLayers.mines = L.geoJSON(gj, { pointToLayer: mineMarker, onEachFeature: (f, l) => l.bindPopup(minePopup(f.properties)) });
      document.getElementById('mines-count').textContent = `(${gj.features.length})`;
    })();
    try { await ovLoading[name]; } catch (err) {
      console.warn('Could not load overlay', name, err);
    } finally { ovLoading[name] = null; }
  }

  async function applyOverlay(name) {
    if (ov[name]) {
      await loadOverlay(name);
      if (ov[name] && ovLayers[name]) ovLayers[name].addTo(map);
    } else if (ovLayers[name]) {
      map.removeLayer(ovLayers[name]);
    }
  }

  const ovList = document.getElementById('overlays');
  for (const box of ovList.querySelectorAll('input[data-ov]')) box.checked = ov[box.dataset.ov];
  ovList.addEventListener('change', e => {
    const name = e.target.dataset.ov; if (!name) return;
    ov[name] = e.target.checked;
    applyOverlay(name);
    try { localStorage.setItem('gpgis.overlays', JSON.stringify(ov)); } catch (_) {}
  });

  renderLegend();
  loadData().then(() => { for (const name of ['mines', 'water', 'hydro']) applyOverlay(name); });
}
