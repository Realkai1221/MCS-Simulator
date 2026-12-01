// The Plain's central garden, seen from the Iffley Road approach. Distances
// around the stone courses follow the mapped island instead of a fitted circle.
import {rgb,ringArea,ringOf} from './geom.js';
import {createGroundIndex} from './walkable-ground.js';

const stone=['#b5b2a2','#a5a69a','#b8b4a6','#a9ac9e','#ada99b','#96998e'];
const kerb=['#c6c2b3','#bab7aa','#cecabb','#bebcaf'];
const mix=(a,b,t)=>a+(b-a)*t;

// The road ribbons follow the centreline of each arm and have different
// widths. Fill the shoulder between those ribbons and the smaller garden.
export function fillPlainCarriageway(layer,data) {
  const island=data.areas?.find(a=>a.id==='w65239901');
  if(!island) return;
  const arcs=data.roads.filter(r=>r.street?.roundabout && data.names[r.n]==='The Plain');
  if(!arcs.length) return;
  const segments=new Map(arcs.map(r=>{
    const p=ringOf(r.p);
    return [p[0].join(','),p];
  }));
  const first=segments.keys().next().value, outline=[];
  let next=first;
  while(segments.has(next)) {
    const arc=segments.get(next);
    segments.delete(next);
    outline.push(...arc.slice(0,-1));
    next=arc.at(-1).join(',');
  }
  if(next===first && outline.length>=3) {
    layer.poly([outline,ringOf(island.r[0])],.057,rgb('#535559'));
  }
}

function perimeter(ring,terrain) {
  const direction=Math.sign(ringArea(ring)), lengths=[0];
  const normals=ring.map(([x,z],i)=>{
    const [bx,bz]=ring[(i+1)%ring.length], dx=bx-x, dz=bz-z, length=Math.hypot(dx,dz);
    lengths.push(lengths.at(-1)+length);
    return [direction*dz/length,-direction*dx/length];
  });
  const offsets=normals.map(([x,z],i)=>{
    const [u,v]=normals[(i+ring.length-1)%ring.length], divisor=1+x*u+z*v;
    return [(x+u)/divisor,(z+v)/divisor];
  });
  const length=lengths.at(-1);
  function at(distance,out,rise) {
    const s=((distance%length)+length)%length;
    const i=lengths.findIndex(end=>end>s)-1, j=(i+1)%ring.length;
    const t=(s-lengths[i])/(lengths[i+1]-lengths[i]);
    const x=mix(ring[i][0]+out*offsets[i][0],ring[j][0]+out*offsets[j][0],t);
    const z=mix(ring[i][1]+out*offsets[i][1],ring[j][1]+out*offsets[j][1],t);
    return [x,terrain.height(x,z)+rise,z];
  }
  return {at,length};
}

function directionSign(art,terrain,x,z,angle) {
  const y=terrain.height(x,z), top=1.44, r=.33;
  const tx=Math.cos(angle), tz=-Math.sin(angle), nx=Math.sin(angle), nz=Math.cos(angle);
  const face=(u,h,out)=>[x+u*tx+out*nx,y+h,z+u*tz+out*nz];
  art.add('round',x,y+.66,z,.045,1.29,.045,'#444b43');
  const facing=[Math.PI/2,angle,0,'YXZ'];
  art.add('disc',x,y+top,z,r,.061,r,'#9eaba8',facing);
  art.add('disc',...face(0,top,.036),r-.011,.012,r-.011,'#e8e9dd',facing);
  art.add('disc',...face(0,top,.049),r-.027,.011,r-.027,'#22668d',facing);
  // The white arrow sits just in front of the enamel face.
  art.surface([face(-.22,top,.058),face(-.058,top+.157,.058),face(-.058,top-.157,.058)],'#f1f0e3');
  art.surface([face(-.063,top-.050,.058),face(.20,top-.050,.058),face(.20,top+.050,.058),
    face(-.063,top+.050,.058)],'#f1f0e3');
}

export function drawPlainIsland(art,data,terrain) {
  const area=data.areas?.find(a=>a.id==='w65239901');
  if(!area) return null;
  const {at,length}=perimeter(ringOf(area.r[0]),terrain), ground=createGroundIndex();
  // Positive offsets run outwards. The raised course meets the original turf
  // through a short bank, so the island stays at its terrain height in the middle.
  const toe=.92, rim=-.32, shoulder=-1.28;
  const slope=out=>mix(.115,.33,(toe-out)/(toe-rim));
  function band(outA,hA,outB,hB,colour) {
    const count=Math.ceil(length/.8);
    for(let i=0;i<count;i++) {
      const s=i*length/count, next=(i+1)*length/count;
      const a=at(s,outA,hA),b=at(next,outA,hA),c=at(next,outB,hB),d=at(s,outB,hB);
      art.surface([a,b,c,d],colour);
      ground.indexFace(a,b,c); ground.indexFace(a,c,d);
    }
  }
  band(toe+.025,.041,toe,.115,'#88887c');
  band(toe,.115,rim,.33,'#858578');
  band(rim,.33,shoulder,.016,'#87a270');

  // Stagger the block joints around each bend. A common mortar bed shows in
  // the gaps. Only the exposed edge and shoulders need a vertical face.
  function course(outer,inner,pitch,shift,palette,toneOffset) {
    const n=Math.round(length/pitch), step=length/n;
    for(let i=0;i<n;i++) {
      const start=(i+shift)*step+.008,end=(i+shift+1)*step-.008;
      const high=slope(inner)+.012,low=slope(outer)+.012;
      const a=at(start,outer,low),b=at(end,outer,low),c=at(end,inner,high),d=at(start,inner,high);
      art.surface([a,b,c,d],palette[(i*17+Math.floor(i/5)*7+toneOffset)%palette.length]);
      if(outer===toe) art.surface([a,b,[b[0],b[1]-.079,b[2]],[a[0],a[1]-.079,a[2]]],'#a9a79b');
    }
  }
  course(toe,.68,.80,0,kerb,0);
  for(let row=0;row<5;row++) {
    const outer=.67-row*.196;
    course(outer,outer-.181,.24+.017*(row%3),(row%2)*.5,stone,row);
  }
  for(const [x,z,angle] of [[49.3,1.32,.04],[59.2,-13.1,1.60],[34.8,-15.9,-1.85]]) {
    directionSign(art,terrain,x,z,angle);
  }
  return ground;
}
