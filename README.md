# Magdalen College School Simulator

**[Play the public multiplayer simulator](https://mcs-simulator.pages.dev/)** · [Explore the 3D map](https://mcs-simulator.pages.dev/#flyover) · [Start at the White Bridges](https://mcs-simulator.pages.dev/#white-bridges) · [Visit Iffley Road](https://mcs-simulator.pages.dev/#iffley-road) · [Open the aerial photograph](https://mcs-simulator.pages.dev/#aerial)

Start on the main school quad facing the Science Block, then explore Magdalen College School and its surrounding Oxford streets on foot or by bike. Cross the two branches of the Cherwell from School Field, ride over Magdalen Bridge and turn onto High Street. Real street lengths and building footprints come from OpenStreetMap. The game runs in a WebGL 2 browser on desktop or mobile.

Follow the [Oxford streetscape plan](ROADMAP.md) for the next passes on buildings, landscape, lighting and street life.

![School House and the White Bridges, rendered by the simulator](web/assets/campus-view.jpg)

## Play locally

Use Node.js 22.15 or later. The simulator includes its browser dependencies and fonts.

```sh
node server/local.mjs
```

Open [the local simulator](http://127.0.0.1:8784). Choose **Play** to join the shared campus. Select **Solo** in the menu to explore on your own. Open two tabs in multiplayer to see the avatars together. Each tab receives its own temporary session. To play across devices on your local network, start the server with `HOST=0.0.0.0 node server/local.mjs` and open the host computer’s LAN address on each device. Use the `PORT` environment variable to change port 8784.

## Explore

![The Junior School garden seen from The Plain, alongside the timber playground on The Spit](docs/junior-playground.jpg)

From The Plain, look across the pale paths and flower borders towards the stone bay of the Junior School. Choose **Junior School Garden** on the map for this street view. Its share link opens in spring on a first visit and respects a saved season. Across the water, **The Spit Playground** has a timber fort and suspended bridge modelled from a school photograph. [Visit the garden](https://mcs-simulator.pages.dev/#junior-school-garden) · [Visit The Spit](https://mcs-simulator.pages.dev/#the-spit) · [School photograph, 2021](https://www.mcsoxford.org/wp-content/uploads/2021/05/Juniors-Playground-017-scaled.jpg)

Along Cowley Place, flagstones lead past the white houses at Nos. 2–3 and the concrete window bay of Big School. Beyond the bend, asphalt footways and short white parking dashes continue towards the Peagram Building. [Walk along Cowley Place](https://mcs-simulator.pages.dev/#cowley-place-walk)

On Iffley Road, walk south from the tree-planted island at The Plain. The school-side footway passes the Science Block, a glazed bus shelter, the row of rooflights on the Quinn Building and the Music School beside Milham Ford. At the court end, a mature tree rises over clipped hedges, brickwork and low planting. Across the road, brick bays and painted oriels step down and up again along the terrace. [Walk from The Plain](https://mcs-simulator.pages.dev/#iffley-road-walk) · [See the Music School from Iffley Road](https://mcs-simulator.pages.dev/#music-school)

![The Plain, Iffley Road and the Milham Ford frontage in the simulator](docs/iffley-road-walk.jpg)

![Player-height views of the Milham Ford tennis courts, Music School, Christ Church pavilion and all-weather courts](docs/milham-music-christ-church.jpg)

The garden below Big School’s stained glass has silver-green planting, cream summer flowers and three blue-framed art displays. The narrow paved strip continues towards the Science Block, where glossy leaves rise from a brick bed and a grass bank runs beneath the laboratory windows. Both gardens can be viewed from the opposite pavement. [Big School Garden](https://mcs-simulator.pages.dev/#big-school-garden) · [Science Block Frontage](https://mcs-simulator.pages.dev/#science-frontage) · [Before and after](docs/iffley-school-gardens.jpg)

![Big School, the 1928 Building garden and the white houses on Cowley Place in the simulator](docs/cowley-place.jpg)

- **Junior School on Cowley Place.** Three slate gables rise over the recessed stone-mullioned windows. The two chimney stacks reach about 15.2 and 14.4 m above the model foundation. Around the corner, a two-storey projecting window overlooks The Plain. Choose Junior School in the Buildings menu to highlight the shared School House footprint. [Visit the Junior School](https://mcs-simulator.pages.dev/#junior-school) · [Exterior photographs and survey notes](data/junior-school.md)
- **Cowley Place Frontage.** Low hoop-top railings run beside the lawn and roses of the 1928 Building. Look above its blue-grey casements for the square grille inside the dark roundel on the gable. [Walk along the frontage](https://mcs-simulator.pages.dev/#school-frontage)

![The School Field pavilion, main quad, Michael Peagram Building and Christ Church Sports Pavilion in the simulator](docs/school-site-walk.jpg)

- **School Field Pavilion.** The clock gable sits over a five-bay white veranda facing the cricket field. A separate dark scorebox stands nearby. The approaches to the White Bridges change from gravel to worn turf on the open field. [Start at the pavilion](https://mcs-simulator.pages.dev/#pavilion) · [Pavilion and scorebox references](data/school-field-pavilion.md)
- **Main School Quad.** Follow the stone flags along Colin Sanders, past the four painted Kingball courts. The Science recess has a short projecting ramp. A T-shaped joint divides the brushed concrete apron at the 1928 Building, with a separate pad set into the tarmac. The asphalt continues past the cycle stands into the forecourt. [Walk across the quad](https://mcs-simulator.pages.dev/#school-quad) · [Player-height views](docs/main-quad-paving.jpg) · [Survey notes](data/main-quad-paving.md)
- **Christ Church Sports Pavilion.** Visit the field side for the clock, scoreboard and curved stairs at the ends of the balconies. The smaller red-brick building by the hard courts has its own double-pitched roof. Its precise use is unconfirmed. [Start on the field](https://mcs-simulator.pages.dev/#christ-church-pavilion) · [Courtside building references](data/christ-church-outbuilding.md)
- **Michael Peagram Building.** From Cowley Place, the green eaves turn the corner above the pale dining colonnade. Walk between the piers and the glazed frontage, or use the flyover to see the two rows of art-room rooflights. The 2022 timber-clad link meets the Studio beside the older dining block. [Start at Peagram](https://mcs-simulator.pages.dev/#michael-peagram) · [Fly above the roof](https://mcs-simulator.pages.dev/#flyover/michael-peagram) · [Exterior references](data/michael-peagram.md)
- **Sports Hall and Studio.** The Sports Hall has a shallow metal barrel roof above the playing field. Beside it, the Studio’s copper-coloured upper floor rests over its translucent façade and pale colonnade. Both use their own mapped buildings and roof surveys. [Play beside the Sports Hall](https://mcs-simulator.pages.dev/#sports-hall) · [Studio architect’s photographs](https://originalfield.com/our-projects/magdalen-college-school-sports-hall/)
- **School Field and the Cherwell.** Start on the cricket square facing the pavilion. The April 2023 Environment Agency survey supplies 61 tree crowns on School Field and 25 more along the school-side riverbanks. Their heights range from 5.8 to 29.2 m. Crown shapes follow the survey. Most stem positions and all species assignments are estimates. Picket fencing, a low spectator rail and clipped hedges frame the playing grounds. [Start on School Field](https://mcs-simulator.pages.dev/#school-field) · [Vegetation survey](data/cherwell-tree-survey.md)
- **School House.** Seen from the White Bridges, the stepped slate gables, projecting bays and clock cupola follow the school’s historic exterior. The roof ridges range from about 12.4 to 13.8 m above the model’s foundation, and the cupola reaches about 17.8 m. [View from the White Bridges](https://mcs-simulator.pages.dev/#white-bridges)
- **Quincentenary Building.** From the school forecourt you can see both of the Quinn’s brick gables. The drawing puts the two ridges about 8.2 and 8.5 m above ground. Along Iffley Road, single and paired rooflights sit in the long street-facing pitch. Planted beds and low ironwork edge the school-facing verge. [Visit the Quinn](https://mcs-simulator.pages.dev/#quincentenary) · [Elevation and survey notes](data/quincentenary.md)
- **Magdalen Bridge.** Walk from The Plain onto the stone bridge. Six river arches span the two channels, with smaller openings beneath the approaches. Look along the balustrades for the widened seating bays and the twelve lanterns that light up at dusk. [Start on the bridge](https://mcs-simulator.pages.dev/#magdalen-bridge) · [Historic plan and modelling notes](data/magdalen-bridge.md)
- **The Plain and Cowley Place.** Start at the Cowley Place zebra crossing and head towards the roundabout or follow the pavement south to the school entrance. The street geometry uses mapped crossings and measured carriageway widths around the school. [Explore The Plain](https://mcs-simulator.pages.dev/#the-plain) · [School transport statement, existing conditions](https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/n371q34a42u6wi84.pdf#page=10)
- **East Oxford houses.** The two-storey red cottages on Cowley Road give way to four taller houses and a longer yellow-brick terrace. Sash windows sit in real recesses, with projecting sills, slate courses and reviewed ridge stacks. The Cape of Good Hope marks the fork with Iffley Road. [Walk along Cowley Road](https://mcs-simulator.pages.dev/#cowley-road) · [See the source measurements](data/east-oxford-houses.md)
- **Garden boundaries.** Visit the paired stone cottages on Cowley Road to see their low wall and ironwork, or follow the High Street railings towards the carved Danby Gateway. [Cottage railings](https://mcs-simulator.pages.dev/#cowley-cottages) · [Botanic Garden approach](https://mcs-simulator.pages.dev/#danby-gate)
- **Opposite the school.** Eight townhouses on Iffley Road share a mapped footprint. From the pavement you can see where individual rooflines step, where bay windows project and where two front doors share an entrance stair. [Visit the Iffley terrace](https://mcs-simulator.pages.dev/#iffley-terrace)
- **Big School.** The Iffley Road end has a band of stained glass set into a concrete frame. Around the corner, the six-sided lead roof rises between two pitched end roofs. The model follows the hall’s mapped footprint, published elevations and 2020 LiDAR. The glass pattern, trim and lead seams are approximate. [Start outside Big School](https://mcs-simulator.pages.dev/#big-school) · [Council photographs and elevations](https://mycouncil.oxford.gov.uk/mgConvert2PDF.aspx?ID=87926#page=29)
- **School car park.** The parking lines meet a tapered stone kerb beside the Richard Record colonnade. Numbered bays, access hatching and minibus lettering follow the existing-site drawings. The one-way arrows and speed hump follow the transport statement. Paint wear, slab sizes and parked vehicles are illustrative. [Start in the car park](https://mcs-simulator.pages.dev/#school-car-park) · [Parking references](data/school-car-park-finishes.md) · [Colonnade photographs and paving notes](data/entrance-quad-footway.md)
- **3D campus map.** Select **3D view** on the campus map to fly over the same spot. Drag to pan, scroll or pinch to zoom, and use the curved arrows to rotate. Place names identify the buildings and grounds. While you explore, your multiplayer avatar stays where you left it. **Back to map** returns to the atlas. **Walk here** lands at the crosshair, and **Walk nearby** uses open ground within 12 metres. Landing ends an active landmark run. [Fly over Christ Church Sports Ground](https://mcs-simulator.pages.dev/#flyover/christ-church-sports-ground) · [Fly over the Science Block](https://mcs-simulator.pages.dev/#flyover/science-block)
- **Iffley Road.** Walk past the Science Block, the 1928 Building and the Colin Sanders Building as they stood before the planned redevelopment. Their exterior models follow mapped footprints, LiDAR roof profiles and published school and planning illustrations. Window divisions and joinery are approximate. [Planning elevations and photographs](https://mycouncil.oxford.gov.uk/documents/s87926/Magdalen%20College%20School%2025.02092.FUL%20-%20Presentation.pdf)
- **Richard Record Building and Music School.** The sixth-form centre faces the quad with a six-bay stone colonnade, buff brickwork and a standing-seam zinc roof. At Milham Ford, the Music School has a low roof with two sloping sides and a raised glazed rooflight. Follow the flags around its gable to the Quinn Building. Four rows of curved cycle shelters stand in front of the twin gables. Both buildings follow the mapped footprints and 2020 roof survey. The Music School’s partly obscured doors and windows are approximate, as are minor end windows on the sixth-form centre and the exact finish colours on both. [Sixth-form centre photographs](https://www.timronalds.co.uk/magdalen-college-school-sixth-form-centre) · [Council materials specification, section 8](https://mycouncil.oxford.gov.uk/documents/s24954/15-01152-FUL%20Magdalen%20College%20School.pdf#page=6) · [School site illustration](https://www.mcsoxford.org/wp-content/uploads/2019/07/3D-School-Site-Map-April-2019.pdf) · [Walk between Music and the courts](https://mcs-simulator.pages.dev/#music-courtside)
- **White Bridges.** Follow the 2020 LiDAR terrain across the riverbanks to School House. Near the bridges, desktop water reflects the actual trees, rails and façades. Touch devices use sky reflections to keep the scene lightweight.
- **Milham Ford courts.** Two green mesh gates stand open beside the outer tennis screens. Six blue playing areas share green run-offs. White tennis lines cross the ochre lines of three netball layouts. At walking height you can see the centre straps, net winders and baseline screens. The sports equipment and gate positions are representative. [Visit the courts](https://mcs-simulator.pages.dev/#milham-ford)
- **Cherwell riverbanks.** Follow the water around School Field to see how the banks rise from low meadow edges to steeper slopes. The shoreline follows mapped water and measured ground heights. Exposed soil, grass and rushes are inferred from the bank profile. [Start above the White Bridges](https://mcs-simulator.pages.dev/#flyover)
- **Christ Church Sports Ground.** The whole field is walkable. Summer shows eleven mapped grass tennis courts and the close-mown cricket square. The location and outline of the square come from the survey. The 22-yard match strip within it represents a summer setup. The other seasons show two football pitches with goals. The northern pitch follows OpenStreetMap. The southern pitch takes its dimensions and orientation from the 11 January 2014 aerial survey. Its position is shifted about 15 metres to clear the newer cricket cage. Four artificial cricket practice lanes stand beside the pavilion year-round. The western all-weather complex has two shared courts lined for tennis and netball, with a separate fast tennis court alongside. [Visit the all-weather courts](https://mcs-simulator.pages.dev/#christ-church-courts) [Visit the ground](https://mcs-simulator.pages.dev/#christ-church-sports-ground) · [Open the winter football layout](https://mcs-simulator.pages.dev/#christ-church-football) · [Visit Milham Ford](https://mcs-simulator.pages.dev/#milham-ford)
- **Aerial photography.** Select **Aerial** on the campus map to see the Environment Agency’s 11 January 2014 photograph under the building outlines, courts and sports-ground boundary. The same view appears on the minimap. The winter photograph shows floodwater on parts of the meadow and predates later construction. In 3D, the photograph fades into view on distant ground. Flooded meadows, the redeveloped Richard Record site and mapped hard surfaces keep their present-day appearance.
- **Christ Church Sports Pavilion.** The clock, scoreboard and sheltered balconies face the cricket field. In summer the green wheeled wicket covers sit outside on the flagged terrace. Six rooflights sit on the steep slate slope between the two shallow end roofs. The exterior follows the mapped footprint, the Environment Agency roof survey, Jonathan A Jones’s 2022 field-side photographs and the college’s approach-side photo H. Rear window spacing, joinery dimensions and finish colours are approximate. [Field-side photograph](https://commons.wikimedia.org/wiki/File:Christ_Church_Oxford_Pavilion_3.jpg) · [College approach-side photograph](https://www.chch.ox.ac.uk/college/christ-church-boat-club-information) · [School site illustration, building 5](https://www.mcsoxford.org/wp-content/uploads/2019/07/3D-School-Site-Map-April-2019.pdf)
- **St Hilda’s College.** Across Cowley Place from MCS, walk past the Hall Building and library, then follow the Anniversary Building around the bend. The garden paths lead to the separate Riverside Pavilion above the Cherwell and towards the older South Building. Each building has a walking arrival and its own view. [Start on Cowley Place](https://mcs-simulator.pages.dev/#st-hildas) · [View the pavilion](https://mcs-simulator.pages.dev/#hildas-pavilion)
- **Campus map.** The Buildings menu groups the school buildings and St Hilda’s College under their own names. Select either the Junior School Garden or The Spit Playground to see its outline. Choose a destination and select Visit to arrive on foot, or click a point on the map to travel to nearby walkable ground. The minimap rotates with the camera and shows nearby players and your run target.
- **Landmark run.** Ride or walk through three flags in sequence. The game records your best time on this device. Fast travel ends the current run.
- **Character and lighting.** Choose one of six outfits, including a burgundy blazer and cricket whites. Scrub the Oxford clock from sunrise to night, switch to live local time, or change the weather and season. Discoveries, outfit, lighting and personal best are saved locally.
- **Shared campus.** Up to 32 explorers can see each other walk, jump and cycle. Other players appear under system-assigned bird names. The multiplayer protocol carries a bounded pose and an outfit number. There is no chat or free-text input.
- **Photos.** Save a PNG of the current camera view with the game interface hidden.

| Action | Desktop |
| --- | --- |
| Walk or sprint | WASD or arrow keys, hold Shift to sprint |
| Look or zoom | Click the scene to capture the mouse, or drag to look. Q and F turn the view. Scroll to zoom |
| Change camera | V toggles first and third person |
| Jump or toggle bike | Space to jump, E or B for the bike |
| Campus map and fast travel | M or select the minimap |
| Start or end a landmark run | L or R |
| Save a photo | P |
| Time of day or minimap orientation | T for time, Y for north-up |
| Light, multiplayer and other settings | Esc or the menu button |

On a touchscreen, steer with the left joystick and drag the view with a second finger. Jump, Bike and Sprint are on the right. The field guide and menu give access to fast travel, runs, lighting and photos.

## How the Stanford template works

Matthew Yu’s Stanford simulator builds a browser world in layers. Its offline tools process OpenStreetMap footprints and USGS LiDAR into data packs for terrain, buildings and vegetation. Hand-built geometry gives landmarks their recognisable silhouettes. The Three.js client adds the articulated student, bicycle, camera, minimap and lighting. A Cloudflare room exchanges player movement independently of the world geometry, so every visitor renders the campus locally. [Original post](https://x.com/matthewyuart/status/2127459644188819528) · [Stanford simulator](https://stanfordsimulator.com/) · [Creator’s implementation notes and source](https://github.com/matthewyuart/stanford-simulator#readme)

The Oxford version uses Imperial’s map pipeline and Three.js city renderer. OpenStreetMap features, LiDAR heights and the aerial photograph share an east/south local coordinate system. The same centre lines and bridge profiles control the drawn decks and walkable crossings. School House, Big School, the pavilion and Magdalen Tower have custom exteriors aligned to their mapped footprints. Roof details, supplemental planting and heights without a reliable survey match are estimates. [Imperial Simulator](https://github.com/Realkai1221/ImperialCampus)

## Rebuild the Oxford map

The repository includes the compressed source extract in `data/oxford.osm.json.gz`. Run `python3 tools/build_world.py` to rebuild `web/data/world.json` offline. To refresh from OpenStreetMap, run `python3 tools/fetch_osm.py` before rebuilding. The 1 December 2026 extract covers roughly 862 by 902 metres with its local origin at 51.7500° N, 1.2448° W. The checked-in map contains 544 building records, 295 road and path segments, 244 ground polygons and six mapped bridge footprints.

The extract and the derived world database are available under the Open Database Licence. © OpenStreetMap contributors. [Data attribution](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

The Environment Agency survey at MCS was flown on 15 March 2020. The simulator resamples the 1 m ground survey to a 2 m grid and uses surface measurements for 343 building records and 37 individually mapped trees. The April 2023 vegetation survey supplies 86 fitted crowns around School Field and the school-side riverbanks, eight more on The Plain, and heights for five trees along Iffley Road. To reproduce the survey assets, see the dependencies and cache options in `tools/build_terrain.py`, `tools/build_heights.py` and `tools/build_aerial.py`. Rebuilding the ordinary map uses the checked-in height measurements. The browser loads the finished assets from the game’s own origin.

LiDAR and vertical aerial photography © Environment Agency copyright and/or database right 2022. All rights reserved. Licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). [Terrain](https://www.data.gov.uk/dataset/01b3ee39-da3f-47b6-83da-dc98e73a461f/lidar-composite-dtm-2022-1m) · [Surface heights](https://www.data.gov.uk/dataset/cf3f1137-c12b-44a1-a835-e80fe4a60b92/lidar-composite-dsm-2022-1m) · [Aerial photography](https://www.data.gov.uk/dataset/4921f8a1-d47e-458b-873b-2a489b1c8165/vertical-aerial-photography)

Run `python tools/build_aerial_ground.py` with Pillow 13.0.0 to rebuild the mobile 3D texture from the checked-in photograph and map. Its alpha channel masks the winter floodwater and present-day footprints.

| Implementation | Where to look |
| --- | --- |
| Geographic source, projection and landmark records | `tools/fetch_osm.py`, `tools/build_world.py`, `web/data/world.json` |
| Iffley Road exteriors, riverside landmarks and Oxford skyline | `web/src/iffley-buildings.js`, `web/src/christ-church-pavilion.js`, `web/src/world-buildings.js` |
| World geometry, collision and bridge elevations | `web/src/world.js`, `web/src/world-city.js`, `web/src/geom.js` |
| Oxford sun, night sky, weather and time controls | `web/src/env.js`, `web/src/time-controls.js` |
| Character, camera, input and bike | `web/src/player.js`, `web/src/input.js`, `web/src/outfits.js` |
| Field guide, minimap and timed run | `web/src/guide.js`, `web/src/run.js` |
| Menus, main loop, photo capture and remote avatars | `web/src/main.js`, `web/src/peers.js` |
| Room protocol and hosting | `web/src/network.js`, `server/room.mjs`, `server/worker.mjs` |

The renderer draws repeated parts in batches. Both clients carry the same seeded landscape and communicate through the same-origin `/api/presence` endpoint. A moving client exchanges updates up to five times per second. The client interpolates remote poses between updates. A missing heartbeat expires the session after 20 seconds.

## Test and host

```sh
node --test tests/*.test.mjs
```

To test a running instance, use `node scripts/check-live.mjs <simulator-url>`. It checks that both clients can join, receive movement and leave.

Cloudflare Pages serves `web/` at [mcs-simulator.pages.dev](https://mcs-simulator.pages.dev/). Its `/api/presence` function forwards requests to the multiplayer Worker through the `CAMPUS` service binding. The Worker owns the existing shared room and redirects visitors who open the earlier address to Pages.

From the repository root, deploy changes to the room with `npx wrangler@4 deploy --config server/wrangler.jsonc`. Publish the site and Pages Function with `npx wrangler@4 pages deploy web --project-name mcs-simulator --branch main --force`. Check the public release with `node scripts/check-live.mjs https://mcs-simulator.pages.dev`.

For an optional Sites deployment, supply the project’s own `.openai/hosting.json` locally with its `project_id`, `"d1": "DB"` and `"r2": null`. Its self-contained Worker uses the checked-in SQLite migration in `drizzle/`. Build and verify the Worker with the following commands.

```sh
node scripts/build-sites.mjs
node scripts/check-sites.mjs
```

## Oxford references and credits

- The college plan identifies the four St Hilda’s buildings. The garden geometry follows Gort Scott’s completed plan, aligned to the five corners of the Riverside Pavilion and the mapped lawns. The ground model suppresses the earlier layout visible in the 2014 photograph. The historical atlas still displays the original survey. Plant species, path finishes and details of the elevations are illustrative. [College site plan](https://www.st-hildas.ox.ac.uk/asset/dda-access-facilities-feb-2021.pdf) · [Completed elevations and landscape plan](https://gortscott.com/uploads/files/StHildasBS1_AJ_211118.pdf#page=6) · [College building history](https://www.st-hildas.ox.ac.uk/about-us/our-buildings)
- Christ Church describes its seasonal pitches and courts. The installer documents the cricket facility’s four lanes, contrasting artificial grass strips and four-metre-high green cage. [Christ Church sports facilities](https://www.chch.ox.ac.uk/college/undergraduate/societies-sport-music-and-more) · [Cricket nets construction case study](https://www.slattersportsconstruction.com/case-studies/christ-church/)
- The Iffley Road labels follow the school’s site map. MCS identifies Milham Ford and Christ Church Ground on its sports map. The highlighted sports ground follows its OpenStreetMap boundary. [School site map](https://www.mcsoxford.org/wp-content/uploads/2019/07/3D-School-Site-Map-April-2019.pdf) · [MCS sports map](https://www.mcssport.org/Map.asp) · [Christ Church Sports Ground boundary](https://www.openstreetmap.org/relation/12604939)
- Big School’s forecourt follows the existing topographical survey. The Science passage rises 0.86 m and the Cowley-side steps rise 0.89 m beside a concrete ramp. The council photographs supply the flagstone, handrail and yellow nosing details. The model fits the surveyed levels to the simulation terrain. Slab joints, planting and the height of the small courtyard steps are approximate. [Existing topographical survey PD-0020](https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/mqkmpgfufp7td765.pdf) · [Council photographs, pages 6–7](https://mycouncil.oxford.gov.uk/mgConvert2PDF.aspx?ID=87926#page=6)
- The school’s history describes the foundation and the construction of School House. Historic England records the coursed stone, mullioned windows, gables and clock cupola. [School history](https://www.mcsoxford.org/about-us/our-history/mcs-history/) · [Historic England listing](https://historicengland.org.uk/listing/the-list/list-entry/1369343)
- The school documents its White Bridges and the cricket square on School Field. Oxford City Council describes the six-sided form of Big School. [School newsletter](https://www.mcsoxford.org/wp-content/uploads/2019/08/MCS-News-WEB.pdf#page=6) · [Cricket at MCS](https://www.mcsoxford.org/mcs-recognised-as-top-100-cricketing-school/) · [Oxford City Council report](https://mycouncil.oxford.gov.uk/documents/s87805/Magdalen%20College%20School%2025.02092.FUL%20-%20Committee%20Report.pdf)
- Three.js is distributed under the [MIT licence](web/vendor/THREE-LICENSE.txt). DM Sans uses the SIL Open Font License. [DM Sans licence](web/assets/dm-sans-license.txt)

An independent campus simulation.
