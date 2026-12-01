import {ringOf} from './geom.js';
import {SportsNet} from './sports-net.js';
import {frameOf} from './world-data.js';

// Illustrative tennis equipment. The court apron sets the axes for the
// spectator bay and a pair of free-ended ball screens along the outer sidelines.
export function drawCourtsideBench(scene,art,data,terrain) {
  const venue=data.mapFeatures?.find(f=>f.id==='milham-ford');
  if(!venue?.r?.[0]) return [];
  const frame=frameOf(ringOf(venue.r[0]));
  const direction=Math.cos(frame.angle)<0 ? -1 : 1;
  const c=direction*Math.cos(frame.angle), s=direction*Math.sin(frame.angle);
  const setback=frame.width/2+.95;
  const x0=frame.x+6*c+setback*s, z0=frame.z+6*s-setback*c;
  const yaw=-Math.atan2(s,c), rail='#456653', post='#345444', cap='#728476';
  const at=(u,v,h=0)=>{
    const x=x0+u*c-v*s, z=z0+u*s+v*c;
    return [x,terrain.height(x,z)+h,z];
  };
  const obstacles=[];
  const obstacle=(u0,v0,u1,v1)=>obstacles.push([[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{
    const [x,,z]=at(u,v);
    return [x,z];
  })]);
  const panelMesh=new SportsNet();
  function postAt(u,v,top=1.62) {
    const [x,y,z]=at(u,v);
    art.box(x,y+.065,z,.20,.13,.20,'#90938a',[0,yaw,0]);
    art.box(x,y+top/2+.04,z,.085,top+.06,.085,post,[0,yaw,0]);
    art.box(x,y+top+.09,z,.12,.06,.12,cap,[0,yaw,0]);
  }
  function panel(u0,v0,u1,v1,top=1.62) {
    const bottom=.14, tall=top>2;
    panelMesh.panel(at(u0,v0,bottom),at(u1,v1,bottom),at(u1,v1,top),at(u0,v0,top),
      tall ? .063 : .085,tall ? '#3d6048' : '#52745c');
    const folds=tall ? [bottom,.78,1.94,top] : [bottom,.42,1.34,top];
    for(const h of folds) art.beam(at(u0,v0,h),at(u1,v1,h),.027,.035,rail);
  }
  for(const sign of [-1,1]) {
    const inner=2.85, bay=2.45, end=inner+3*bay;
    for(let i=0;i<=3;i++) {
      const u=sign*(inner+i*bay);
      postAt(u,0);
      if(i<3) panel(u,0,u+sign*bay,0);
    }
    panel(sign*end,0,sign*end,.87);
    postAt(sign*end,.87);
    obstacle(Math.min(sign*end,sign*inner)-.09,-.09,Math.max(sign*end,sign*inner)+.09,.09);
    obstacle(sign*end-.09,.09,sign*end+.09,.96);
  }
  // Ten bays outside each outer doubles sideline leave both baselines open.
  // These independent screens fit the game and stop short of the court corners.
  const screenTop=3.12, start=5.95, span=frame.width-10, bays=10;
  for(const sign of [-1,1]) {
    const u=sign*(frame.length/2+.42)-6;
    for(let i=0;i<=bays;i++) {
      const v=start+span*i/bays;
      postAt(u,v,screenTop);
      if(i<bays) panel(u,v,u,start+span*(i+1)/bays,screenTop);
    }
    obstacle(u-.10,start-.10,u+.10,start+span+.10);
  }
  panelMesh.finish(scene,'Milham Ford courtside weldmesh');

  const timbers=['#a77f56','#bd986b','#ad8962'];
  // The seat and canopy are rigid, with their uprights set individually into
  // the ground. The small gaps between the oak slats cast a broken shadow.
  const [cx,grade,cz]=at(0,0);
  function seatPoint(u,v,h) {
    return [cx+u*c-v*s,grade+h,cz+u*s+v*c];
  }
  for(const u of [-1.48,1.48]) {
    art.beam(at(u,.12,.03),seatPoint(u,.12,2.26),.105,.105,post);
    art.beam(at(u,.77,.03),seatPoint(u,.77,.47),.07,.07,post);
    art.beam(seatPoint(u,.10,.44),seatPoint(u,.88,.44),.07,.075,rail);
    art.beam(seatPoint(u,.12,1.78),seatPoint(u,.84,2.27),.058,.058,rail);
    art.beam(seatPoint(u,-.03,2.19),seatPoint(u,1.27,2.32),.09,.11,post);
  }
  for(let i=0;i<4;i++) {
    const v=.32+i*.145;
    const [x,y,z]=seatPoint(0,v,.51);
    art.box(x,y,z,3.36,.065,.125,timbers[i%3],[0,yaw,0],'timber');
  }
  for(let i=0;i<3;i++) {
    const h=.73+i*.135, v=.22-i*.023;
    const [x,y,z]=seatPoint(0,v,h);
    art.box(x,y,z,3.36,.108,.055,timbers[i],[0,yaw,0],'timber');
  }
  for(let i=0;i<10;i++) {
    const v=-.06+i*.156;
    const [x,y,z]=seatPoint(0,v,2.24+v*.1);
    art.box(x,y,z,3.86,.085,.115,timbers[i%3],[0,yaw,0],'timber');
  }
  obstacle(-1.70,.055,1.70,.86);
  return obstacles;
}
