# Oxford streetscape plan

The school walk links the pavilion and White Bridges with the main quad, the Michael Peagram Building and the courtside Studio and Sports Hall. Across Milham Ford, players can visit the separate Christ Church Sports Pavilion. [School Field Pavilion](https://mcs-simulator.pages.dev/#pavilion) · [Main School Quad](https://mcs-simulator.pages.dev/#school-quad) · [Peagram](https://mcs-simulator.pages.dev/#michael-peagram) · [Christ Church Sports Pavilion](https://mcs-simulator.pages.dev/#christ-church-pavilion)

![The same view along Cowley Road before and after fitting the roofs and rebuilding the house fronts](docs/cowley-road-before-after.jpg)

The first pass adds roughly 40 kB to the map and JavaScript when each file is gzip-compressed. The new exteriors, windows and ironwork use geometry and procedural materials. [Walk along Cowley Road](https://mcs-simulator.pages.dev/#cowley-road) · [Visit the Botanic Garden railings](https://mcs-simulator.pages.dev/#danby-gate)

| Pass | What you will see | How to check it |
| --- | --- | --- |
| 1 · Houses and boundaries | The corner pub at The Plain, the stepped terraces on Cowley and Iffley Roads, cottage garden railings and the High Street railings and the Danby Gateway beyond them. | Walk along the opposite pavement, look up at the roofline, and continue through the public garden approach. Repeat on a phone-sized screen. |
| 2 · Trees and ground | The school landscape now has 86 fitted crowns and a rebuilt School House. Gravel at the White Bridges fades into worn turf on the island, and the quad has flagged margins, concrete and Kingball tarmac. The next comparison follows the same surfaces through wet weather and low winter light. | Register the 2023 vegetation-height cells against the terrain, retain mapped trunks where available, and compare leaf-on and winter views. Check recent redevelopment against the older photograph. |
| 3 · Light and materials | Weathered Oxford stone and lime mortar, less uniform slate, and ironwork that reads in silhouette at dusk. The bridge now has stone arches and balustrades. The next material pass centres on the school’s own slate roofs, brickwork and court-side paving. | Compare the same daylight, overcast and evening views at walking height. Measure render cost on the phone setting with river reflections active on desktop. |
| 4 · Street life | A small number of walkers and cyclists along the public streets around The Plain. | Check their paths at crossings and around player bicycles. Test solo and shared play, and measure frame times on an actual phone before increasing numbers. |

## What is already in the world

The ground grid is sampled at 2 m from a 1 m Environment Agency survey flown in March 2020. The atlas has a separate, 20 cm aerial survey from January 2014. A compact masked version supplies distant ground detail in 3D. The simulator also has seasonal tree crowns, terrain-following roads, zebra crossings, daylight and night lighting, and river reflections. [Terrain metadata](https://mcs-simulator.pages.dev/data/oxford-terrain.json) · [Aerial metadata](https://mcs-simulator.pages.dev/data/oxford-aerial.json)

Oxford has coverage in the Environment Agency’s 2023 1 m Vegetation Object Model. The raster measures the height and extent of classified vegetation. The School Field pass uses these measurements for crown height, two horizontal radii, orientation and the offset between crown and trunk. Individual trunks and species need separate evidence. [EA dataset description](https://www.data.gov.uk/dataset/227ab487-e8f2-4cbb-b26a-9e6d3b662265/lidar-vegetation-object-model-vom) · [Oxford tile](https://environment.data.gov.uk/tiles/collections/survey/national_lidar_programme_vom/2023/1/SP5005)

The buildings pass uses references specific to East Oxford. The council records the height break along Cowley Road, the brick colours of its cottages, and the varied façades opposite the school. The bridge’s six river arches and five smaller openings follow the historic listing. Download sizes and frame costs will be measured on each release. [Conservation area appraisal](https://www.oxford.gov.uk/downloads/file/114/st-clements-and-iffley-road-conservation-area-appraisal#page=17) · [Magdalen Bridge listing](https://historicengland.org.uk/listing/the-list/list-entry/1369360)
