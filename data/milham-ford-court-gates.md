# Milham Ford tennis gates

Each of the simulator's two green sideline screens has one framed mesh gate. The court apron polygon in the bundled world data sets the screen axes. The positions, dimensions, paint and fittings are illustrative choices for tennis play.

The leaf stands open alongside the neighbouring panel on the side away from play, preserving the doubles run-off. A short panel fills the rest of the original bay, and a band of mesh continues above the opening. The 1.8 m spacing between post centres leaves 1.6 m clear between the post bases. Each leaf and its adjoining panels have collision along their visible footprints.

The gates use the existing courtside weldmesh and steel batches. The existing `drawCourtsideBench` call adds their geometry and returns their collision polygons.
