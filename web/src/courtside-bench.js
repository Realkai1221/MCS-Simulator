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
  const screenTop=3.12, opening=1.8;
  function openGate(u,v,outward) {
    // The existing bay post carries the leaf. The short adjoining panel starts
    // at a new jamb. Only the mesh above the crossbar spans the passage.
    postAt(u,v+opening,screenTop);
    const head=2.30;
    panelMesh.panel(at(u,v,head),at(u,v+opening,head),at(u,v+opening,screenTop),
      at(u,v,screenTop),.063,'#3d6048');
    for(const h of [head,screenTop]) art.beam(at(u,v,h),at(u,v+opening,h),.060,.060,rail);

    // Folding the leaf outside keeps the full doubles run-off clear. Sample
    // the grade at its hinge so its rails stay level on the sloping apron.
    const hingeGrade=at(u,v)[1], angle=17*Math.PI/180;
    const side=Math.sin(angle), back=Math.cos(angle), length=opening-.11;
    function leaf(dist,h,offset=0) {
      const [x,,z]=at(u+outward*(.09+side*dist+back*offset),v-back*dist+side*offset);
      return [x,hingeGrade+h,z];
    }
    const bottom=.17, top=2.07, tube=.060;
    panelMesh.panel(leaf(.03,bottom+.03),leaf(length-.03,bottom+.03),
      leaf(length-.03,top-.03),leaf(.03,top-.03),.052,'#47705b');
    for(const d of [0,length]) art.beam(leaf(d,bottom),leaf(d,top),tube,tube,post);
    for(const h of [bottom,.95,top]) art.beam(leaf(0,h),leaf(length,h),tube,tube,rail);
    art.beam(leaf(.04,bottom+.04),leaf(length-.04,top-.04),.038,.038,rail);
    for(const h of [.36,1.83]) art.beam(at(u,v,h),leaf(0,h),.085,.085,cap);
    // A small contrasting pull marks the free edge of the open frame.
    const pull=length-.18;
    for(const h of [1.03,1.23]) art.beam(leaf(pull,h),leaf(pull,h,.09),.032,.032,cap);
    art.beam(leaf(pull,1.03,.09),leaf(pull,1.23,.09),.038,.038,'#b0b7aa');

    obstacles.push([[[0,-.06],[length,-.06],[length,.06],[0,.06]].map(([d,offset])=>{
      const [x,,z]=leaf(d,0,offset);
      return [x,z];
    })]);
  }
  // Stagger the two openings for play within the game's sideline screens.
  const start=5.95, span=frame.width-10, bays=10;
  for(const sign of [-1,1]) {
    const u=sign*(frame.length/2+.42)-6;
    const gateBay=sign<0 ? 2 : 7, hinge=start+span*gateBay/bays;
    for(let i=0;i<bays;i++) {
      const v=start+span*i/bays, end=start+span*(i+1)/bays;
      postAt(u,v,screenTop);
      if(i===gateBay) {
        openGate(u,v,sign);
        panel(u,v+opening,u,end,screenTop);
      } else panel(u,v,u,end,screenTop);
    }
    postAt(u,start+span,screenTop);
    obstacle(u-.10,start-.10,u+.10,hinge+.10);
    obstacle(u-.10,hinge+opening-.10,u+.10,start+span+.10);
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
