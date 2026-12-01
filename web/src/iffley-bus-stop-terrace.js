// East side of Iffley Road opposite The Plain bus stops. The seven houses
// share an OSM outline. Relative roof heights follow the 1 m EA last-return grid.
import {ShapeUtils,Vector2} from 'three';
import {ringOf} from './geom.js';

export const IFFLEY_BUS_STOP_TERRACE_ID='w1267137856';
const paint='#ece8db', butter='#e6d4a7', glass='#596a70', slate='#5b6063';
const iron='#454549', stone='#c8c4b5';

function frontage(record) {
  if(record.id!==IFFLEY_BUS_STOP_TERRACE_ID || !record.r?.[0]) return null;
  const ring=ringOf(record.r[0]);
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length];
    const [near,far]=a[1]<b[1]?[a,b]:[b,a];
    const dx=far[0]-near[0],dz=far[1]-near[1],length=Math.hypot(dx,dz);
    if(length>36 && length<41 && Math.hypot(near[0]-111.3,near[1]-112.5)<1.1)
      return {ring,near,length,ux:dx/length,uz:dz/length};
  }
  return null;
}
export function fitsIffleyBusStopTerrace(record) { return !!frontage(record); }

function frame(art,{near:[x,z],ux,uz}) {
  const yaw=-Math.atan2(uz,ux);
  const point=(u,v,y)=>[x+ux*u+uz*v,y,z+uz*u-ux*v];
  const face=(pts,c,mat)=>art.surface(pts.map(p=>point(...p)),c,mat);
  const box=(u,v,y,w,d,h,c,mat)=>art.box(...point(u,v,y),w,h,d,c,[0,yaw,0],mat);
  function side([u,v],[b,d]) {
    const width=Math.hypot(b-u,d-v),du=(b-u)/width,dv=(d-v)/width;
    const at=(s,y,out=0)=>[u+s*du+out*dv,v+s*dv-out*du,y];
    const rotation=[0,yaw+Math.atan2(dv,du),0];
    const bar=(s,y,w,h,depth,out,color,material)=>art.box(...point(...at(s,y,out)),w,h,depth,color,rotation,material);
    return {width,at,bar};
  }
  return {art,point,face,box,side};
}

function sash(m,wall,s,base,width,h,arch,tint=paint) {
  const {bar,at}=wall,mid=base+h/2,rise=arch ? .22 : 0;
  // The upper sash has a shallow segmental head. A brick arch springs from
  // its jambs, with separate tinted voussoirs that follow the curve.
  bar(s,mid,width+.09,h+.08,.07,.023,'#685849');
  bar(s,mid,width,h,.075,.069,tint);
  bar(s,mid,width-.13,h-.12,.045,.119,glass,'glass');
  bar(s,mid+.015,width-.07,.060,.037,.151,tint);
  if(width>1) bar(s,mid,.037,h-.11,.038,.15,tint);
  bar(s,base-.055,width+.19,.095,.20,.065,stone);
  if(!arch) return;
  const spring=base+h-.035, r=width/2+.035;
  const arc=(a,pad,out)=>at(s+(r+pad)*Math.cos(a),spring+(rise+pad)*Math.sin(a),out);
  for(let i=0;i<9;i++) {
    const a=i*Math.PI/9,b=(i+1)*Math.PI/9;
    m.face([at(s,spring,.121),arc(a,-.07,.121),arc(b,-.07,.121)],glass,'glass');
    m.face([arc(a,-.07,.13),arc(b,-.07,.13),arc(b,0,.13),arc(a,0,.13)],tint);
    m.face([arc(a,0,.066),arc(b,0,.066),arc(b,.14,.066),arc(a,.14,.066)],
      ['#a46e50','#b78260','#a86e50'][i%3],'brick');
  }
}

function cantedBay(m,u,wall,bottom,height,w,trim,apron) {
  const shoulder=w*.5, nose=w*.30, depth=.91;
  const plan=[[u-shoulder,wall],[u-nose,wall-depth],[u+nose,wall-depth],[u+shoulder,wall]];
  const sillY=bottom+.72,head=bottom+height-.28;
  for(let i=0;i<3;i++) {
    const a=plan[i],b=plan[i+1],p=m.side(a,b);
    m.face([[...a,bottom],[...b,bottom],[...b,bottom+height],[...a,bottom+height]],apron);
    const w=p.width-.13;
    p.bar(p.width/2,sillY-.08,p.width+.055,.105,.11,.055,trim);
    p.bar(p.width/2,(sillY+head)/2,w,head-sillY,.07,.037,trim);
    p.bar(p.width/2,(sillY+head)/2,w-.09,head-sillY-.095,.045,.09,glass,'glass');
    p.bar(p.width/2,sillY+(head-sillY)*.60,w,.048,.048,.129,trim);
    if(i===1) p.bar(p.width/2,(sillY+head)/2,.055,head-sillY,.052,.13,trim);
    p.bar(p.width/2,head+.13,p.width+.07,.22,.14,.04,trim);
    p.bar(p.width/2,head+.24,p.width+.14,.074,.19,.07,stone);
  }
  const top=bottom+height;
  m.face(plan.map(p=>[...p,top]),'#777774','slate');
  if(bottom>1) {
    m.face(plan.map(p=>[...p,bottom]),trim);
    for(const offset of [-.65,.65]) {
      m.face([[u+offset,wall,bottom-.48],[u+offset,wall-.68,bottom],[u+offset,wall,bottom]],stone);
    }
  }
}

