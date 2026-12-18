# Where you can and can't pan for gold in San Diego County

Research notes behind the map's land classes (`js/eligibility.js`). This is a screening guide, not legal advice. Always confirm a specific spot with the managing agency before you dig.

## The short version

| Class on the map | Land types | Can you pan? |
|---|---|---|
| **Open** (gold outline) | BLM public land and Cleveland National Forest, outside wilderness, withdrawals and developed sites | Yes: hand panning and non-motorized sluicing for personal use, no permit needed. You must stay off other people's mining claims. |
| **Restricted: check first** (amber, dashed) | Wilderness areas, land withdrawn from mineral entry, state-owned land that isn't a park, Bureau of Reclamation and water district land | Sometimes. Rules vary by unit; call first. |
| **Private: permission only** (light gray) | Private land, which is most of the county | Only with the owner's written permission. Otherwise it's trespass. |
| **Closed** (dark gray) | Military bases, tribal reservations, state parks, county and city parks, wildlife refuges and reserves, incorporated cities | No. |

Statewide, regardless of land type: **suction dredging and any motorized in-stream equipment is banned in California.** Plain gold pans are not affected.

## Land that's generally open

### BLM public land
BLM land that hasn't been withdrawn is open to mineral entry under the 1872 Mining Law. Recreational panning counts as *casual use*: activity that causes only negligible disturbance, using hand tools, with no permit or notice required (43 CFR 3809.5). In San Diego County, BLM land is a scattered patchwork in the east (McCain Valley, around Jacumba, the Otay and Sawtooth areas), and much of it is wilderness (see below).

Two catches:
- **Mining claims.** A valid unpatented claim gives the claimant the right to the minerals. Panning on someone's claim without permission is theft. Check claims in BLM's Mineral & Land Records System (MLRS) before you go. A future version of this map should add a claims layer.
- **Withdrawals.** Some BLM land is withdrawn from mineral entry (for example, around recreation sites or rights-of-way). Casual panning is sometimes still allowed, but confirm first.

### Cleveland National Forest
Forest Service guidance for the Pacific Southwest Region: panning, hand sluicing and metal detecting with hand tools and non-motorized equipment need no permit. Conditions:
- Dig in the streambed only below the high-water mark, and never cave in or undermine a bank.
- No panning in developed recreation sites (campgrounds, picnic areas), wilderness or withdrawn areas.
- Respect existing mining claims.
- Anything mechanized (motorized sluices, highbankers, dredges) needs a Notice of Intent or Plan of Operations, and is restricted by state law anyway.

No Cleveland-specific panning rule turned up in the research. Call the ranger district (Palomar, Descanso or Trabuco) before relying on the regional guidance.

## Restricted: check first

### Wilderness areas
Wilderness has been withdrawn from new mineral entry since 1984. Forests differ on whether casual panning is allowed: some close wilderness to panning entirely, others tolerate incidental hand panning with no digging. Wilderness areas in the county include Agua Tibia, Pine Creek, Hauser (Forest Service) and Otay Mountain, Sawtooth Mountains, Carrizo Gorge, Jacumba and Pinto Mountains (BLM). Treat them as closed unless the ranger district says otherwise.

### Other state land
State Lands Commission school-lands parcels are state-owned but not parks. Removing minerals from them generally needs a permit. Ask the Commission.

### Water district and Bureau of Reclamation land
Reservoir watersheds (San Vicente, El Capitan, Lake Hodges, Sutherland, and others) are usually closed to everything except the posted recreation, to protect drinking water.

## Closed

### Military land
Camp Pendleton, MCAS Miramar, Naval Base Point Loma, North Island, Coronado and the other installations are closed to the public.

### Tribal reservations
San Diego County has more reservations than any other US county (18). They are sovereign land: no access without the tribe's permission. This includes the Mesa Grande, Santa Ysabel, Los Coyotes and Pala areas near historic gold ground.

### State parks: Anza-Borrego, Cuyamaca Rancho, Palomar Mountain and others
14 CCR 4307 bars removing earth, sand, gravel, minerals or rocks from state park units. Panning counts as rockhounding, which is allowed only in units that specifically designate it (14 CCR 4610–4611). None of San Diego County's state parks are known to allow it, and Anza-Borrego's own brochure lists rocks among the things you may not disturb or remove. Cuyamaca Rancho (the old Stonewall Mine) is in the heart of the gold belt but is closed.

