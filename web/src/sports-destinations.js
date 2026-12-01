import {streetPlaces} from './street-places.js';

// World metres, east on +x and south on +z. Keep the map label at the centre
// of each footprint and place visitors at a walkable point along its edge.
const arrivals = {
  'junior-school-garden': {
    x:8.8,z:-32.5,yaw:2.54,pitch:.025,
    arrival:'From The Plain, look past the school sign towards the stone bay, garden paths and trees.',
  },
  'the-spit': {
    x:-90.45,z:-86.5,yaw:.395,pitch:.055,
    arrival:'The riverside playground has a timber climbing fort and a hanging bridge.',
  },
  'junior-school': {
    x:29,z:16.7,yaw:1.468,pitch:-.16,
    arrival:'From Cowley Place, look up at the windows and roofline of the Junior School.',
  },
  'michael-peagram': {
    x:-21.73,z:136.06,yaw:2.800320,pitch:-.19,
    arrival:'From Cowley Place, look towards the pale stone dining bays and green eaves of the Michael Peagram Building.',
  },
  'quincentenary': {
    x:78.8,z:116.5,yaw:-2.665,pitch:-.165,
    arrival:'From the school forecourt, look for the two brick gables of the Quinn Building beside Colin Sanders.',
  },
  'hildas-hall': {
    x:-61, z:69, yaw:-1.222, pitch:.05, arrival:'From the garden path, look across the lawn to the Hall and its bay windows.',
  },
  'st-hildas': {
    x:0, z:96, yaw:2.337, pitch:-.10, arrival:'You arrive on the pavement on Cowley Place, looking towards the lodge and the tower.',
  },
  'hildas-pavilion': {
    x:-47.4, z:103, yaw:1.997, pitch:.10, arrival:'You arrive beside the planted border, looking towards the pavilion and its roof lantern.',
  },
  'hildas-south': {
    x:-78, z:231, yaw:.137, pitch:.06, arrival:'You arrive on the college lawn facing the South Building’s bays and veranda.',
  },
  'school-car-park': {
    x:-12, z:150, yaw:-2.02, arrival:'You arrive in the entrance aisle facing the Richard Record Building and the parking rows.',
  },
  'sports-hall': {
    x:34,z:224,yaw:1.222858,pitch:-.16,
    arrival:'From the playing ground, look across to the Sports Hall and its curved roof.',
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
  for(const {footprint,eye,target,arc,...p} of streetPlaces) {
    if(!data.buildings?.some(b=>b.id===footprint) || landmarks.some(stop=>stop.id===p.id)) continue;
    if(p.x>=west && p.z>=north && p.x<=east && p.z<=south) landmarks.push(p);
  }
  return landmarks;
}
