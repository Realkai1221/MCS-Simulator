import * as THREE from 'three';
import { FlatBuilder, pointInRing, rgb, ringOf } from './geom.js';
import { groundMaterial } from './ground-material.js';
import { seededRandom } from './world-art.js';
import { gardenTerrace, entranceCourt, entranceBeds } from './hildas-garden-plan.js';

const gardenBeds = new Set(['w932829496','r12605129']);

function plantBorders(scene, rings, groundHeight, quality) {
  const random = seededRandom(3093), transform = new THREE.Object3D(), clumps = [];
  const palette = ['#788866','#8a9978','#577858','#849575','#8d8765','#687f5b'];
  for (const ring of rings) {
    const xs = ring.map(p=>p[0]), zs = ring.map(p=>p[1]);
    const east = Math.max(...xs), south = Math.max(...zs);
    for (let x=Math.min(...xs); x<east; x+=1.15) {
      for (let z=Math.min(...zs); z<south; z+=1.1) {
        const cx=x+random()*.9, cz=z+random()*.9;
        const radius=.24+random()*.34;
        if (![[radius,0],[-radius,0],[0,radius],[0,-radius]].every(([dx,dz])=>pointInRing(cx+dx,cz+dz,ring))) continue;
        const height=.24+random()*.55, angle=random()*Math.PI*2;
        const color=palette[Math.floor(random()*palette.length)];
        for (let i=0;i<4;i++) {
          const a=angle+i*2.4, spread=i===0 ? 0 : radius*.52;
          const px=cx+Math.cos(a)*spread, pz=cz+Math.sin(a)*spread;
          const h=height*(i===0 ? 1 : .55+random()*.3);
          transform.position.set(px,groundHeight(px,pz)+h*.42,pz);
          transform.scale.set(radius*.85,h*.57,radius*.67);
          transform.rotation.set(.12*Math.cos(a),a,.14*Math.sin(a));
          transform.updateMatrix();
          clumps.push([transform.matrix.clone(),color]);
        }
      }
    }
  }
  if (!clumps.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,quality==='high' ? 1 : 0),
    new THREE.MeshLambertMaterial({flatShading:true}),clumps.length);
  clumps.forEach(([matrix,color],i)=>{
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,new THREE.Color(color));
  });
  mesh.name='St Hilda’s garden borders';
  mesh.receiveShadow=true;
  scene.add(mesh);
}

export function drawHildasGardens(scene, data, terrain, pavilionGrade, quality) {
  if (!data.zones.some(z=>z.college)) return;
  const measured=terrain.bounds ? terrain : null;
  const terrace=new FlatBuilder(measured,2), court=new FlatBuilder(measured,2);
  const finish=groundMaterial('path'), paving=rgb('#d2c6ae');
  terrace.poly([gardenTerrace],.015,paving);
  const surface=terrace.mesh(finish,-99.5);
  surface.name='St Hilda’s riverside garden walks';
  surface.frustumCulled=true;
  scene.add(surface);
  court.poly([entranceCourt],.035,paving);
  const beds=[...entranceBeds,...data.areas.filter(a=>gardenBeds.has(a.id)).map(a=>ringOf(a.r[0]))];
  for (const ring of beds) {
    court.poly([ring],.045,rgb('#798165'));
    court.ribbon([...ring,ring[0]],.12,.05,rgb('#b8ac95'));
  }
  const foreground=court.mesh(finish,-98.8);
  foreground.name='St Hilda’s planted entrance court';
  foreground.frustumCulled=true;
  scene.add(foreground);
  plantBorders(scene,beds,(x,z)=>pavilionGrade?.(x,z) ?? terrain.height(x,z),quality);
}
