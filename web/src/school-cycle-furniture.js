import * as THREE from 'three';
import {makeBike} from './player.js';

export function rackFrame(x,z,dx,dz,terrain) {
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

export function drawCycleStand(art,frame,u,v) {
  const level=frame.floor(u,v);
  const on=(delta,height)=>frame.point(u+delta,v,level+height);
  const hoop=[frame.point(u-.43,v,frame.floor(u-.43,v)),on(-.43,.66),on(-.41,.72),on(-.35,.75),
    on(.35,.75),on(.41,.72),on(.43,.66),frame.point(u+.43,v,frame.floor(u+.43,v))];
  for(let i=1;i<hoop.length;i++) art.beam(hoop[i-1],hoop[i],.039,.039,'#89918b');
  return frame.footprint(u-.45,v-.022,u+.45,v+.022);
}

export function drawParkedSchoolBikes(scene,art,placements,name) {
  const obstacles=[],zinc='#89918b';
  // Reuse the game's cycle so its tyres and frame have the same proportions
  // as a rider's bike. Opposite parking directions break up the silhouettes.
  const model=makeBike(false).children[0];
  // Make the player model's red paint neutral so a single instanced mesh can
  // carry the different frame finishes. Tyres, saddles and baskets stay dark.
  const colours=model.geometry.getAttribute('color');
  for(let i=0;i<colours.count;i++) {
    if(colours.getX(i)>2*colours.getY(i)) colours.setXYZ(i,.65,.65,.65);
  }
  const bikes=new THREE.InstancedMesh(model.geometry,model.material,placements.length);
  bikes.name=name;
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