function door(wall,s,base,colour) {
  wall.bar(s,base+1.28,1.07,2.56,.081,.046,stone);
  wall.bar(s,base+1.10,.90,2.18,.067,.110,colour,'timber');
  wall.bar(s,base+2.36,.86,.27,.041,.125,glass,'glass');
  for(const dx of [-.20,.20]) for(const y of [.57,1.50]) {
    wall.bar(s+dx,base+y,.33,.62,.038,.157,'#565349','timber');
    wall.bar(s+dx,base+y,.26,.54,.033,.188,colour,'timber');
  }
}

function clipped(poly,axis,limit,sign) {
  const out=[];
  for(let i=0;i<poly.length;i++) {
    const a=poly[i],b=poly[(i+1)%poly.length],da=sign*(a[axis]-limit),db=sign*(b[axis]-limit);
    if(da>=0) out.push(a);
    if((da<0)!==(db<0)) {
      const t=da/(da-db);
      out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
    }
  }
  return out;
}

function rearWings(m,ring,rear) {
  // Clip the original outline at the eaves, then grade each low roof towards
  // the garden. The narrow slots between the two-storey returns stay open.
  const polygon=clipped(ring,1,rear,1);
  const shape=polygon.map(([u,v])=>new Vector2(u,v));
  const h=(u,v)=>Math.max(2.9,5.97-(v-rear)*.41)+Math.max(0,Math.min(1,(u-26)/3))*.91;
  for(const tri of ShapeUtils.triangulateShape(shape,[])) {
    m.face(tri.map(i=>[...polygon[i],h(...polygon[i])]),'#646464','slate');
  }
  for(let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length];
    if(Math.abs(a[1]-rear)<.01 && Math.abs(b[1]-rear)<.01) continue;
    m.face([[...a,-.75],[...b,-.75],[...b,h(...b)],[...a,h(...a)]],'#af8c69','brick');
    const w=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(w<2.3) continue;
    const p=m.side(b,a); // reverse the outer ring so the window faces the garden
    const count=Math.max(1,Math.floor(w/2.8));
    for(let k=0;k<count;k++) sash(m,p,p.width*(k+.5)/count,.83,.89,1.20,false);
  }
}

