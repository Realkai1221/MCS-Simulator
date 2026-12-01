// World metres, east on +x and south on +z. Keep the map label at the centre
// of each footprint and place visitors at a walkable point along its edge.
const arrivals = {
  'school-car-park': {
    x:-12, z:150, yaw:-2.02, arrival:'You arrive in the entrance aisle facing the Richard Record Building and the parking rows.',
  },
  'milham-ford': {
    x:12, z:183, yaw:-1.445, arrival:'You arrive at the west end of the six courts.',
  },
  'christ-church-sports-ground': {
    x:68, z:202.5, yaw:2.719,
    arrival:'You arrive at the north-east edge. Choose Summer for grass tennis or Winter for football in the Season setting. The four cricket-net lanes are visible year-round.',
  },
};

export function campusDestinations(data) {
  const landmarks = [...data.landmarks];
  const [west,north,east,south] = data.bounds;
  for (const feature of data.mapFeatures || []) {
    const arrival = arrivals[feature.id];
    if (!arrival || landmarks.some(p => p.id === feature.id)) continue;
    if (arrival.x < west || arrival.z < north || arrival.x > east || arrival.z > south) continue;
    landmarks.push({id:feature.id, name:feature.name, description:feature.description, ...arrival});
  }
  return landmarks;
}
