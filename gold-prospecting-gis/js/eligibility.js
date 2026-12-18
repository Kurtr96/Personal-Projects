// Land eligibility rules for recreational (hand) gold panning.
// Every rule here is explained, with sources, in docs/land-eligibility.md.
// Edit this file to change how land is classified; the map reads nothing else.

window.ELIGIBILITY = (() => {
  // Display classes, most restrictive first. A place covered by several layers
  // takes the most restrictive class.
  const classes = {
    closed: {
      label: 'Closed',
      note: 'Not open for panning. Turn each kind on or off below.',
      // Drawn solid and faded as one layer, so overlaps stay a single shade.
      stroke: '#2a2e33', fill: '#2a2e33', fillOpacity: 1, weight: 0.5, layerOpacity: 0.72,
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
  // Top-level legend entries. Private and restricted land are listed (and
  // drawn) as kinds of "closed" land; their own class still shows in the
  // click info so you can tell "closed" from "permission" or "check first".
  const order = ['closed', 'open'];

  // The kinds of closed land, each with its own checkbox under "Closed".
  const closedKinds = [
    { key: 'military',    label: 'Military installations',                     sources: [['military', 'Census TIGER'], ['ownership', 'CPAD']] },
    { key: 'tribal',      label: 'Tribal reservations and trust land',         sources: [['tribal', 'Census TIGER']] },
    { key: 'statepark',   label: 'State parks',                                sources: [['ownership', 'CPAD']] },
    { key: 'local',       label: 'County and city parks and open space',       sources: [['ownership', 'CPAD']] },
    { key: 'wildlife',    label: 'Wildlife refuges and ecological reserves',   sources: [['ownership', 'CPAD']] },
    { key: 'city',        label: 'Incorporated cities',                        sources: [['city', 'Census TIGER']] },
    { key: 'otherpublic', label: 'Other public land (National Park Service, Caltrans, universities)', sources: [['ownership', 'CPAD']] },
    { key: 'private',     label: 'Private land and preserves (owner permission only)', sources: [['private', 'computed: county minus all mapped land'], ['ownership', 'CPAD']] },
    { key: 'restricted',  label: 'Restricted, check first (wilderness, study areas, water districts, State Lands)', sources: [['wilderness', 'USFS and BLM'], ['ownership', 'CPAD']] },
  ];

  // Managing-agency codes (set by scripts/fetch_land_status.py from CPAD) -> class.
  const agency = {
    BLM:         { cls: 'open',       why: 'BLM public land: casual hand panning needs no permit unless the land is withdrawn or someone holds a mining claim there.' },
    USFS:        { cls: 'open',       why: 'Cleveland National Forest: hand panning and non-motorized sluicing need no permit outside wilderness, withdrawals and developed sites. Stay below the high-water mark and off mining claims.' },
    DOD:         { cls: 'closed', sub: 'military',    why: 'Military land is closed to the public.' },
    NPS:         { cls: 'closed', sub: 'otherpublic', why: 'National Park Service units prohibit mineral collecting (36 CFR 2.1).' },
    FWS:         { cls: 'closed', sub: 'wildlife',    why: 'National Wildlife Refuge: mineral collecting prohibited.' },
    STATEPARK:   { cls: 'closed', sub: 'statepark',   why: 'State park: removing minerals is prohibited unless the unit designates rockhounding (14 CCR 4307, 4611).' },
    CDFW:        { cls: 'closed', sub: 'wildlife',    why: 'CDFW ecological reserve or wildlife area: disturbing land and streambeds is prohibited.' },
    SLC:         { cls: 'check',      why: 'State Lands Commission land: removing minerals generally needs a Commission permit.' },
    STATE_OTHER: { cls: 'closed', sub: 'otherpublic', why: 'State agency or university land (Caltrans, CAL FIRE, UC, SDSU): not open for collecting.' },
    WATER:       { cls: 'check',      why: 'Water district or utility land: reservoir watersheds are usually closed except for posted recreation. Ask the district.' },
    LOCAL:       { cls: 'closed', sub: 'local',       why: 'City, county or district land: local parks and open space prohibit removing rock and minerals.' },
    PRESERVE:    { cls: 'permission', why: 'Private conservation land (land trust, conservancy, HOA or other private holder): owner permission needed, and preserves rarely allow digging.' },
    PRIVATE:     { cls: 'permission', why: 'Private land (or land not in any public database): you need the owner\'s permission; without it, panning is trespass.' },
  };

  // Overlay layers drawn above ownership.
  const overlays = {
    wilderness: { cls: 'check',  why: 'Designated wilderness: withdrawn from mineral entry. Some forests allow incidental hand panning with no digging; others close wilderness entirely. Ask the managing office.' },
    wsa:        { cls: 'check',  why: 'BLM Wilderness Study Area: managed to protect wilderness character. Casual hand panning is usually allowed, but no surface disturbance. Confirm with BLM El Centro Field Office.' },
    city:       { cls: 'closed', sub: 'city',     why: 'Incorporated city: residential, commercial and city open-space land; city rules ban removing minerals from public land.' },
    tribal:     { cls: 'closed', sub: 'tribal',   why: 'Tribal reservation or trust land: no access without the tribe\'s permission.' },
    military:   { cls: 'closed', sub: 'military', why: 'Military installation: closed to the public.' },
  };

  // Every non-open verdict belongs to one of the closed kinds.
  function classify(layer, props) {
    const v = baseClassify(layer, props);
    if (v.cls === 'permission') return { ...v, sub: 'private' };
    if (v.cls === 'check') return { ...v, sub: 'restricted' };
    return v;
  }

  function baseClassify(layer, props) {
    if (layer === 'private') return agency.PRIVATE;
    if (layer === 'ownership') {
      return agency[props.agency] || { cls: 'check', why: `Unrecognized managing agency (${props.agency_name || 'unknown'}): verify before visiting.` };
    }
    if (layer === 'wilderness') return overlays[props.kind === 'wsa' ? 'wsa' : 'wilderness'];
    return overlays[layer] || { cls: 'check', why: 'Unclassified layer.' };
  }

  return { classes, order, closedKinds, classify, agency, overlays };
})();