### County and city parks and preserves
San Diego County's park rules (County Code of Administrative Ordinances, Title 4) and the City of San Diego's open-space rules bar removing earth, rock and minerals, gold included.

### Wildlife refuges and ecological reserves
The San Diego National Wildlife Refuge complex (federal) and CDFW ecological reserves and wildlife areas (state) prohibit disturbing the land and the streambeds.

### Cities and developed land
Incorporated cities are almost entirely private residential or commercial property or public parks, both covered above. The map marks every incorporated city closed so residential and commercial areas stay grayed out.

## Statewide rules that apply everywhere

- **Suction dredging is banned** throughout California. Fish and Game Code 5653.1 prohibits motorized suction dredges, and CDFW still cites dredgers (most recently in June 2026). SB 637 (2016) set a permit path through the State Water Board, but I found no sign that any permits have been issued under it.
- **Motorized equipment in or near water** (pumps, highbankers) can trigger the same restrictions and a CDFW Lake or Streambed Alteration agreement. Stick to pans and hand sluices.
- **Muddy water:** don't let sediment plumes travel downstream; State Parks units that allow panning cap visible plumes at 20 feet.

## Where the gold actually is

San Diego County produced about 219,800 oz of gold through 1959, almost all of it from hard-rock veins in the **Julian–Banner district**. Only about 700 oz came from placers. The gold belt runs south-southwest from Julian–Banner through Cuyamaca, Deer Park and **Pine Valley** (including Descanso). Placer gold was first found in 1869 near Wynola and in Coleman Creek. Small placers are also reported along the San Diego River and in dry washes of the San Ysidro Mountains.

Much of that belt is private land, Cuyamaca Rancho State Park or tribal land, so the open land that's left is mostly Cleveland National Forest around the edges. That's exactly what this map is meant to show. Good next layers: historic mine locations (USGS MRDS), geology (gold-bearing Julian Schist), active mining claims (BLM MLRS), and streams.

## Water filter: which water counts

Placer gold is heavy, so it settles where water slows down: in stream gravels, on bedrock, behind boulders, on the inside of bends and in old channels. USGS notes that as much as 90% of the gold recovered from stream placers is found in the bottom 3 feet of gravel and the top foot of bedrock. So the near-water filter keeps land within 100 ft of natural water and grays out the rest.

| Counted | NHD feature | Why |
|---|---|---|
| Yes | Streams and rivers: perennial, intermittent and ephemeral (flowline type 460) | Where placers form. In San Diego County most channels are intermittent or ephemeral, and dry washes count. |
| Yes | Artificial paths (flowline type 558) | The channel line NHD draws through rivers and lakes; without them, gaps would appear. |
| Yes | Stream and river areas, washes, areas of complex channels (area types 460, 484, 537) | Wide channels and desert washes, such as those in the San Ysidro Mountains where small placers are reported. |
| Yes | Lakes and ponds (waterbody type 390) | You asked for ponds. Gold is only likely where a stream feeds in, but the shoreline is kept. |
| No | Canals and ditches, pipelines, underground conduits, connectors | Man-made; no natural gravel concentration. |
| No | Reservoirs (436) | Drowned valleys behind dams, and nearly all are closed water-district land anyway. Their feeder streams are still counted. |
| No | Swamps and marshes, playas, estuaries, the coastline | Not placer settings. |

**What 100 ft means in practice:** NHD's 1:24,000 mapping standard puts 90% of well-defined features within 40 ft of their true position, and small or meandering streams can be off by more. A 100 ft corridor leaves room for that error plus the channel and its low banks. It won't capture higher bench gravels (old stream terraces) that can sit well above and away from today's channel.

Historic placer gold in the county was minor: about 700 oz, against about 219,800 oz from lode mines. Reported placer spots include Banner Creek (near the Banner Creek placer deposits at about 3,400 ft), the creek near Julian where Fred Coleman found placer gold in 1869, the San Diego River, and dry washes in the San Ysidro Mountains. Use the gold mines layer alongside the filter: streams draining the lode mines around Julian, Banner and Pine Valley are the best candidates.

