# Cherwell tree crowns

The Environment Agency surveyed this tile from 2 to 4 April 2023, flight group `P_12740`. Its 1 m Vegetation Object Model reports canopy height above local ground. The Agency classifies vegetation above 2.5 m using LiDAR, Ordnance Survey mapping and satellite imagery. The simulator uses the original height units and places each trunk on the same bare-earth terrain as the rest of the scene. [EA tile SP5005 / SP50nw](https://environment.data.gov.uk/tiles/collections/survey/national_lidar_programme_vom/2023/1/SP5005) · [Dataset and terms](https://www.data.gov.uk/dataset/227ab487-e8f2-4cbb-b26a-9e6d3b662265/lidar-vegetation-object-model-vom) · [EA terrain tile](https://environment.data.gov.uk/tiles/collections/survey/lidar_composite_dtm/2022/1/SP5005)

The build transforms the game’s east/south metre coordinates through ETRS89 and OSTN15 to the British National Grid. It samples the source raster at the nearest 1 m cell and keeps a 19 m margin around the study area so canopy pixels can extend over the river. The source GeoTIFF is `VOM_SP5005_P_12740_20230402_20230404.tif`, SHA-256 `180ebd0fb68c6b4421e3d6b15e76b0c3e2ed56d9a07b1456b2dc99f979de43b9`.

The 86 fitted crowns have 61 roots on School Field and 25 on the school-side banks. Three keep the original mapped tree locations. The eligible strip extends 18 m inland from the mapped water edge on the school island and school parcels. Roots clear buildings by 1 m, mapped paths by their half-width plus 0.65 m, bridge decks by 1.4 m and sports pitches by 0.65 m. The open cricket oval stays clear. Adjoining foliage is divided at height saddles between distinct peaks and supported mapped trunks. Individual stems in dense cover are estimates. [School Field](https://www.openstreetmap.org/way/3662793) · [Cherwell](https://www.openstreetmap.org/relation/1046961)

The fit takes each crown’s 97.5th-percentile height and estimates a horizontal ellipse from its classified pixels. The covariance axes give orientation and the 2nd and 98th percentile extents give the radii, with a half-cell allowance. Crowns can lean independently of their dry roots. Heights range from 5.8 to 29.2 m. At 1 m resolution, 89.8% of the eligible strip’s survey cells at least 4 m high lie inside the fitted ellipses. Across the full ellipses, 89.5% of their area has classified vegetation at least 2.5 m high. The comparison measures agreement with the source raster. Individual species, trunk positions and pruning since the flight remain uncertain.

`cherwell-tree-survey.json` stores each crown as `[rootX, rootZ, height, majorRadius, minorRadius, angle, crownDX, crownDZ]`. Distances are metres. The angle is in radians from +x towards +z. The offsets move the crown centre away from the trunk. `replaces` holds the exact baseline root coordinates to supersede. The regular world build consumes this small file without GIS packages or network access.

The world builder keeps the trunk position, height and major radius in the existing packed `trees` array used by movement and maps. It emits `treeCrowns` rows of `[treeIndex, minorRadius, angle, crownDX, crownDZ]` for the fitted trees. The city renderer reads both arrays from the existing world load. A world file without crown fits uses the original procedural shapes.

## Rebuild

Run these commands from the repository root with Python 3.11 or newer.

```sh
python -m pip install numpy rasterio pyproj 'shapely>=2'
python tools/build_cherwell_trees.py --cache /tmp/oxford-ea-sp50nw
python tools/build_world.py
```

The first build downloads the VOM tile and OSTN15 grid and verifies both checksums. An existing EA zip may be supplied with `--archive PATH`. The script asks the world builder for an unmodified tree baseline in a temporary directory each time.

Survey data © Environment Agency copyright and/or database right 2022, under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Map geometry © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
