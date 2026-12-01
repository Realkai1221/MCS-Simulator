// This is an illustrated outdoor landscape. Coordinates are in game metres.
export const bounds = { minX: -112, maxX: 112, minZ: -90, maxZ: 95 };
export const spawn = { x: 8, z: 28, yaw: 0 };
export const landmarks = [
  { id: 'school-house', name: 'School House', x: -11, z: -28, description: 'Look up for the clock cupola above the slate gables. Sir Arthur Blomfield designed School House, which was completed in 1894.' },
  { id: 'white-bridges', name: 'The White Bridges', x: 8, z: -6.2, description: 'The school’s white footbridges connect its playing field with the opposite bank. Pause at the crest for a view along the water.' },
  { id: 'school-field', name: 'School Field', x: -36, z: 48, description: 'The cricket square is the heart of School Field. Look for the cream crease markings and three wooden stumps at each end.' },
  { id: 'pavilion', name: 'School Field Pavilion', x: 59, z: 37, description: 'A sheltered spot beside School Field. From the veranda, look back across the pitch towards the skyline.' },
  { id: 'cherwell', name: 'River Cherwell', x: -59, z: 2.5, description: 'Willows shade this stretch of the Cherwell. Follow the bank to the second white bridge.' },
  { id: 'big-school', name: 'Big School', x: 49, z: -33, description: 'The six-sided assembly hall opened in 1966. Its brick walls and concrete frame give it a different silhouette from School House.' },
  { id: 'tower-view', name: 'Magdalen Tower View', x: -83, z: -22, description: 'Beyond the trees stands the Great Tower of Magdalen College. On May Morning the choir sings from its top.' },
];

export const riverCenter = x => -7 + 3.1 * Math.sin(x / 31) + 1.9 * (1 - Math.cos(x / 17));
export const riverHalfWidth = x => 6.4 + .65 * Math.sin(x / 25);
export const bridges = [{ x: 8, width: 4.4, length: 23 }, { x: -80, width: 3.7, length: 23.5 }];
export const buildings = [
  { id: 'school-house', x: -10, z: -47, w: 54, d: 15 },
  { id: 'big-school', x: 51, z: -49, radius: 13.2 },
  { id: 'pavilion', x: 60, z: 49, w: 24, d: 11 },
  { id: 'range', x: -11, z: -76, w: 48, d: 10 },
  { id: 'courtside', x: 84, z: -59, w: 12, d: 33 },
];
export const paths = [
  { width: 4.7, points: [[8,94],[8,22],[8,-21],[8,-28],[-10,-32],[-11,-36]] },
  { width: 3.5, points: [[-108,19],[-79,15],[-46,15],[-18,19],[8,22],[35,25],[59,37],[72,40],[99,43],[110,48]] },
  { width: 3.1, points: [[-80,15],[-80,-21],[-79,-29],[-50,-29],[-33,-27],[-10,-32],[15,-29],[36,-30],[49,-33],[67,-32],[94,-34],[110,-32]] },
  { width: 3.5, points: [[-49,-29],[-45,-41],[-45,-62],[-32,-65],[18,-64],[31,-59],[36,-45],[36,-30]] },
  { width: 2.8, points: [[60,37],[73,36],[80,45],[83,73],[80,94]] },
];
export const pitch = { x: -36, z: 48, rx: 32, rz: 28 };
