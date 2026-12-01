import * as THREE from 'three';
import { rgb, ringOf } from './geom.js';
import { seededRandom } from './world-art.js';
import { Footprints, getCrossingAt } from './world-data.js';

const radius = 22;

function distanceToSegment(x,z,ax,az,bx,bz) {
  const dx=bx-ax, dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}

// The island has its own bank inside the Cherwell polygon. Sample both sides
// of each outline and keep only the dry side of an actual water/land boundary.
function selectClumps(data,bridges,water,river,terrain,walls,random) {
  const near = (ax,az,bx,bz,margin=0) => bridges.some(b=>
    distanceToSegment(b.x,b.z,ax,az,bx,bz)<=radius+margin);
  const paths=[];
  for (const road of data.roads) {
    const p=road.p, clearance=road.w/2+(road.s ? 3 : 0)+.9;
    for (let i=2;i<p.length;i+=2) {
      const segment=[p[i-2],p[i-1],p[i],p[i+1]];
      if (near(...segment,clearance)) paths.push({segment,clearance});
    }
  }
  const pitches=new Footprints(data.areas.filter(a=>a.k===3).map(a=>a.r.map(ringOf)));
  const candidates=[];
  for (const rings of water) for (const ring of rings) {
    for (let i=0;i<ring.length;i++) {
      const [ax,az]=ring[i], [bx,bz]=ring[(i+1)%ring.length];
      if (!near(ax,az,bx,bz)) continue;
      const dx=bx-ax, dz=bz-az, length=Math.hypot(dx,dz);
      const nx=-dz/length, nz=dx/length;
      for (let along=1+random()*1.5;along<length;along+=2.6) {
        const ex=ax+dx*along/length, ez=az+dz*along/length;
        const side=river.contains(ex+.7*nx,ez+.7*nz) ? -1 : 1;
        const offset=side*(.55+random()*.5), x=ex+nx*offset, z=ez+nz*offset;
        if (river.contains(x,z) || !river.contains(ex-side*.7*nx,ez-side*.7*nz)) continue;
        if (pitches.contains(x,z) || walls.contains(x,z) || getCrossingAt(bridges,x,z)) continue;
        if (terrain.height(x,z)<terrain.waterLevel-.12) continue;
        if (paths.some(p=>distanceToSegment(x,z,...p.segment)<p.clearance)) continue;
        const bridge=bridges.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z) ? a : b);
        if (Math.hypot(x-bridge.x,z-bridge.z)>radius) continue;
        const bank=(x-bridge.x)*bridge.c+(z-bridge.z)*bridge.s>0 ? 1 : -1;
        candidates.push({x,z,tx:dx/length,tz:dz/length,bank:bridge.id+'/'+bank,order:random()});
      }
    }
  }
  const clumps=[], count=new Map();
  for (const c of candidates.sort((a,b)=>a.order-b.order)) {
    if ((count.get(c.bank) || 0)>=5 || clumps.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<2.9)) continue;
    clumps.push(c);
    count.set(c.bank,(count.get(c.bank) || 0)+1);
  }
  return clumps;
}

export function drawRiverbank(scene,data,crossings,water,river,terrain,walls) {
  const bridges=crossings.filter(b=>b.white);
  if (!bridges.length) return;
  const random=seededRandom(0x43484552);
  const clumps=selectClumps(data,bridges,water,river,terrain,walls,random);
  if (!clumps.length) return;
  const positions=[], colors=[], indices=[];
  const leafPalette=['#758046','#8a9256','#afb16c','#8f824e'].map(c=>rgb(c));
  for (const {x,z,tx,tz} of clumps) {
    const height=.36+random()*.42, spread=.42+random()*.36;
    // Several crowns follow the shore, each with leaves fanning from one root.
    for (let tuft=0;tuft<5;tuft++) {
      const along=(random()*2-1)*spread, across=(random()*2-1)*.22;
      const bx=x+along*tx-across*tz, bz=z+along*tz+across*tx;
      if (river.contains(bx,bz) || walls.contains(bx,bz)) continue;
      const by=terrain.height(bx,bz)-.035;
      for (let leaf=0;leaf<9;leaf++) {
        const angle=random()*Math.PI*2, c=Math.cos(angle), s=Math.sin(angle);
        const h=height*(.5+random()*.6), bend=h*(.16+random()*.55);
        const width=.013+random()*.018, mx=bx+c*bend*.32, mz=bz+s*bend*.32;
        const color=leafPalette[Math.floor(random()*leafPalette.length)];
        const start=positions.length/3;
        positions.push(bx-s*width,by,bz+c*width, bx+s*width,by,bz-c*width,
          mx-s*width*.72,by+h*.62,mz+c*width*.72, mx+s*width*.72,by+h*.62,mz-c*width*.72,
          bx+c*bend,by+h,bz+s*bend);
        for (const shade of [.61,.61,.9,.9,1.1]) colors.push(color[0]*shade,color[1]*shade,color[2]*shade);
        indices.push(start,start+1,start+2,start+1,start+3,start+2,start+2,start+3,start+4);
      }
    }
  }
  if (!indices.length) return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name='White Bridges bank sedges';
  mesh.receiveShadow=true;
  scene.add(mesh);
}
