import {rgb} from './geom.js';
import {recordBayBack} from './parking-layout.js';

// The rectangular flags run parallel to the Richard Record colonnade. Both
// surfaces measure their courses from its free end, including the cut flags.
const stone=['#c7beaa','#cec6b2','#c8c0ad','#cdc3ad','#c6bda9','#cbc4b1'];
const pitch=.88, course=.46, joint=.006;

export function recordFlags(length, inner, outer, lay) {
  for(let row=Math.floor(inner/course); row*course<outer; row++) {
    const v0=Math.max(inner,row*course)+joint, v1=Math.min(outer,(row+1)*course)-joint;
    if(v1<=v0) continue;
    for(let col=0; col*pitch<length; col++) {
      const u0=col*pitch+joint, u1=Math.min(length,(col+1)*pitch)-joint;
      if(u1<=u0) continue;
      const index=Math.abs(17*col+7*row+Math.floor(col/3))%stone.length;
      lay(u0,v0,u1,v1,stone[index]);
    }
  }
}

export function addRecordFootway(details) {
  const start=[-.7,164.5], end=[30.9,147.1];
  const length=Math.hypot(end[0]-start[0],end[1]-start[1]);
  const tx=(end[0]-start[0])/length,tz=(end[1]-start[1])/length;
  const point=(u,v)=>[start[0]+u*tx+v*tz,start[1]+u*tz-v*tx];
  const slab=(u0,u1,inside,outside,h,colour)=>{
    const a=point(u0,inside(u0)),b=point(u1,inside(u1));
    const c=point(u1,outside(u1)),d=point(u0,outside(u0));
    const tint=rgb(colour);
    details.t(...a,...b,...c,h,tint);
    details.t(...a,...c,...d,h,tint);
  };

  // The bay backs and the building diverge slightly. Cut the outer course to
  // the surveyed paint ends, then carry the kerb into the Colin Sanders return.
  const [[uA,vA],[uB,vB]]=recordBayBack.map(([x,z])=>[
    (x-start[0])*tx+(z-start[1])*tz,(x-start[0])*tz-(z-start[1])*tx]);
  const width=u=>u>uA ? vA+(1.80-vA)*(u-uA)/(length-uA)
    : vB+(vA-vB)*(u-uB)/(uA-uB);
  const edge=u=>width(u)-.18;
  slab(0,uA,()=>0,width,.055,'#a49e90');
  slab(uA,length,()=>0,width,.055,'#a49e90');
  recordFlags(length,0,3*course,(u0,v0,u1,v1,colour)=>{
    const outer=v0>2*course ? u=>edge(u)-joint : ()=>v1;
    slab(u0,u1,()=>v0,outer,.058,colour);
  });
  for(let u=0; u<length; u+=pitch) {
    const stop=Math.min(length,u+pitch)-joint;
    if(stop>u+joint) slab(u+joint,stop,s=>edge(s)+joint,width,.060,'#bdb8a9');
  }
}
