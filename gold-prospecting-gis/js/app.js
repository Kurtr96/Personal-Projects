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
  });
  map.createPane('county').style.zIndex = 450;
  map.getPane('county').style.pointerEvents = 'none';

  const groups = Object.fromEntries(E.order.map(c => [c, L.layerGroup().addTo(map)]));
  const counts = Object.fromEntries(E.order.map(c => [c, 0]));
  let visible = { closed: true, permission: true, check: true, open: true };
  try { visible = { ...visible, ...JSON.parse(localStorage.getItem('gpgis.visible') || '{}') }; } catch (_) {}

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function styleFor(cls) {
    const c = E.classes[cls];
    return { color: c.stroke, weight: c.weight, fillColor: c.fill, fillOpacity: c.fillOpacity, dashArray: c.dashArray || null };
  }

  function renderLegend() {
    document.getElementById('legend').innerHTML = E.order.map(k => {
      const c = E.classes[k];
      return `<li><label>
        <input type="checkbox" id="vis-${k}" data-cls="${k}" ${visible[k] ? 'checked' : ''}>
        <span class="sw" style="background:${c.fill}${Math.round(c.fillOpacity * 255).toString(16).padStart(2, '0')};border-color:${c.stroke};${c.dashArray ? 'border-style:dashed' : ''}"></span>
        <span><b>${c.label} ${counts[k] ? `<span class="count">(${counts[k]})</span>` : ''}</b><small>${c.note}</small></span>
      </label></li>`;
    }).join('');
  }
  document.getElementById('legend').addEventListener('change', e => {
    const k = e.target.dataset.cls; if (!k) return;
    visible[k] = e.target.checked;
    visible[k] ? groups[k].addTo(map) : map.removeLayer(groups[k]);
    try { localStorage.setItem('gpgis.visible', JSON.stringify(visible)); } catch (_) {}
  });

  function showInfo(src, props, verdict) {
    const c = E.classes[verdict.cls];
    const rows = [
      ['Layer', src.title],
      ['Name', props.name],
      ['Managed by', props.agency_name || props.agency],
      ['Unit', props.unit],
    ].filter(r => r[1]);
    document.getElementById('info-body').innerHTML = `
      <p class="verdict" style="background:${c.fill}33;border-left:4px solid ${c.stroke}">${esc(c.label)}</p>
      <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <p>${esc(verdict.why)}</p>
      ${src.source ? `<p><small>Source: ${esc(src.source)}</small></p>` : ''}`;
    document.getElementById('info').hidden = false;
  }

  function addLayer(src, gj) {
    for (const f of gj.features || []) {
      const verdict = E.classify(src.layer, f.properties || {});
      const lyr = L.geoJSON(f, { pane: 'cls-' + verdict.cls, style: () => styleFor(verdict.cls) });
      lyr.on('click', () => showInfo(src, f.properties || {}, verdict));
      lyr.addTo(groups[verdict.cls]);
      counts[verdict.cls]++;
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
    for (const k of E.order) if (!visible[k]) map.removeLayer(groups[k]);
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

  renderLegend();
  loadData();
}
