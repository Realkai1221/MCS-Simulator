# Oxford Botanic Garden on High Street

The public frontage runs about 131 game metres from the Rose Lane corner to Magdalen Bridge, including the opening at the visitor steps. Iron railings on a coped stone base separate the pavement from the lower garden. The retaining wall grows taller towards the bridge. The Danby Gateway stands about 23 m back from the street, beyond the six stone treads. [Oxford City Council character assessment, p. 2](https://www.oxford.gov.uk/downloads/file/934/huca-42--the-eastern-suburb--botanic-garden#page=2) · [University visitor guide](https://www.obga.ox.ac.uk/planning-your-visit-oxford-botanic-garden) · [Visitor survey, looking up the stair](https://cdn.seearoundbritain.com/images/28676/p1000824.jpg) · [Visitor survey, wall towards the bridge](https://cdn.seearoundbritain.com/images/28676/p1000825.jpg)

| Feature | Registration in game metres (x, z) |
| --- | --- |
| Iron screen | Follows OSM way `1155000143` from the Rose Lane corner (−211.1, −223.3), along the mapped Rose Garden and the public approach. |
| Street opening | Node `11225399022` (−158.6, −175.8) heads the 4.79 m stepped way `1155000144`. The surveyed game terrain drops 0.74 m along the centreline. The two open iron leaves and the central handrail follow the visitor photograph. |
| Join to Magdalen Bridge | The surveyed fence ends at (−112.9, −136.4). The game bridge has a wider deck. The final 10.6 m of modelled railing run from (−123.1, −144.0) to the existing stone pier at (−117.46, −135.04). Its last bay takes the deck height from the bridge renderer. |
| Danby Gateway | OSM building `w112185735`, centred near (−169.9, −154.3). Its freestone arch has about 3.07 m clear span and a 9.08 m ridge in the model. The existing historic buildings to either side anchor the short flanking walls. |
| East visitor doorway | The public path `w992042275` crosses the adjoining wall near (−163.25, −150.32). The open timber leaf rests against the jamb. |

The bundled garden outlines retain the surveyed fence bends even though the compact world data omits the iron fence record. The railing shaft spacing, finials, stone joints and wall finishes are estimates from the photographs. The hedge follows a short section inside the mapped Rose Garden. The evergreen beside the steps is a photographic approximation. Survey photographs serve as references for procedural geometry. [OpenStreetMap contributors, High Street fence](https://www.openstreetmap.org/way/1155000143) · [Rose Garden outline](https://www.openstreetmap.org/way/850057831) · [Environment Agency terrain](https://environment.data.gov.uk/tiles/collections/survey/lidar_composite_dtm/2022/1/SP5005)

Nicholas Stone’s north elevation has three pediments, banded pilasters, Charles I and Charles II in niches, and a bust of Danby above the arch. The larger features follow the measured north elevation and plan. The inscriptions, royal figures, individual carvings and door dimensions are interpreted at walking-view scale. The iron leaves occupy the north face as shown after their 2005 relocation. The ordinary visitor route uses the eastern doorway. [Struan Bates’s measured survey and photographs](https://adventuresinarchitecture.co.uk/recording-the-danby-gate/) · [Historic England listing](https://historicengland.org.uk/listing/the-list/list-entry/1320345) · [University conservation plan, p. 16](https://estates.web.ox.ac.uk/files/botanicgardenspdf#page=16)

## Integration

Import `BOTANIC_GATEWAY_ID` and `drawBotanicFrontage` from `web/src/botanic-frontage.js`. In `createWorld`, exclude only `BOTANIC_GATEWAY_ID` from the generic City building meshes and the generic building footprint list. Retain the original record in the map data. The package uses the same source records as the existing world.

After obtaining the existing bridge list, call `const botanic = drawBotanicFrontage(scene, data, terrain, bridges)`. The module builds the geometry in world coordinates and batches it into the scene. Spread `...botanic.obstacles` into the polygons passed to `new Footprints(...)`. In `heightAt(x,z)`, use the returned stair height when defined.

```js
const stairY = botanic.heightAt(x, z);
if (stairY !== undefined) return stairY;
```

For the street preview use eye (−155.8, −180.7), aimed towards (−165.2, −162.0). From the forecourt use eye (−163.9, −166.1), aimed towards (−170.3, −154.4). The pedestrian checks follow the public pavement, both lanes of the stair in both directions, and the east visitor doorway. Run `node --test tests/botanic-frontage.test.mjs` for the map registration, geometric grade, collision and rendering-budget checks.
