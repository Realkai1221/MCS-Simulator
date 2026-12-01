// Freestanding garden furniture for the simulation. All dimensions are metres.
const iron='#303835', rail='#39423f', edge='#535b54', ironShade='#252d2b';
const stone='#c5b79b', capstone='#d6c9af', plinth='#b5a68b';

function section(a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
  if(!Number.isFinite(length)||length<.01) return null;
  const c=dx/length, s=dz/length;
  return {length,yaw:-Math.atan2(s,c),at:(u,v=0)=>[a[0]+u*c-v*s,a[1]+u*s+v*c]};
}

const lift=([x,z],y)=>[x,y,z];
const strip=(frame,u0,u1,half)=>[[frame.at(u0,-half),frame.at(u1,-half),frame.at(u1,half),frame.at(u0,half)]];

// A flattened, eight-faced spear with a distinct shoulder and a forged point.
function finial(art,frame,u,y,r,h) {
  const base=lift(frame.at(u),y), tip=lift(frame.at(u),y+h);
  const shoulder=[[r,0],[0,r*.58],[-r,0],[0,-r*.58]].map(([du,v])=>
    lift(frame.at(u+du,v),y+h*.32));
  for(let i=0;i<4;i++) {
    const j=(i+1)%4;
    art.surface([base,shoulder[j],shoulder[i]],ironShade);
    art.surface([shoulder[i],shoulder[j],tip],i%2 ? iron : edge);
  }
}

// Short straight railing. Supports and both rails follow the grade of each bay.
export function drawGardenRailing(art,terrain,start,end) {
  const run=section(start,end);
  if(!run) return [];
  const bays=Math.max(1,Math.ceil(run.length/2.35)), bay=run.length/bays;
  const level=u=>terrain.height(...run.at(u));
  function standard(u) {
    const [x,z]=run.at(u), y=level(u), rot=[0,run.yaw,0];
    art.box(x,y+.04,z,.14,.10,.14,rail,rot);
    art.box(x,y+.65,z,.068,1.28,.068,iron,rot);
    for(const h of [.21,1.23]) art.box(x,y+h,z,.095,.055,.095,edge,rot);
    finial(art,run,u,y+1.29,.071,.20);
  }
  standard(0);
  for(let i=0;i<bays;i++) {
    const u0=i*bay,u1=(i+1)*bay, y0=level(u0),y1=level(u1);
    for(const h of [.28,.99]) art.beam(lift(run.at(u0),y0+h),lift(run.at(u1),y1+h),.04,.043,rail);
    const gaps=Math.max(1,Math.round(bay/.19));
    for(let k=1;k<gaps;k++) {
      const t=k/gaps,u=u0+t*bay, y=y0+(y1-y0)*t, top=k%2 ? 1.14 : 1.19;
      const [x,z]=run.at(u);
      art.box(x,y+(.125+top)/2,z,.025,top-.125,.028,iron,[0,run.yaw,0]);
      finial(art,run,u,y+top,.043,.125);
    }
    standard(u1);
  }
  return [strip(run,-.07,run.length+.07,.07)];
}

function gatePier(art,run,u,ground) {
  const [x,z]=run.at(u), rot=[0,run.yaw,0];
  function course(y,h,width,colour) {
    art.box(x,ground+y+h/2,z,width,h,width,colour,rot,'masonry');
  }
  course(-.08,.24,.66,plinth);
  course(.16,.075,.60,capstone);
  course(.235,1.38,.52,stone);
  course(1.615,.075,.58,capstone);
  course(1.69,.10,.72,capstone);
  // The weathered shoulder under the ball finial sheds water on all four faces.
  function corners(half,y) {
    return [[-half,-half],[half,-half],[half,half],[-half,half]].map(([a,b])=>lift(run.at(u+a,b),ground+y));
  }
  const lower=corners(.36,1.79), upper=corners(.21,1.885);
  for(let i=0;i<4;i++) art.surface([lower[i],lower[(i+1)%4],upper[(i+1)%4],upper[i]],capstone,'masonry');
  art.surface(upper,capstone,'masonry');
  course(1.885,.085,.25,stone);
  art.add('crown',x,ground+2.09,z,.17,.17,.17,capstone,rot,'masonry');
}