## Sources

- [43 CFR 3809.5, casual use definition (govinfo)](https://www.govinfo.gov/content/pkg/CFR-2011-title43-vol2/pdf/CFR-2011-title43-vol2-sec3809-5.pdf)
- [BLM: Can I keep this?](https://www.blm.gov/learn/can-i-keep-this)
- [BLM California recreation activities](https://www.blm.gov/programs/recreation/recreation-activities/California)
- [USFS San Bernardino NF: Prospecting (Pacific Southwest Region guidance)](https://fs.usda.gov/r05/sanbernardino/natural-resources/geology/prospecting)
- [USFS Black Hills: Gold panning, rockhounding and metal detecting (closed areas incl. wilderness)](https://www.fs.usda.gov/r02/blackhills/recreation/gold-panning-rockhounding-metal-detecting)
- [USFS Prescott: Rocks & minerals (withdrawal areas)](https://www.fs.usda.gov/r03/prescott/recreation/rocks-minerals)
- [14 CCR 4307, state parks geological features (Justia)](https://regulations.justia.com/states/california/title-14/division-3/chapter-1/section-4307)
- [14 CCR 4611, rockhounding (Cornell LII)](https://law.cornell.edu/regulations/california/14-CCR-4611)
- [California State Parks: Gold panning](https://www.parks.ca.gov/?page_id=30708)
- [Anza-Borrego Desert State Park](https://parks.ca.gov/?page_id=638) and [park brochure](https://www.parks.ca.gov/pages/638/files/ABDSP2017Park_Brochure_09182017_6pp_crop.pdf)
- [Anza-Borrego Foundation: Leave what you find](https://theabf.org/leave-what-you-find-why-collecting-wood-and-plant-material-isnt-allowed-in-anza-borrego-desert-state-park/)
- [San Diego County Parks rules and regulations](https://sdparks.org/content/sdparks/en/AboutUs/RulesandRegulations.html)
- [City of San Diego open space park rules](https://www.sandiego.gov/park-and-recreation/parks/oscp/rules)
- [CDFW: Suction dredge permits](https://wildlife.ca.gov/Licensing/Suction-Dredge-Permits)
- [CDFW citations, Siskiyou County](https://wildlife.ca.gov/News/Archive/cdfw-continues-to-cite-individuals-in-siskiyou-county-for-illegal-suction-dredge-mining)
- [Fish and Game Code 5653.1](https://california.public.law/codes/fish_and_game_code_section_5653.1)
- [State Water Board: Suction dredge mining](https://water.waterboards.ca.gov/water_issues/programs/npdes/suction_dredge_mining.html)
- [Western Mining History: Julian–Banner district](https://westernmininghistory.com/library/526/page1), [Pine Valley district](https://westernmininghistory.com/library/537/page1), [San Diego County gold production](https://westernmininghistory.com/library/48/page1)
- [USGS: Prospecting for gold in the United States](https://pubs.usgs.gov/gip/prospect2/prospectgip.html), [USGS fact sheet on placer gold (90% in lowest gravels and top of bedrock)](https://pubs.usgs.gov/fs/1998/0058/report.pdf), [USGS Bulletin 1857-G: Gold in placer deposits](https://pubs.usgs.gov/publication/b1857G)
- [USGS: NHD positional accuracy](https://usgs.gov/faqs/what-positional-accuracy-national-hydrography-dataset-nhd), [NHD feature classes data dictionary](https://www.usgs.gov/ngp-standards-and-specifications/national-hydrography-dataset-nhd-data-dictionary-feature-classes)
- [Western Mining History: Banner Creek placer deposits](https://westernmininghistory.com/mine-detail/10140517/), [Times of San Diego: San Diego County's mining era](https://timesofsandiego.com/arts/2025/12/08/gold-in-the-mountains-the-story-of-san-diego-countys-amazing-mining-era/), [Gold prospecting near San Diego](https://www.goldrushnuggets.com/goprnesandic.html)
- [USGS Mineral Resources Data System (MRDS)](https://mrdata.usgs.gov/mrds/)
- [BLM Surface Management Agency service](https://gis.blm.gov/arcgis/rest/services/lands/BLM_Natl_SMA_LimitedScale/MapServer)
