# St Hilda’s Anniversary Building, Cowley Place

The building turns from Cowley Place towards the Cherwell. Its Porters’ Lodge and tower occupy the north-east corner. The college’s completed site plan and Gort Scott’s drawings identify a single Anniversary Building, a separate historic Hall and a separate five-sided Riverside Pavilion. The two modern buildings opened as part of the college’s 2020–21 redevelopment. [College site plan](https://www.st-hildas.ox.ac.uk/find-us) · [College history](https://www.st-hildas.ox.ac.uk/asset/st-hildas-college-university-of-oxford-a-concise-history.pdf#page=2) · [Architect’s project](https://gortscott.com/projects/st-hildas-college)

## Footprint and levels

| Item | Source measurement or registration |
| --- | --- |
| Modern plan | OSM relation `r12605131`, about 941 m². In game metres its bounds are x −66.2 to −17.6, z 104.3 to 153.7. |
| Tower | The footprint at the north-east turn is about 8.5 × 5.6 m. Three corners lie on the mapped outline. The fourth follows the street and return walls. |
| Main roof terrace | About 70.0–70.1 m ODN. The simulator’s median foundation for this record is 58.86 m ODN. |
| Raised rooftop rooms | About 73.5–73.6 m ODN at both the garden suite and the smaller block adjoining the tower. The projecting south end is lower. |
| Tower silhouette | The planning report gives 19.3 m to the fins and a further 1.5 m of metalwork above Cowley Place. The game model reaches 20.75 m above its foundation. |

The 11 January 2014 aerial photograph predates redevelopment. The Environment Agency’s 1 m last-return surface for tile SP50nw was surveyed on 15 March 2020, when construction was underway. It distinguishes the flat terraces, raised suite and tower structure, but its single 15.7 m building-height statistic merges these levels. Roof outlines were registered against the published plans. The glazing, cladding and open crown follow the finished photographs. [OpenStreetMap footprint](https://www.openstreetmap.org/relation/12605131) · [Environment Agency LiDAR tile](https://environment.data.gov.uk/tiles/collections/survey/lidar_composite_last_return_dsm/2022/1/SP5005) · [Oxford City Council planning report, §5.4 and §9.36](https://mycouncil.oxford.gov.uk/documents/s41071/17%2002537%20FUL%20-%20St%20Hildas%20College.pdf) · [Architect’s published plans and section, sheets 38–39 and 42](https://gortscott.com/uploads/files/StHildasBS1_AJ_211118.pdf#page=6)

## Exterior reconstruction

The three-storey Lodge and teaching wing oversails a pedestrian arcade. Alongside it, four shallower residential floors follow the bend in Cowley Place. The garden end has a shallow arched soffit, a paired upper window above the arcade, fluted brick heads, bronze guards and a scalloped upper storey. The Pisa Suite sits back behind the terrace. The tower has folded brick panels, a two-tier glazed lantern, pale fins and an open oak-leaf crown. The small nameplate faces approaching pedestrians on the north side. [College photograph of the garden elevation](https://www.st-hildas.ox.ac.uk/asset/anniversary-building.jpg) · [Architect’s completed street, river and detail photographs](https://gortscott.com/uploads/files/StHildasBS1_AJ_211118.pdf#page=2)

Window spacing on the less photographed street bays, sash angles, finishes, individual crown leaves, the simplified shield, roof planting and stair details are interpretations. Room layouts and interiors are outside the exterior model. The narrow northern spur in the OSM outline runs into the entrance boundary and the low link beside Hall. The model’s visible extent is x −66.23 to −17.56, z 106.88 to 153.72.

## Integration

`web/src/st-hildas-anniversary.js` exports `ANNIVERSARY_ID`, `drawAnniversaryBuilding(art, record)` and `anniversaryGroundPolygons(record)`.

- Match only `record.id === ANNIVERSARY_ID` (`r12605131`) when replacing generic geometry. Use the existing `makeArt(group)` pipeline, call `drawAnniversaryBuilding(art, record)`, then `art.finish()`. Coordinates are already in world x/z. Set `group.position.y = foundation(terrain, ringOf(record.r[0]))`.
- When constructing building collision for this record, spread `anniversaryGroundPolygons(record)` into the polygon list passed to `Footprints`. The function returns one occupied ground outline and seven individual pier or arch-jamb polygons, each shaped as `[outerRing]`. The 3.24 m soffit spans the recessed glazed Lodge. A route from (−21, 112.6) through (−31, 111.2) to (−44, 108) passes below it.
- Keep the adjacent open link `r12605132`, Hall `r12605133`, South Building `r12604937` and Riverside Pavilion `w932829500` under their own IDs.
- Run `node --test tests/st-hildas-anniversary.test.mjs` to check the roof profile, crown, street glazing, ring ordering, arcade collision and draw cost.
