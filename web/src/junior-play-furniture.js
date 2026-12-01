import {pointInRing} from './geom.js';

// An illustrative counting trail. Repeat the one-to-five pattern if the
// available surface accommodates more than one short run.
const steppingTops = [
  {rise:.12, radius:.32, paint:'#496f72', pips:[[0,0]]},
  {rise:.17, radius:.31, paint:'#ae7847', pips:[[-1,-1],[1,1]]},
  {rise:.23, radius:.34, paint:'#6c805a', pips:[[-1,-1],[0,0],[1,1]]},
  {rise:.19, radius:.32, paint:'#a86256', pips:[[-1,-1],[-1,1],[1,-1],[1,1]]},
  {rise:.13, radius:.33, paint:'#567487', pips:[[-1,-1],[-1,1],[0,0],[1,-1],[1,1]]},
];

function drawStep(art, surfaceHeight, x, z, {rise,radius,paint,pips}) {
  // 'round' in makeArt is a 12-sided cylinder, with its first corner at +Z.
  // Use those same twelve corners for footing and walkable top.
  const ring = Array.from({length:12},(_,i) => {
    const t = i*Math.PI/6;
    return [x+radius*Math.sin(t),z+radius*Math.cos(t)];
  });
  const levels = ring.map(([px,pz])=>surfaceHeight(px,pz));
  const top = Math.max(surfaceHeight(x,z),...levels)+rise;
  const bottom = Math.min(...levels)-.04;
  const shoulder = top-.046;
  art.add('round',x,(bottom+shoulder)/2,z,radius,shoulder-bottom,radius,'#977653',undefined,'timber');
  art.add('round',x,shoulder+.014,z,radius,.028,radius,paint);
  art.add('round',x,top-.009,z,radius,.018,radius,'#c7a172',undefined,'timber');

  // Inlaid dots and an interrupted end-grain ring stay flush underfoot.
  const markY = top+.0015;
  for (const [u,v] of pips) {
    const cx=x+u*.089, cz=z+v*.089;
    art.surface(Array.from({length:10},(_,i) => {
      const t=i*Math.PI/5;
      return [cx+.037*Math.sin(t),markY,cz+.037*Math.cos(t)];
    }),paint);
  }
  function arc(t,r) {
    return [x+Math.sin(t)*r,markY,z+Math.cos(t)*r];
  }
  for (let i=0;i<10;i++) {
    const a=.17+i*.51, b=a+.51;
    art.surface([arc(a,radius-.051),arc(b,radius-.051),arc(b,radius-.042),arc(a,radius-.042)],'#aa865d');
  }
  return {x,z,radius,ring,top};
}

function drawBench(art, surfaceHeight, x, z, angle) {
  const c=Math.cos(angle), s=Math.sin(angle), rotation=[0,-angle,0];
  const at=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
  const point=(u,y,v)=>[x+c*u-s*v,y,z+s*u+c*v];
  const corners=[[-.925,-.22],[.925,-.22],[.925,.22],[-.925,.22]].map(([u,v])=>at(u,v));
  const seat = Math.max(...corners.map(([px,pz])=>surfaceHeight(px,pz)))+.39;
  const steel='#50716c', slats=['#b18a60','#c5a077','#bb9468','#ad865f'];
  for(let i=0;i<4;i++) {
    const v=(i-1.5)*.113;
    art.box(...point(0,seat-.029,v),1.85,.058,.101,slats[i],rotation,'timber');
    for(const u of [-.61,.61]) {
      art.add('disc',...point(u,seat+.0005,v),.014,.002,.014,'#69665a');
    }
  }
  // A folded, splayed trestle under each end. The rigid seat stays level and
  // each leg finds its own footing on the finished playground surface.
  for(const u of [-.61,.61]) {
    art.box(...point(u,seat-.085,0),.072,.056,.39,steel,rotation);
    for(const side of [-1,1]) {
      const v=side*.19, [px,pz]=at(u,v);
      const floor=surfaceHeight(px,pz);
      art.beam(point(u,floor+.012,v),point(u,seat-.085,side*.116),.05,.05,steel);
      art.box(px,floor+.009,pz,.095,.026,.055,'#68766e',rotation);
    }
  }
  art.box(...point(0,seat-.13,0),1.29,.09,.072,'#99815e',rotation,'timber');
  return [corners];
}

// Bench angles in radians run from east towards south on the map. The input
// height is the finished paving height, including any layer above the DTM.
export function drawJuniorPlayFurniture(art, surfaceHeight, {benches,pods}) {
  const obstacles = benches.map(([x,z,angle])=>drawBench(art,surfaceHeight,x,z,angle));
  const steps = pods.map(([x,z],i)=>drawStep(art,surfaceHeight,x,z,steppingTops[i%steppingTops.length]));
  function heightAt(x,z) {
    for(const step of steps) {
      if(Math.abs(x-step.x)<=step.radius && Math.abs(z-step.z)<=step.radius && pointInRing(x,z,step.ring))return step.top;
    }
  }
  return {obstacles,heightAt};
}
