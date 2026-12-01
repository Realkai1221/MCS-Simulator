# East Oxford street elevations

The map compiler selects street-facing edges of mapped house and terrace footprints along Cowley Road, St Clement’s Street and Iffley Road. It checks distance, direction and a clear line from the wall to the street. Recessed windows, doors, projecting sills, lintels and courses are built into the existing city mesh. Dimensions, individual sash divisions, finishes and unrecorded unit divisions are illustrative. The bespoke Iffley terrace and listed cottages have their own exterior models.

## Cowley Road

The council describes the red-brick two-storey cottages at 2–6, the adjoining three-storey 8–14 group and the yellow-brick cottages with red details farther east. The mapped footprint for 16–26 includes the double-fronted western house. The two stack locations on its ridge are supported by the surface survey, aerial image and the council’s exterior photograph. The pots are an interpretation at game scale. [Oxford conservation area appraisal, figures 49–54](https://www.oxford.gov.uk/downloads/file/114/st-clements-and-iffley-road-conservation-area-appraisal#page=17)

The 1 m Environment Agency return and terrain grids are registered to the same projected footprints as the streets. The offline tool fits two pitches and a ridge, rejecting buildings with insufficient coverage or too much disagreement. For two cottages the front pitch is measured and the lower rear is estimated from a sampled height band. Their rear roof junctions are approximate. Source links, cell counts and fit residuals are stored with the measurements. [Roof survey](oxford-street-roofs.json) · [EA surface survey](https://environment.data.gov.uk/tiles/collections/survey/lidar_composite_last_return_dsm/2022/1/SP5005)

To refit the roofs, use the GIS environment for `tools/build_heights.py` and the local directory containing its verified terrain, surface and OSTN15 files.

```sh
python tools/build_street_roofs.py --cache /tmp/oxford-ea-sp50nw
python3 tools/build_world.py
```

An ordinary map rebuild reads the checked-in fits without downloading survey tiles. Fits are keyed by OSM object and footprint checksum. The renderer clips the roof to the original outline and splits its triangles at each change of pitch.

## St Clement’s Street

The rendered house fronts at 46 and 47 follow the council’s account of their residential entrances. Three neighbouring commercial ground floors have broad display windows, fascias and recessed doors beneath the upper floors. Shopfront colours are illustrative. [Oxford planning committee](https://mycouncil.oxford.gov.uk/ieIssueDetails.aspx?IId=23425&Opt=3) · [Oxford retail survey](https://www.oxford.gov.uk/downloads/file/4046/oxford-retail-leisure-and-town-centre-needs-study-2023#page=76)
