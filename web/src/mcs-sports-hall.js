// The school distinguishes its main Sports Hall from the later Studio in the
// illustrated site plan. The 2001 accounts record the new hall's completion.
// https://www.mcsoxford.org/wp-content/uploads/2019/07/3D-School-Site-Map-April-2019.pdf
// https://find-and-update.company-information.service.gov.uk/company/02106661/filing-history/Mjg5ODM1NDFhZGlxemtjeA/document
// The polygon is OSM 823903897. The blue-grey roof and brick field elevation
// follow the school illustration. The 2014 EA aerial shows its unbroken roof.
// Quadratic fits through the 2020 EA SP50nw last-return survey give an 11.27 m
// crown above the 59.21 m ODN median DTM, a north eave near 8 m and a 4 m
// western return. Panel joints, the shaded band and rainwater details are
// approximate. Both adjacent wings have separate OSM outlines.
import {ringOf,ringArea} from './geom.js';

export const MCS_SPORTS_HALL_ID='w823903897';
const ux=.88450841,uz=-.46652425;
const pos=(u,y,v)=>[-22.9+u*ux-v*uz,y,216.5+u*uz+v*ux];
const local=([x,z])=>[(x+22.9)*ux+(z-216.5)*uz,-(x+22.9)*uz+(z-216.5)*ux];
const roof='#81939d',rim='#677983',dark='#4a5459',brick='#a67860',gable='#b28466';
const breakU=2.06;
const barrel=(u,v)=>11.266-.01418*(v-(15.68-.024*u))**2;
const lowRoof=()=>3.99;
const blend=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);

// Crossing pairs allow the narrow central projection and cut-in western corner
// to follow the OSM ring even when the starting vertex or winding changes.
function crossings(ring,u) {
  const hits=[];
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length];
    if((a[0]>u)===(b[0]>u))continue;
    const v=x=>a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0]);
    hits.push(v);
  }
  return hits.sort((a,b)=>a(u)-b(u));
}
function trace(art,lo,hi,front,back,height,colour) {
  const steps=Math.max(1,Math.ceil((back((lo+hi)/2)-front((lo+hi)/2))/1.35));
  const point=(u,t)=>{
    const v=front(u)*(1-t)+back(u)*t;return pos(u,height(u,v),v);
  };
  for(let k=1;k<=steps;k++) {
    const a=(k-1)/steps,b=k/steps;
    art.surface([point(lo,a),point(hi,a),point(hi,b),point(lo,b)],colour);
  }
}

function facade(art,a,b,orientation) {
  const du=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(du,dv),x=du/len,z=dv/len;
  const normal=[z*orientation,-x*orientation],theta=-Math.atan2(x*uz+z*ux,x*ux-z*uz);
  const pt=(s,y,n=0)=>pos(a[0]+s*x+n*normal[0],y,a[1]+s*z+n*normal[1]);
  const bar=(s,y,n,w,h,d,c,mat)=>art.box(...pt(s,y,n),w,h,d,c,[0,theta,0],mat);
  return {len,pt,bar};
}
function fillWall(art,a,b,height,orientation) {
  const f=facade(art,a,b,orientation),steps=Math.max(1,Math.ceil(Math.abs(b[1]-a[1])/1.25));
  const low=height===lowRoof,across=a[0]+b[0]>71,field=a[1]+b[1]>54 && f.len>15;
  const top=t=>{const p=blend(a,b,t);return height(...p);};
  for(let k=1;k<=steps;k++) {
    const a0=(k-1)/steps,b0=k/steps,s=a0*f.len,t=b0*f.len;
    const shoulder=across&&!low ? 5.08 : 0;
    if(shoulder)art.surface([f.pt(s,-.42),f.pt(t,-.42),f.pt(t,shoulder),f.pt(s,shoulder)],brick,'brick');
    art.surface([f.pt(s,shoulder||-.42),f.pt(t,shoulder||-.42),f.pt(t,top(b0)-.20),f.pt(s,top(a0)-.20)],across?gable:brick,shoulder?'timber':'brick');
    art.surface([f.pt(s,top(a0)-.21,.018),f.pt(t,top(b0)-.21,.018),
      f.pt(t,top(b0),.018),f.pt(s,top(a0),.018)],rim);
  }
  if(field&&!low) {
    // A recessed horizontal strip is visible beneath the long field-side eave.
    f.bar(f.len/2,6.40,.027,f.len-.07,1.69,.075,'#766f69');
    f.bar(f.len/2,5.53,.053,f.len-.07,.105,.11,'#8d8b80');
    f.bar(f.len/2,7.31,.061,f.len-.05,.12,.14,dark);
    for(let k=0;k<=7;k++) {
      const s=.18+(f.len-.36)*k/7;
      f.bar(s,4.07,.065,.108,8.13,.15,dark);
    }
  }
  if(across&&!low && f.len>5) {
    f.bar(f.len/2,.27,.030,f.len,.54,.096,'#b4967b','masonry');
    for(let s=.72;s<f.len-.18;s+=1.18) {
      const h=top(s/f.len)-.31;
      f.bar(s,(h+5.1)/2,.024,.031,h-5.1,.040,'#aa7e62');
    }
  }
}
export function drawMcsSportsHall(art,record) {
  if(record?.id!==MCS_SPORTS_HALL_ID || !record.r?.[0]?.length)return false;
  const ring=ringOf(record.r[0]).map(local),sign=Math.sign(ringArea(ring));
  const cuts=[...new Set([...ring.map(p=>p[0]),breakU])].sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++) {
    const lo=cuts[i-1],hi=cuts[i],u=(lo+hi)/2,h=u<breakU?lowRoof:barrel,hits=crossings(ring,u);
    for(let j=1;j<hits.length;j+=2)trace(art,lo,hi,hits[j-1],hits[j],h,u<breakU?'#8c8d89':roof);
  }
  // Narrow raised standing seams follow the entire vault from eave to eave.
  // All panels & seams use one surface batch, including the recessed returns.
  for(let u=2.60;u<cuts.at(-1)-.05;u+=.80) {
    const hits=crossings(ring,u),near=crossings(ring,u-.021),far=crossings(ring,u+.021);
    if(hits.length!==near.length || hits.length!==far.length)continue;
    for(let k=1;k<hits.length;k+=2)trace(art,u-.021,u+.021,hits[k-1],hits[k],(x,v)=>barrel(x,v)+.039,'#758892');
  }
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length];
    const corners=[a];
    if((a[0]-breakU)*(b[0]-breakU)<0)corners.push(blend(a,b,(breakU-a[0])/(b[0]-a[0])));
    corners.push(b);
    for(let j=1;j<corners.length;j++) {
      const start=corners[j-1],end=corners[j];fillWall(art,start,end,(start[0]+end[0])/2<breakU?lowRoof:barrel,sign);
    }
  }
  const west=crossings(ring,breakU);
  for(let i=1;i<west.length;i+=2) {
    const a=west[i-1](breakU),b=west[i](breakU),n=Math.ceil((b-a)/1.25);
    for(let j=1;j<=n;j++) {
      const v=a+(b-a)*(j-1)/n,w=a+(b-a)*j/n;
      art.surface([pos(breakU,3.95,v),pos(breakU,3.95,w),pos(breakU,barrel(breakU,w),w),
        pos(breakU,barrel(breakU,v),v)],'#b0967a','brick');
    }
  }
  return true;
}
