# Junior School Garden at The Plain

The street view faces the Junior School in Blomfield's former School House. The stone elevation stands to the left of the garden. The model follows the street-side lawn `w904311977` and river-side lawn `w904311964` between the building and the Cherwell. The long border `w904311976` and the three shorter beds `w904311973–975` flank the walk between them. Local ground heights come from the game's Environment Agency terrain. [School history](https://www.mcsoxford.org/about-us/our-history/mcs-history/) · [School House](https://www.openstreetmap.org/way/130878031) · [Street-side lawn](https://www.openstreetmap.org/way/904311977) · [River-side lawn](https://www.openstreetmap.org/way/904311964) · [EA ground survey, SP5005](https://environment.data.gov.uk/tiles/collections/survey/lidar_composite_dtm/2022/1/SP5005)

The supplied April 2026 A420 view shows pale gravel curving in front of green turf, clumps of light spring flowers and open ground on the School House side. The bundled 2014 aerial helps place the paths farther into the garden. The school's photograph of the White Bridges gives a second view from the riverside. [EA vertical aerial, SP5005](https://environment.data.gov.uk/tiles/collections/survey/vertical_aerial_photography_tiles_irrgb/2014/0.2/SP5005) · [School photograph](https://www.mcsoxford.org/ows/ow-news/video-call-backgrounds/)

The **foreground lawn and gravel arc are visually estimated**. They fill the space between the mapped street lawn and the two foreground trees, inside the public pavement. The space below the sign stays open. Path widths, mower bands, flower species and planting intervals are artistic estimates. Original geometry gives the spring bulbs ivory and yellow heads, and the perennial border has folded green leaves year-round.

## Game integration

Import `drawJuniorGarden` from `./junior-garden.js` in `world.js`. After the terrain is available in `createWorld`, call

```js
const garden = drawJuniorGarden(scene, data, terrain, options.quality, options.season ?? 'summer');
```

Forward season changes with `garden?.userData.setSeason(key)`. The function adds and returns the group `Junior School Garden`, or returns `null` when either mapped lawn is absent. The existing movement and terrain systems handle walking. For the map highlight, `juniorGardenFrontOutline` exports the gravel sweep's outer edge as an open ring of `[x,z]` pairs in world metres.

| Spring view | Position in game metres (X, Z) | Aim |
| --- | --- | --- |
| A420 guide camera | (10.4, −36.2), 2.0 m above the surface | (−17.5, −12), 2.35 m above the surface |
| Playable pavement arrival | (−1.8, −39.2) | (−28.9, −15.44), first-person pitch +0.015 rad |
| Curved gravel and beds | (−4.7, −27.2) | (−21.6, −15.2), first-person pitch +0.08 rad |

The street capture includes the companion frontage's nameboard and trees. The second capture shows the garden in the base game. [Street and garden views](../docs/junior-garden.jpg)
