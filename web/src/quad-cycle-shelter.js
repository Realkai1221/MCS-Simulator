import * as THREE from 'three';
import {rackFrame,drawCycleStand,drawParkedSchoolBikes} from './school-cycle-furniture.js';

// Existing-site survey 2308-PD-0020 marks a canopy and five cycle stands.
// The shallow barrel and its transparent sheet follow the shelter appearance
// in Oxford's existing-site photos for 25/02092/FUL, plates 8 and 9.
const first=.47, last=4.43;
const curve=[[3.14,.27],[3.16,.78],[3.10,1.23],[2.97,1.57],[2.75,1.87],
  [2.47,2.08],[2.15,2.18],[1.81,2.20],[1.47,2.15],[1.16,2.04]];

export function drawQuadCycleShelter(scene,art,data,terrain) {
  if(!data.buildings?.some(b=>b.id==='w130878463')) return [];
  const sheltered=rackFrame(64.7,102.1,4.6,8,terrain);
  const open=rackFrame(70.6,113,20.9,-11.3,terrain);
  const {floor,footprint}=sheltered;
  // The subframe is level. The feet take up the difference across the tarmac.
  const base=floor(2.15,(first+last)/2);
  const point=(u,v,y)=>sheltered.point(u,v,base+y);
  const foot=(u,v)=>point(u,v,floor(u,v)-base);
  const steel='#465354';
  const obstacles=[footprint(3.10,first-.025,3.20,last+.025)];
  const positions=[];
  for(let i=1;i<curve.length;i++) {
    const [u0,h0]=curve[i-1], [u1,h1]=curve[i];
    const a=point(u0,first,h0), b=point(u1,first,h1),
      c=point(u1,last,h1), d=point(u0,last,h0);
    positions.push(...a,...b,...c,...a,...c,...d);
  }
  const panels=new THREE.BufferGeometry();
  panels.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  panels.computeVertexNormals();
  const cladding=new THREE.Mesh(panels,new THREE.MeshPhongMaterial({
    color:0xb6c4c4,transparent:true,opacity:.31,shininess:42,specular:0x61767b,
    side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true
  }));
  cladding.name='Science quad translucent cycle canopy';
  scene.add(cladding);

  for(const v of [first,(first+last)/2,last]) {
    art.beam(foot(3.14,v),point(3.14,v,curve[0][1]),.048,.048,steel);
    for(let i=1;i<curve.length;i++) {
      const [u0,h0]=curve[i-1], [u1,h1]=curve[i];
      art.beam(point(u0,v,h0),point(u1,v,h1),.043,.043,steel);
    }
    if(v===first || v===last) {
      art.beam(foot(1.16,v),point(1.16,v,2.04),.045,.045,steel);
      obstacles.push(footprint(1.13,v-.03,1.19,v+.03));
    }
  }
  for(const i of [0,2,6,curve.length-1]) {
    const [u,h]=curve[i];
    art.beam(point(u,first,h),point(u,last,h),.039,.039,steel);
  }

  for(const v of [.91,1.67,2.43,3.19,3.95]) obstacles.push(drawCycleStand(art,sheltered,2.18,v));
  for(const v of [1.65,2.48,3.31]) obstacles.push(drawCycleStand(art,open,1.04,v));

  const placements=[[sheltered,2.16,1.52,1,'#914a45'],[sheltered,2.16,3.34,-1,'#48747c'],
    [open,1.03,1.50,-1,'#5a6569'],[open,1.03,3.46,1,'#79674f']];
  obstacles.push(...drawParkedSchoolBikes(scene,art,placements,'Parked cycles beside Science'));
  return obstacles;
}