export function drawIffleyBusStopTerrace(art,record) {
  const f=frontage(record);
  if(!f) return;
  const m=frame(art,f), run=f.length, rear=8.55;
  const bounds=[0,5.68,11.22,16.87,22.52,28.16,33.55,38.91].map(u=>u/38.91*run);
  const bricks=['#a75f48','#aa654e','#a05d47','#ac694f','#a15d45','#c4cec1','#d7d1b9'];
  const fills=['#c29e77','#c7a27b','#cdab84','#c49d76'];
  const gardenLevels=[-.87,-.51,-.46,-.40,.06,.18,.11];
  const thresholds=[-.06,.025,.075,.11,.21,.39,.28];
  const doors=['#4a4941','#6a574e','#424d4a','#51554e','#514a42','#536363','#786c5b'];
  const local=f.ring.map(([x,z])=>[(x-f.near[0])*f.ux+(z-f.near[1])*f.uz,(x-f.near[0])*f.uz-(z-f.near[1])*f.ux]);
  // Canonical winding also places the rear casements on the exterior when a
  // new OSM export rotates or reverses this ring.
  if(!ShapeUtils.isClockWise(local.map(p=>new Vector2(...p)))) local.reverse();
  rearWings(m,local,rear);
  for(let i=0;i<7;i++) {
    const lo=bounds[i],hi=bounds[i+1],w=hi-lo,low=i===4,pale=i>4;
    const eave=low?6.37:pale?9.32:9.04, ridge=low?8.49:pale?11.16:11.08;
    const wall=low?1.58:pale?1.04:1.02, ridgeV=5.08;
    const grade=gardenLevels[i], threshold=thresholds[i], material=pale?'plain':'brick';
    const front=m.side([lo,wall],[hi,wall]);
    const tint=bricks[i], roofTint=i%2===1?'#64676a':slate;
    m.face([[lo,wall,-1.15],[hi,wall,-1.15],[hi,wall,eave],[lo,wall,eave]],tint,material);
    m.face([[lo,rear,-.75],[hi,rear,-.75],[hi,rear,eave-.33],[lo,rear,eave-.33]],tint,material);
    for(const u of [lo,hi]) {
      // Only changes of eaves or setback expose a flank.
      if(u===lo && ![0,4,5].includes(i) || u===hi && ![3,4,6].includes(i)) continue;
      // Inset shared gables very slightly to avoid coplanar party-wall faces.
      const x=u+(u===lo?.008:-.008);
      m.face([[x,wall,-.75],[x,rear,-.75],[x,rear,eave-.33],[x,ridgeV,ridge],[x,wall,eave]],tint,material);
    }
    m.face([[lo,wall-.12,eave],[hi,wall-.12,eave],[hi,ridgeV,ridge],[lo,ridgeV,ridge]],roofTint,'slate');
    m.face([[lo,ridgeV,ridge],[hi,ridgeV,ridge],[hi,rear,eave-.33],[lo,rear,eave-.33]],'#575d60','slate');
    m.box((lo+hi)/2,ridgeV,ridge+.036,w,.15,.085,'#706d65');
    m.box((lo+hi)/2,wall-.035,eave-.038,w+.02,.17,.13,iron);
    m.box((lo+hi)/2,wall-.014,grade+.20,w,.09,.46,pale?'#a2a396':'#8c7461',material);

    const leftDoor=[0,2,4,6].includes(i),bay=lo+w*(leftDoor?.64:.36),entry=w*(leftDoor?.175:.825);
    door(front,entry,threshold,doors[i]);
    const count=Math.max(1,Math.ceil((threshold-grade)/.205)),going=(wall-.08)/count;
    for(let tread=0;tread<count;tread++) {
      const h=threshold+(grade-threshold)*(1-(tread+1)/count);
      m.box(lo+entry,.08+going*(tread+.5),(h+grade-.18)/2,1.14,going+.002,h-grade+.18,'#9e9d8f');
    }
    if(i<4) {
      // A buff brick panel fills the area between the red party piers. Thin
      // horizontal brick courses tie the arches together at their springing.
      front.bar(w/2,6.01,w-.72,5.49,.036,.016,fills[i],'brick');
      for(const lvl of [3.24,6.04,8.67]) front.bar(w/2,lvl,w,.115,.064,.059,'#a46a52','brick');
      for(const lvl of [3.81,6.64]) for(const s of [w*.29,w*.71]) sash(m,front,s,lvl,.96,1.62,true);
    } else if(low) {
      for(const s of [w*.27,w*.72]) sash(m,front,s,3.81,.98,1.44,true);
    } else {
      for(const s of [w*.27,w*.72]) sash(m,front,s,6.78,1.05,1.60,false);
      if(i===5) {
        cantedBay(m,bay,wall,3.42,2.34,2.85,paint,'#c1cbbd');
        sash(m,front,entry,3.91,.87,1.51,false);
      } else for(const s of [w*.27,w*.72]) sash(m,front,s,3.91,1.04,1.60,false);
    }
    cantedBay(m,bay,wall,grade-.09,(low?2.85:3.04)-grade,low?2.82:3.14,i%3===0?butter:paint,pale?tint:i%3===0?butter:paint);
    if(i===0 || i===3 || i===5) {
      // Small planted pockets in the foreplots stop short of the public walk.
      const soil=grade+.04;
      m.box(bay,-.43,soil-.085,2.62,.68,.17,'#735e4b');
      m.box(bay,-.72,soil+.018,2.69,.11,.14,'#a39478','brick');
      for(let j=0;j<5;j++) {
        const u=bay-1.05+j*.50, h=.27+.08*Math.cos(i+j);
        art.add('crown',...m.point(u,-.44+.07*Math.sin(i+j),soil+h*.62),.36,h,.32,
          ['#687d50','#536b46','#718454'][(i+j)%3],[.07*j,.84*j,0]);
      }
    }
    if(i%2===0) front.bar(w-.12,eave/2-.10,.083,eave-.20,.081,.088,iron);
  }

  // Two stacks rise above the ridge on the DSM at u=11 and 28 metres.
  for(const [u,top] of [[bounds[2],12.84],[bounds[5],12.22]]) {
    m.box(u,5.07,(10.6+top)/2,.58,1.38,top-10.6,'#995f4c','brick');
    m.box(u,5.07,top-.045,.69,1.48,.16,'#94705a','brick');
    for(const v of [4.62,5.07,5.52]) {
      art.add('round',...m.point(u,v,top+.23),.125,.42,.125,'#a67051');
      art.add('round',...m.point(u,v,top+.44),.144,.07,.144,'#aa7757');
    }
  }
}
