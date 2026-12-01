# Junior School garden on The Plain

The supplied April 2026 A420 street view shows a dark sign with gold lettering on the School House side, mature deciduous trees across the garden and a low iron foreground. The game's three-line serif lettering, lily device, tree forms and short run of ornamental ironwork are original drawings. Their dimensions and placement are estimates for the street view.

The 1.48 m-wide nameboard stands at game X/Z (7.3, −26.9). Two foreground trees at (3.7, −30.5) and (0.3, −33.9) frame the view. The spreading tree at (−25.4, −29.4) stands on the street-side lawn, OSM way `w904311977`. The bundled School House footprint and The Plain footway establish the orientation. The separate planting module follows this lawn, the bankside lawn and their mapped beds.

Call `drawJuniorGardenFrontage(scene,data,terrain,{quality,season})` after creating the city. It returns `{group,setSeason}` when School House and the street-side lawn are present. Forward season changes to `frontage?.setSeason(name)`. The group is named `Junior School garden frontage`. Its four meshes provide scenery only. Winter exposes the branching structure and spring adds small leaf clusters at the bough tips.
