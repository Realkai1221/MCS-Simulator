// Street-facing garden furniture. The rounded iron loops and dark-stained
// benches follow the character of the Cowley Place street photograph.
const angle=.09545, sin=Math.sin(angle), cos=Math.cos(angle);
export function frontagePoint(along,inward=0) {
  return [2.65-along*sin+inward*cos,86+along*cos+inward*sin];
}

// Keep the hoops just inside the lawn, clear of the adjoining 2.25 m footway.
export const frontageEdge=-2.46;
const iron='#323a35';
function gardenRail(art,point,start,end) {
  const depth=frontageEdge;
  const length=end-start, count=Math.round(length/.38);
  const pitch=length/count, radius=pitch*.42, base=.12, spring=.70;
  for(const h of [.24,.52]) art.beam(point(start,depth,h),point(end,depth,h),.034,.040,iron);
  for(let i=0;i<count;i++) {
    const mid=start+(i+.5)*pitch;
    let prev=point(mid-radius,depth,spring);
    art.beam(point(mid-radius,depth,base),prev,.033,.035,iron);
    for(let j=1;j<=5;j++) {
      const theta=Math.PI*(1-j/5);
      const next=point(mid+radius*Math.cos(theta),depth,spring+radius*Math.sin(theta));
      art.beam(prev,next,.034,.035,iron);
      prev=next;
    }
    art.beam(prev,point(mid+radius,depth,base),.033,.035,iron);
  }
  const supports=Math.ceil(length/2.2);
  for(let j=0;j<=supports;j++) {
    const s=start+length*j/supports;
    art.beam(point(s,depth,.04),point(s,depth,.76),.052,.052,iron);
  }
  return [[frontagePoint(start,depth-.07),frontagePoint(end,depth-.07),
    frontagePoint(end,depth+.07),frontagePoint(start,depth+.07)]];
}

function timberBench(art,point,s,v) {
  // Seat and tilted back are open between the individual timber slats.
  const oak=['#746753','#806f58','#756651','#88765e'];
  for(let j=0;j<4;j++) {
    const depth=v-.20+.108*j;
    art.beam(point(s-.85,depth,.49),point(s+.85,depth,.49),.087,.06,oak[j]);
  }
  for(let j=0;j<3;j++) {
    const depth=v+.17+j*.035, h=.64+.104*j;
    art.beam(point(s-.85,depth,h),point(s+.85,depth,h),.055,.079,oak[(j+2)%4]);
  }
  for(const offset of [-.60,.60]) {
    const u=s+offset;
    art.beam(point(u,v-.19,.06),point(u,v-.17,.50),.05,.05,iron);
    art.beam(point(u,v+.17,.06),point(u,v+.255,.90),.05,.05,iron);
    art.beam(point(u,v-.19,.445),point(u,v+.18,.445),.047,.055,iron);
  }
  return [[frontagePoint(s-.85,v-.23),frontagePoint(s+.85,v-.23),
    frontagePoint(s+.85,v+.28),frontagePoint(s-.85,v+.28)]];
}

export function drawSchoolFrontage(art,data,terrain) {
  if(!data.mapFeatures?.some(f=>f.id==='1928-building')) return [];
  const point=(u,v,h)=>{
    const [x,z]=frontagePoint(u,v);
    return [x,terrain.height(x,z)+h,z];
  };
  const obstacles=[];
  for(const [start,end] of [[-19.25,-1.06],[1.06,27.0]]) {
    // Split the rails at intervals along the grade, including the cross-lawn walk.
    const bays=Math.ceil((end-start)/3.7);
    for(let i=0;i<bays;i++) obstacles.push(gardenRail(art,point,
      start+(end-start)*i/bays,start+(end-start)*(i+1)/bays));
  }
  for(const u of [-8.5,11.7]) obstacles.push(timberBench(art,point,u,6.6));
  return obstacles;
}
