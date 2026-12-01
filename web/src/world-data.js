import {centroidOf, obb, pointInRing, ringOf} from './geom.js';
import {IFFLEY_MODELS} from './iffley-buildings.js';
import {MAGDALEN_BRIDGE_ID, magdalenBridgeCrossing} from './magdalen-bridge-plan.js';
import {magdalenBridgeFixture} from './magdalen-bridge-fixtures.js';
import {streetFurnitureLayout, streetFurnitureObstacles} from './street-furniture.js';

export const MODELS = new Map([
  ...IFFLEY_MODELS,
  ['w130878031', 'school-house'], ['w130878465', 'big-school'],
  ['w191317781', 'pavilion'], ['w77881357', 'tower-view'],
]);
export const WHITE_FOOTBRIDGES = new Set(['w46710104', 'w49588154']);

export function frameOf(ring) {
  const {L: length, W: width, ang: angle} = obb(ring);
  const c = Math.cos(angle), s = Math.sin(angle);
  const u = ring.map(([x,z]) => x*c + z*s), v = ring.map(([x,z]) => -x*s + z*c);
  const midU = (Math.min(...u) + Math.max(...u)) / 2, midV = (Math.min(...v) + Math.max(...v)) / 2;
  return {x: midU*c - midV*s, z: midU*s + midV*c, angle, length, width};
}

function extent(ring) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x,z] of ring) {
    x0 = Math.min(x0,x); x1 = Math.max(x1,x);
    z0 = Math.min(z0,z); z1 = Math.max(z1,z);
  }
  return {x0,x1,z0,z1};
}

// Each map polygon retains its interior rings, so islands and courtyards are walkable.
export class Footprints {
  constructor(polygons) {
    this.grid = new Map();
    for (const rings of polygons) {
      if (!rings[0] || rings[0].length < 3) continue;
      const shape = {...extent(rings[0]), rings};
      for (let x=Math.floor(shape.x0/24); x<=Math.floor(shape.x1/24); x++) {
        for (let z=Math.floor(shape.z0/24); z<=Math.floor(shape.z1/24); z++) {
          const key=(x+4096)*8192+z;
          if (!this.grid.has(key)) this.grid.set(key,[]);
          this.grid.get(key).push(shape);
        }
      }
    }
  }
  contains(x,z) {
    const cell = this.grid.get((Math.floor(x/24)+4096)*8192+Math.floor(z/24));
    if (!cell) return false;
    return cell.some(p => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 &&
      pointInRing(x,z,p.rings[0]) && !p.rings.some((hole,i) => i > 0 && pointInRing(x,z,hole)));
  }
}

export function getCrossings(data,terrain) {
  const deckPolys = data.bridges.map(row => ({id:row.id, rings:row.r.map(ringOf)}));
  const bridges = [];
  for (const road of data.roads.filter(r => r.bridge)) {
    const pts = ringOf(road.p);
    if (pts.length < 2) continue;
    const [x0,z0] = pts[0], [x1,z1] = pts.at(-1);
    const x=(x0+x1)/2, z=(z0+z1)/2, length=Math.hypot(x1-x0,z1-z0);
    if (length < 1) continue;
    const polygon = deckPolys.find(p => pointInRing(x,z,p.rings[0]));
    const width = polygon ? frameOf(polygon.rings[0]).width : road.w;
    const white=WHITE_FOOTBRIDGES.has(road.id);
    // Several pavement lines may share a single bridge deck.
    if (polygon && bridges.some(b => b.id === polygon.id)) continue;
    bridges.push({id:polygon?.id ?? road.id, roadId:road.id, x,z, width, length, c:(x1-x0)/length, s:(z1-z0)/length,
      rings:polygon?.rings, white, highway:road.k < 3, rise:white ? .95 : (road.k < 3 ? 1.7 : .42)});
  }
  for (const poly of deckPolys) {
    if (bridges.some(b => b.id === poly.id)) continue;
    const frame=frameOf(poly.rings[0]);
    bridges.push({...frame,id:poly.id,c:Math.cos(frame.angle),s:Math.sin(frame.angle),rings:poly.rings,white:false,highway:false,rise:.42});
  }
  if (terrain?.bounds) {
    for (const b of bridges) {
      // DTM bridge interiors record water. Anchor the rigid span to the land on
      // either side and extend a short approach above the sloping riverbank.
      b.approach=b.highway ? 10 : b.white ? 4.5 : 3;
      const distance=b.length/2+b.approach;
      b.startHeight=terrain.height(...bridgePoint(b,-distance,0))+.08;
      b.endHeight=terrain.height(...bridgePoint(b,distance,0))+.08;
    }
  }
  return bridges;
}

