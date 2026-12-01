# Cowley Place public paving

The Oxfordshire Blue Plaques Board's photograph looks across Cowley Place towards the Junior School. Its foreground shows broad rectangular grey and buff flags laid in staggered courses, with occasional cooler stones. The transport statement’s photographs 6 and 7 show the segmented pale kerb, the fork at The Plain and the zebra. The statement gives an approximate carriageway width of 6.5 m. [Blue Plaques Board street photograph](https://www.oxonblueplaques.org.uk/plaques/chavasse.html) · [Transport Statement, August 2025, §§3.9–3.11](https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/n371q34a42u6wi84.pdf#page=11)

The flags follow the existing simulator footways on both sides of OSM way `w89477744`. On the Junior School side the cut courses reach the mapped three-gable elevation. Across the zebra the strip meets the existing Big School forecourt. The road junction, crossing paint and tactile pads on the separate fork arms keep their original geometry. [OpenStreetMap centreline](https://www.openstreetmap.org/way/89477744) · [Junior School street elevation, 2014](https://commons.wikimedia.org/wiki/File:Magdalen_College_School_-_geograph.org.uk_-_3967243.jpg)

The nominal 0.90 m flags, joint widths, individual stone colours and kerb bevel are illustrative. The usual public strip keeps the game's 2.25 m width and samples the bundled Oxford terrain. The broader Junior School pavement fits the space between the modelled kerb and the registered building face.

## Big School to the Peagram approach

The straight section changes to darker, fine-grained asphalt. Photographs 4 and 5 of the 2025 transport statement look both ways along Cowley Place. Photograph 5 shows the dark footway beside St Hilda’s tower, the contrasting kerb and the short white dashes that mark roadside parking. Section 3.9 confirms the bays on both sides. The simulation carries the asphalt around the bend and lowers the walk beside the existing school car-park apron. The asphalt shade, transition at Big School, two small resurfaced patches, and individual bay dimensions and endpoints are visual estimates. [Transport statement, photographs 4 and 5](https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/n371q34a42u6wi84.pdf#page=11)

## Renderer handoff

`buildRoadscape` attaches `Cowley Place frontage flags` and `Cowley Place asphalt footways` to `Oxford street kerbs`. Both meshes use vertex positions in world metres. The kerb occupies the first 0.17 m outside the carriageway. At the zebra its top is 0.073 m above terrain, compared with 0.060 m for the road. Elsewhere the kerb rises to 0.176 m. The outer edge of the flags is 0.052 m above terrain. The Big School forecourt overlaps the back of the public strip by about 0.10 m.

| Walking view | Camera XYZ (m) | Look direction XYZ |
| --- | --- | --- |
| Junior School towards the zebra | 5.50, 5.78, 29.24 | 0.574, −0.194, −0.795 |
| Across the zebra | 22.56, 6.03, 21.68 | −0.967, −0.208, 0.148 |
| Big School towards Junior School | 0.76, 5.97, 67.45 | 0.160, −0.204, −0.966 |