// Bent flat bar, with visible front and back edges even at an oblique angle.
// One ribbon serves both faces through the shared double-sided surface batch.
function scroll(art,leaf,base,hand) {
  const path=[[0,.00],[.044,.066],[.105,.159],[.187,.229],[.259,.251],
    [.309,.238],[.345,.196],[.349,.143],[.326,.105],[.287,.098],[.262,.120],[.263,.146]];
  const points=path.map(([u,h])=>[leaf.length*(.50+hand*u),1.071+h]);
  function sectionAt(i) {
    const [u,h]=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(points.length-1,i+1)];
    const du=b[0]-a[0],dh=b[1]-a[1],norm=Math.hypot(du,dh);
    const wu=-dh*.015/norm, wh=du*.015/norm;
    return [lift(leaf.at(u+wu),base+h+wh),lift(leaf.at(u-wu),base+h-wh),lift(leaf.at(u,-.019),base+h)];
  }
  let previous=sectionAt(0);
  for(let i=1;i<points.length;i++) {
    const next=sectionAt(i);
    for(let j=0;j<3;j++) art.surface([previous[j],next[j],next[(j+1)%3],previous[(j+1)%3]],j===1 ? edge : rail);
    previous=next;
  }
}

function gateLeaf(art,terrain,hinge,tip) {
  const leaf=section(hinge,tip), length=leaf.length, rot=[0,leaf.yaw,0];
  // Each forged leaf is rigid. Its bottom rail clears the highest spot below it.
  const base=Math.max(...[0,.25,.5,.75,1].map(t=>terrain.height(...leaf.at(length*t))));
  const p=(t,h)=>lift(leaf.at(t*length),base+h);
  for(const h of [.17,.34,1.055]) art.beam(p(0,h),p(1,h),.044,.050,rail);
  const crest=t=>1.39+.22*t*t*(3-2*t);
  for(let i=0;i<6;i++) art.beam(p(i/6,crest(i/6)),p((i+1)/6,crest((i+1)/6)),.047,.055,rail);
  const gaps=Math.max(2,Math.round(length/.175));
  for(let i=0;i<=gaps;i++) {
    const t=i/gaps, end=i===0||i===gaps, u=t*length, [x,z]=leaf.at(u);
    const top=end ? crest(t)+.055 : 1.055, bottom=end ? .115 : .17, width=end ? .065 : .029;
    art.box(x,base+(bottom+top)/2,z,width,top-bottom,width,iron,rot);
    if(end) finial(art,leaf,u,base+top,.063,.15);
  }
  scroll(art,leaf,base,-1);
  scroll(art,leaf,base,1);
  return strip(leaf,-.04,length+.04,.055);
}

// leftPier/rightPier are the centres of the two posts. With swing +1 the
// leaves open towards the left-hand normal [-dz,dx] of that directed line.
export function drawGardenGate(art,terrain,leftPier,rightPier,{swing=1}={}) {
  const run=section(leftPier,rightPier);
  if(!run || run.length<1.65) return [];
  const shapes=[];
  const leafLength=run.length*.5-.34, angle=65*Math.PI/180;
  for(const side of [1,-1]) {
    const u=side===1 ? 0 : run.length, hinge=u+side*.29;
    gatePier(art,run,u,terrain.height(...run.at(u)));
    shapes.push(strip(run,u-.33,u+.33,.33));
    const tip=run.at(hinge+side*leafLength*Math.cos(angle),(swing<0?-1:1)*leafLength*Math.sin(angle));
    shapes.push(gateLeaf(art,terrain,run.at(hinge),tip));
  }
  return shapes;
}
