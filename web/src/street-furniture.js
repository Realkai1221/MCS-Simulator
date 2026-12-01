import * as THREE from 'three';
import {mergeParts} from './geom.js';
import {streetFurnitureModel} from './street-furniture-models.js';

// Council asset positions in the same local metre grid as world.json.
// Pair these with the matching mapped crossing. A way can end at that node.
// Sources, small render offsets and inferred orientations are in data/street-furniture.md.
const crossings = new Map([
  ['14.9,23.8', {kind:'zebra', poles:[[12.7,18.3,'OCC 15779'],[17.1,30,'OCC 4868']]}],
  // Here the separate sidewalk lines run directly behind the kerb. Use the
  // back edge of those walking lines, leaving space before the shop fronts.
  ['103.8,-24.4', {kind:'zebra', poles:[[101.4,-28.1,'OCC 54678',1.84],[103.6,-20,'OCC 65094',1.30]]}],
  ['108.1,44.2', {kind:'zebra', poles:[[112.2,40.7,'OCC 54679',1.19],[105.1,47.3,'OCC 54680',1.36]]}],
  // The register co-locates the signal heads. Reflect its point about the
  // crossing for the opposing approach, whose post is visible in the street view.
  ['84.1,82.9', {kind:'signal', poles:[[89.2,82.6,'OCC 1998'],[79,83.2,'OSM 1024158329 (opposite approach)']]}],
]);

const stops = new Map([
  ['107.7,113.7', {source:'340001126OPC', sheltered:false}],
  ['109.5,134.8', {source:'340001126STH', sheltered:true}],
]);

// Centre each unit on its refuge nose, facing the traffic approaching it.
const refuges = [
  {road:'w89477757', units:[[33.1,7.9,2.06,'OCC 69026'],[31,9.5,-.74,'OCC 69025']]},
  {road:'w8125169', units:[[51,14,-3.07,'OCC 67120'],[51,22,.45,'OCC 68095']]},
];

function nearestSection(p,x,z) {
  let best = Infinity, point;
  for (let i=2; i<p.length; i+=2) {
    const ax=p[i-2], az=p[i-1], dx=p[i]-ax, dz=p[i+1]-az, length=Math.hypot(dx,dz);
    if (!length) continue;
    const ux=dx/length, uz=dz/length;
    const s=Math.max(0,Math.min(length,(x-ax)*ux+(z-az)*uz));
    const cx=ax+s*ux, cz=az+s*uz, distance=Math.hypot(x-cx,z-cz);
    if (distance < best) {
      best=distance;
      point={cx,cz,ux,uz,side:Math.sign((x-cx)*uz-(z-cz)*ux)};
    }
  }
  return point;
}

export function streetFurnitureLayout(data) {
  const fixtures=[], replaced=new Set(), done=new Set();
  const roads=data.roads || [];
  for (const road of roads) {
    for (const crossing of road.street?.crossings || []) {
      const i=crossing.i*2, x=road.p[i], z=road.p[i+1], key=x+','+z;
      const site=crossings.get(key);
      if (!site || crossing.kind!==site.kind || done.has(key)) continue;
      const lo=Math.max(0,i-2), hi=Math.min(road.p.length-2,i+2);
      const dx=road.p[hi]-road.p[lo], dz=road.p[hi+1]-road.p[lo+1], len=Math.hypot(dx,dz);
      if (!len) continue;
      done.add(key);
      const ux=dx/len, uz=dz/len;
      for (const [px,pz,source,setback=.46] of site.poles) {
        const side=Math.sign((px-x)*uz-(pz-z)*ux);
        const s=(px-x)*ux+(pz-z)*uz;
        // Keep high furniture out of the crossing mouth and its tactile pad.
        const along=Math.abs(s)>=1.95 ? s : (Math.sign(s) || -side)*1.95;
        const across=side*(road.w/2+setback);
        fixtures.push({kind:site.kind, source, x:x+ux*along+uz*across, z:z+uz*along-ux*across,
          angle:Math.atan2(-side*ux,-side*uz)});
      }
    }
  }
  for (const refuge of refuges) {
    if (!roads.some(r=>r.id===refuge.road && r.street)) continue;
    for (const [x,z,angle,source] of refuge.units) fixtures.push({kind:'bollard',x,z,angle,source});
  }

  const iffley=roads.find(r=>r.id==='w30450344');
  for (let i=0; iffley && i<data.furniture.length; i+=4) {
    const [kind,x,z]=data.furniture.slice(i,i+3);
    if (data.furnitureKinds[kind]!=='busstop') continue;
    const stop=stops.get(x+','+z);
    if (!stop) continue;
    const section=nearestSection(iffley.p,x,z);
    if (!section || !section.side) continue;
    replaced.add(i);
    if (done.has(stop.source)) continue;
    done.add(stop.source);
    const {cx,cz,ux,uz,side}=section;
    const offset=side*(iffley.w/2+.42), angle=Math.atan2(-side*ux,-side*uz);
    fixtures.push({kind:'stop', source:stop.source, x:cx+uz*offset, z:cz-ux*offset, angle});
    if (stop.sheltered) {
      // Back of the surveyed public footway. The player can pass the open front
      // and walk beneath the canopy. Its separate stop flag stands at the kerb.
      const rear=side*6.62;
      fixtures.push({kind:'shelter', source:stop.source, x:cx+uz*rear-2.4*ux, z:cz-ux*rear-2.4*uz,
        angle:Math.atan2(-side*uz,side*ux)});
    }
  }
  return {fixtures,replaced};
}

export function streetFurnitureObstacles({fixtures}) {
  return fixtures.map(({kind,x,z,angle})=>{
    // Only the back, supports and seat of the shelter occupy walking height.
    // The remaining rectangle extents cover the pole, case or bollard body.
    const [width,back,front]={
      shelter:[3.05,-.05,.29], stop:[.42,-.12,.12], signal:[.38,-.15,.15],
      zebra:[.15,-.075,.075], bollard:[.39,-.10,.10],
    }[kind];
    const co=Math.cos(angle), si=Math.sin(angle);
    return [[[-width/2,back],[width/2,back],[width/2,front],[-width/2,front]]
      .map(([u,v])=>[x+u*co+v*si,z-u*si+v*co])];
  });
}

export function buildStreetFurniture({fixtures},terrain,material) {
  if (!fixtures.length) return null;
  const models=new Map(), parts=[];
  for (const {kind,x,z,angle} of fixtures) {
    if (!models.has(kind)) models.set(kind,streetFurnitureModel(kind));
    parts.push(models.get(kind).clone().rotateY(angle).translate(x,terrain.height(x,z)+.076,z));
  }
  for (const g of models.values()) g.dispose();
  const mesh=new THREE.Mesh(mergeParts(parts),material);
  mesh.name='The Plain and Iffley Road street furniture';
  mesh.receiveShadow=true;
  return mesh;
}