export function bridgePoint(b,u,v) {
  return [b.x+u*b.c-v*b.s, b.z+u*b.s+v*b.c];
}
export function bridgeHeight(b,u) {
  const t=Math.max(-1,Math.min(1,2*u/b.length));
  const start=b.startHeight ?? .12, end=b.endHeight ?? .12;
  return start+(end-start)*(t+1)/2+b.rise*(1-t*t);
}
export function crossingHeight(b,u,v,terrain) {
  const beyond=Math.abs(u)-b.length/2;
  if (beyond<=0 || !b.approach) return bridgeHeight(b,u);
  const t=Math.min(1,beyond/b.approach);
  const [x,z]=bridgePoint(b,Math.sign(u)*(b.length/2+b.approach),v);
  return bridgeHeight(b,u)*(1-t)+terrain.height(x,z)*t;
}

export function getCrossingAt(bridges,x,z) {
  for (const b of bridges) {
    const dx=x-b.x, dz=z-b.z, u=dx*b.c+dz*b.s, v=-dx*b.s+dz*b.c;
    if (Math.abs(u)>b.length/2+(b.approach || 1.2)) continue;
    if (b.id===MAGDALEN_BRIDGE_ID && Math.abs(u)<=b.length/2) {
      const crossing=magdalenBridgeCrossing(b,u,v);
      if (crossing) return crossing;
      continue;
    }
    if (Math.abs(v)>b.width/2+1) continue;
    if (Math.abs(v)<=b.width*(Math.abs(u)>b.length/2 ? .5 : .42) || b.rings && pointInRing(x,z,b.rings[0])) return {b,u,v};
  }
  return null;
}

export function centerOfRecord(record) {
  const [x,z]=centroidOf(ringOf(record.r[0]));
  return {x,z};
}

export function namedPlaces(data,landmarks) {
  const zones=data.zones.map(z=>({...z,ring:ringOf(z.r)}));
  const streets=data.roads.filter(r=>r.n!=null).map(r=>({name:data.names[r.n], width:r.w, points:ringOf(r.p)}));
  const field=data.areas.find(a=>a.id==='w3662793');
  const fieldRing=field && ringOf(field.r[0]);
  function zoneAt(x,z) {
    const match=zones.find(zone=>pointInRing(x,z,zone.ring));
    return match?.n || 'Oxford';
  }
  function placeAt(x,z) {
    let best=Infinity, name='';
    for (const p of landmarks) {
      const distance=Math.hypot(x-p.x,z-p.z);
      if(distance<14 && distance<best){best=distance;name=p.name;}
    }
    if(name) return name;
    best=Infinity;
    for(const road of streets) {
      const pts=road.points;
      for(let i=1;i<pts.length;i++){
        const [ax,az]=pts[i-1],[bx,bz]=pts[i], dx=bx-ax,dz=bz-az;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
        const d=Math.hypot(x-ax-t*dx,z-az-t*dz)-road.width/2;
        if(d<4 && d<best){best=d;name=road.name;}
      }
    }
    if(name) return name;
    if(fieldRing && pointInRing(x,z,fieldRing)) return 'School Field';
    for (const label of data.labels) {
      const d=Math.hypot(label.x-x,label.z-z)-Math.min(label.r,50)*.6;
      if(d<14 && d<best){best=d;name=label.n;}
    }
    return name || zoneAt(x,z);
  }
  return {placeAt,zoneAt};
}

export function propObstacles(data) {
  // Use a small trunk footprint, leaving the tree’s broad canopy passable.
  const street=streetFurnitureLayout(data);
  const shapes=streetFurnitureObstacles(street);
  const disc=(x,z,r)=>Array.from({length:8},(_,i)=>[x+r*Math.cos(i*Math.PI/4),z+r*Math.sin(i*Math.PI/4)]);
  for(let i=0;i<data.trees.length;i+=4) {
    const [x,z,,crown]=data.trees.slice(i,i+4);
    shapes.push([disc(x,z,.18*(1+crown*.05))]);
  }
  const sizes={bench:[1.7,.45],bin:[.49,.49],lamp:[.22,.22],phonebox:[.96,.96],
    postbox:[.56,.56],busstop:[3.5,1.15],bikedock:[5.9,1.05],bikerack:[.78,.12],
    statue:[1.3,1.3],picnic:[1.9,1.4],drinking:[.3,.3],fountain:[2.8,2.8]};
  for(let i=0;i<data.furniture.length;i+=4) {
    if(street.replaced.has(i)) continue;
    const [index,x,z,angle]=data.furniture.slice(i,i+4);
    const kind=data.furnitureKinds[index];
    // Bridge lanterns stand on the solid parapets. The six separate bench
    // footprints still match their slatted replacements on the pavement.
    if (kind==='lamp' && magdalenBridgeFixture(kind,x,z)) continue;
    const size=sizes[kind];
    if(!size) continue;
    const c=Math.cos(angle),s=Math.sin(angle);
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
      u*=size[0]/2;v*=size[1]/2;
      return [x+u*c+v*s,z-u*s+v*c];
    });
    shapes.push([corners]);
  }
  return shapes;
}
