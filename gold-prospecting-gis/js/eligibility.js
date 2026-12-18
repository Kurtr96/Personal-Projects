// Land eligibility rules for recreational (hand) gold panning.
// Every rule here is explained, with sources, in docs/land-eligibility.md.
// Edit this file to change how land is classified; the map reads nothing else.

window.ELIGIBILITY = (() => {
  // Display classes, most restrictive first. A place covered by several layers
  // takes the most restrictive class.
  const classes = {
    closed: {
      label: 'Closed',
      note: 'Panning not allowed: military, tribal, parks, refuges, cities',
      stroke: '#1f2226', fill: '#2a2e33', fillOpacity: 0.72, weight: 0.8,
    },
    permission: {
      label: 'Private: permission only',
      note: 'Private land and preserves: owner\'s written permission required',
      stroke: '#9aa0a7', fill: '#c4c8cd', fillOpacity: 0.62, weight: 0.5,
    },
    check: {
      label: 'Restricted: check first',
      note: 'Wilderness, study areas, State Lands Commission, water districts',
      stroke: '#d97a00', fill: '#f0a033', fillOpacity: 0.25, weight: 1.6, dashArray: '5 4',
    },
    open: {
      label: 'Open to casual panning',
      note: 'BLM and National Forest land open to mineral entry',
      stroke: '#ffc400', fill: '#ffd34d', fillOpacity: 0.06, weight: 2,
    },
  };
  const order = ['closed', 'permission', 'check', 'open'];

  // Managing-agency codes (set by scripts/fetch_land_status.py from CPAD) -> class.
  const agency = {
    BLM:         { cls: 'open',       why: 'BLM public land: casual hand panning needs no permit unless the land is withdrawn or someone holds a mining claim there.' },
    USFS:        { cls: 'open',       why: 'Cleveland National Forest: hand panning and non-motorized sluicing need no permit outside wilderness, withdrawals and developed sites. Stay below the high-water mark and off mining claims.' },
    DOD:         { cls: 'closed',     why: 'Military land is closed to the public.' },
    NPS:         { cls: 'closed',     why: 'National Park Service units prohibit mineral collecting (36 CFR 2.1).' },
    FWS:         { cls: 'closed',     why: 'National Wildlife Refuge: mineral collecting prohibited.' },
    STATEPARK:   { cls: 'closed',     why: 'State park: removing minerals is prohibited unless the unit designates rockhounding (14 CCR 4307, 4611).' },
    CDFW:        { cls: 'closed',     why: 'CDFW ecological reserve or wildlife area: disturbing land and streambeds is prohibited.' },
    SLC:         { cls: 'check',      why: 'State Lands Commission land: removing minerals generally needs a Commission permit.' },
    STATE_OTHER: { cls: 'closed',     why: 'State agency or university land (Caltrans, CAL FIRE, UC, SDSU): not open for collecting.' },
    WATER:       { cls: 'check',      why: 'Water district or utility land: reservoir watersheds are usually closed except for posted recreation. Ask the district.' },
    LOCAL:       { cls: 'closed',     why: 'City, county or district land: local parks and open space prohibit removing rock and minerals.' },
    PRESERVE:    { cls: 'permission', why: 'Private conservation land (land trust, conservancy, HOA or other private holder): owner permission needed, and preserves rarely allow digging.' },
    PRIVATE:     { cls: 'permission', why: 'Private land (or land not in any public database): you need the owner\'s permission; without it, panning is trespass.' },
  };

  // Overlay layers drawn above ownership.
  const overlays = {
    wilderness: { cls: 'check',  why: 'Designated wilderness: withdrawn from mineral entry. Some forests allow incidental hand panning with no digging; others close wilderness entirely. Ask the managing office.' },
    wsa:        { cls: 'check',  why: 'BLM Wilderness Study Area: managed to protect wilderness character. Casual hand panning is usually allowed, but no surface disturbance. Confirm with BLM El Centro Field Office.' },
    city:       { cls: 'closed', why: 'Incorporated city: residential, commercial and city open-space land; city rules ban removing minerals from public land.' },
    tribal:     { cls: 'closed', why: 'Tribal reservation or trust land: no access without the tribe\'s permission.' },
    military:   { cls: 'closed', why: 'Military installation: closed to the public.' },
  };

  function classify(layer, props) {
    if (layer === 'private') return agency.PRIVATE;
    if (layer === 'ownership') {
      return agency[props.agency] || { cls: 'check', why: `Unrecognized managing agency (${props.agency_name || 'unknown'}): verify before visiting.` };
    }
    if (layer === 'wilderness') return overlays[props.kind === 'wsa' ? 'wsa' : 'wilderness'];
    return overlays[layer] || { cls: 'check', why: 'Unclassified layer.' };
  }

  return { classes, order, classify, agency, overlays };
})();
