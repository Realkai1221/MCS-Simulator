import * as THREE from 'three';
import {makeBike} from './player.js';

// Existing-site survey 2308-PD-0020 marks a canopy and five cycle stands.
// The shallow barrel and its transparent sheet follow the shelter appearance
// in Oxford's existing-site photos for 25/02092/FUL, plates 8 and 9.
const first=.47, last=4.43;
const curve=[[3.14,.27],[3.16,.78],[3.10,1.23],[2.97,1.57],[2.75,1.87],
  [2.47,2.08],[2.15,2.18],[1.81,2.20],[1.47,2.15],[1.16,2.04]];

function rackFrame(x,z,dx,dz,terrain) {
  const length=Math.hypot(dx,dz), ux=dx/length, uz=dz/length;
  const plan=(u,v)=>[x+ux*u-uz*v,z+uz*u+ux*v];
  const floor=(u,v)=>terrain.height(...plan(u,v))+.045;
  const point=(u,v,y)=>{
    const [x,z]=plan(u,v);
    return [x,y,z];
  };
  const footprint=(u0,v0,u1,v1)=>[[plan(u0,v0),plan(u1,v0),plan(u1,v1),plan(u0,v1)]];
  return {plan,floor,point,footprint,yaw:Math.atan2(ux,uz)};
}

export function drawQuadCycleShelter(scene,art,data,terrain) {
  if(!data.buildings?.some(b=>b.id==='w130878463')) return [];
  const sheltered=rackFrame(64.7,102.1,4.6,8,terrain);
  const open=rackFrame(70.6,113,20.9,-11.3,terrain);
  const {floor,footprint}=sheltered;
  // The subframe is level. The feet take up the difference across the tarmac.
  const base=floor(2.15,(first+last)/2);
  const point=(u,v,y)=>sheltered.point(u,v,base+y);
  const foot=(u,v)=>point(u,v,floor(u,v)-base);
  const steel='#465354', zinc='#89918b';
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

  function stand(frame,u,v) {
    const level=frame.floor(u,v);
    const on=(delta,height)=>frame.point(u+delta,v,level+height);
    const hoop=[frame.point(u-.43,v,frame.floor(u-.43,v)),on(-.43,.66),on(-.41,.72),on(-.35,.75),
      on(.35,.75),on(.41,.72),on(.43,.66),frame.point(u+.43,v,frame.floor(u+.43,v))];
    for(let i=1;i<hoop.length;i++) art.beam(hoop[i-1],hoop[i],.039,.039,zinc);
    obstacles.push(frame.footprint(u-.45,v-.022,u+.45,v+.022));
  }
  for(const v of [.91,1.67,2.43,3.19,3.95]) stand(sheltered,2.18,v);
  for(const v of [1.65,2.48,3.31]) stand(open,1.04,v);

  // Reuse the game's cycle so its tyres and frame have the same proportions
  // as a rider's bike. Opposite parking directions break up the silhouettes.
  const model=makeBike(false).children[0];
  // Make the player model's red paint neutral so a single instanced mesh can
  // carry the different frame finishes. Tyres, saddles and baskets stay dark.
  const colours=model.geometry.getAttribute('color');
  for(let i=0;i<colours.count;i++) {
    if(colours.getX(i)>2*colours.getY(i)) colours.setXYZ(i,.65,.65,.65);
  }
  const placements=[[sheltered,2.16,1.52,1,'#914a45'],[sheltered,2.16,3.34,-1,'#48747c'],
    [open,1.03,1.50,-1,'#5a6569'],[open,1.03,3.46,1,'#79674f']];
  const bikes=new THREE.InstancedMesh(model.geometry,model.material,placements.length);
  bikes.name='Parked cycles beside Science';
  const pose=new THREE.Object3D(), axle=.52;
  for(const [index,[frame,u,v,sign,paint]] of placements.entries()) {
    const [x,z]=frame.plan(u,v);
    const front=frame.floor(u+sign*axle,v), rear=frame.floor(u-sign*axle,v);
    pose.position.set(x,(front+rear)/2+.015,z);
    pose.rotation.set(-Math.atan2(front-rear,2*axle),frame.yaw+(sign<0?Math.PI:0),.09,'YXZ');
    pose.updateMatrix();
    bikes.setMatrixAt(index,pose.matrix);
    bikes.setColorAt(index,new THREE.Color(paint));
    const wheelPoint=(x,y,z)=>new THREE.Vector3(x,y,z).applyMatrix4(pose.matrix).toArray();
    for(const wheel of [-axle,axle]) {
      for(let j=0;j<4;j++) {
        const angle=j*Math.PI/4,dy=.31*Math.sin(angle),dz=.31*Math.cos(angle);
        art.beam(wheelPoint(0,.36+dy,wheel+dz),wheelPoint(0,.36-dy,wheel-dz),
          .012,.012,zinc);
      }
    }
    for(const side of [-.042,.042]) {
      art.beam(wheelPoint(side,.36,-axle),wheelPoint(0,.81,-.23),.023,.026,paint);
      art.beam(wheelPoint(side,.36,axle),wheelPoint(0,.83,.43),.022,.028,zinc);
    }
    art.beam(wheelPoint(0,.83,.43),wheelPoint(0,1.05,.44),.030,.030,zinc);
    obstacles.push(frame.footprint(u-.89,v-.11,u+.89,v+.11));
  }
  bikes.computeBoundingSphere();
  scene.add(bikes);
  return obstacles;
}
