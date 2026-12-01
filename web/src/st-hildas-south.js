// South Building (the former Cowley Grange), OpenStreetMap relation 12604937.
// See data/st-hildas-south.md for the roof survey and lawn elevation references.
import {ShapeUtils, Vector2} from 'three';
import {ringArea,ringOf} from './geom.js';

const origin=[-100.4,207.4], axis=Math.SQRT1_2;
const stone='#b29d74', dress='#d2c09a', band='#b9aa89', plinth='#97896f';
const tile='#765349', ridge='#806054', glass='#63736f', sash='#c8bea3';
const at=(u,y,v)=>[origin[0]+(u+v)*axis,y,origin[1]+(v-u)*axis];
const local=([x,z])=>[((x-origin[0])-(z-origin[1]))*axis,((x-origin[0])+(z-origin[1]))*axis];

// The principal roof runs NE. Two cross ridges cap the older villa at its
// lawn end. A low flat service range and the lower transverse wing have
// independent eaves; interpolating their heights would turn the steps into ramps.
function section(u,v) {
  if(u>30.62 && v<2.65) return 'service';
  if(u>32.48 && v>10.55) return 'return';
  if(u<30.62 && v>15.95) return 'bay';
  return 'villa';
}
function profile(value,points) {
  for(let i=1;i<points.length;i++) if(value<points[i][0]) {
    const [x,y]=points[i-1], [xx,yy]=points[i];
    return y+(yy-y)*Math.max(0,(value-x)/(xx-x));
  }
  return points.at(-1)[1];
}
const longRoof=[[0,8.8],[2.65,10.0],[6.65,13.55],[10.55,9.05],[13.55,12.0],[14.9,12.6],[15.95,10.2]];
const wingRoof=[[32.45,7.65],[36.72,11.45],[40.65,8.0],[43.3,9.7],[45.0,8.68]];
function roofHeight(u,v,zone) {
  if(zone==='service') return 4.04;
  if(zone==='return') return profile(u,wingRoof);
  if(zone==='bay') return Math.max(7.8,10.2-(v-15.95)*.99);
  const endGables=Math.max(13.55-.92*Math.abs(u-4.15),13.3-.91*Math.abs(u-9.9));
  // Terminate the long ridge behind the original villa. Its lawn front
  // has three wall gables under a transverse ridge, not a large end gable.
  const approach=Math.max(0,Math.min(1,u/6.65));
  const centralDip=profile(u,[[16,0],[23,1.05],[28,1.02],[32,0]])*Math.max(0,1-Math.abs((v-6.65)/4));
  const longitudinal=8.68+(profile(v,longRoof)-8.68)*approach-centralDip;
  return Math.max(longitudinal,endGables);
}

function clip(points,side,limit,sign) {
  const out=[];
  for(let i=0;i<points.length;i++) {
    const a=points[i], b=points[(i+1)%points.length];
    const av=(a[side]-limit)*sign, bv=(b[side]-limit)*sign;
    if(av>=0) out.push(a);
    if((av<0)!==(bv<0)) {
      const f=av/(av-bv);
      out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);
    }
  }
  return out;
}

function drawRoofs(art,ring) {
  // Intersect each roof plane with the actual mapped footprint, including
  // the recessed corners between the main range, Sacher Wing and the dining wing.
  const triangles=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(...p)),[]);
  const us=[-1,0,1,4.15,6.65,7.28,9.9,13.4,16,23,28,30.62,32,32.48,36.72,40.65,43.3,56];
  const vs=[-5,0,2.65,6.65,10.55,13.55,14.9,15.95,18.38,30];
  for(const tri of triangles) for(let i=1;i<us.length;i++) {
    let strip=clip(tri.map(k=>ring[k]),0,us[i-1],1);
    strip=clip(strip,0,us[i],-1);
    if(strip.length<3) continue;
    for(let j=1;j<vs.length;j++) {
      let part=clip(strip,1,vs[j-1],1);
      part=clip(part,1,vs[j],-1);
      if(part.length<3) continue;
      const zone=section((us[i-1]+us[i])/2,(vs[j-1]+vs[j])/2);
      art.surface(part.map(([u,v])=>at(u,roofHeight(u,v,zone),v)),zone==='service'?'#787972':tile,
        zone==='service'?'plain':'slate');
    }
  }
  for(const [u0,u1,v] of [[30.62,54.7,2.65],[32.48,39.9,10.55]]) {
    for(let u=u0;u<u1;u+=.9) {
      const end=Math.min(u+.9,u1);
      const side=(x,d)=>at(x,roofHeight(x,v,section((u+end)/2,v+d)),v);
      art.surface([side(u,-.02),side(end,-.02),side(end,.02),side(u,.02)],stone,'rubble');
    }
  }
}

function elevation(art,a,b,exterior) {
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const du=(b[0]-a[0])/len,dv=(b[1]-a[1])/len;
  const point=(s,h,p=0)=>at(a[0]+s*du+p*exterior[0],h,a[1]+s*dv+p*exterior[1]);
  const start=point(0,0), end=point(1,0);
  const rot=[0,-Math.atan2(end[2]-start[2],end[0]-start[0]),0];
  function slab(s,h,p,w,height,d,color,material='plain') {
    art.box(...point(s,h,p),w,height,d,color,rot,material);
  }
  function window(s,h,w,height,panes=2,offset=0) {
    slab(s,h,offset+.035,w+.19,height+.20,.12,dress);
    slab(s,h,offset+.106,w,height,.064,glass,'glass');
    for(let j=1;j<panes;j++) slab(s-w/2+w*j/panes,h,offset+.155,.075,height,.07,sash);
    slab(s,h+height*.10,offset+.155,w,.067,.07,sash);
    slab(s,h-height/2-.09,offset+.12,w+.30,.12,.25,band);
  }
  return {point,slab,window,len};
}

function drawLawnFront(art) {
  // The paired two-storey stone bays sit within the front edge of the OSM
  // footprint. The wall behind them is recessed by just under a metre.
  const face=elevation(art,[.94,0],[.94,13.29],[-1,0]);
  const attic=elevation(art,[.06,0],[.06,13.29],[-1,0]);
  for(const v of [2.5,6.6,10.7]) {
    const tip=attic.point(v,11.72,.08), l=attic.point(v-1.76,8.68,.08), r=attic.point(v+1.76,8.68,.08);
    art.surface([l,r,tip],stone,'rubble');
    for(const corner of [l,r]) {
      art.surface([corner,tip,at(3.94,12.9,v)],tile,'slate');
      art.beam(corner,tip,.13,.14,dress);
    }
    attic.window(v,9.16,1.42,1.61);
    art.add('round',...attic.point(v,11.84,.04),.095,.22,.095,band);
  }
  for(const v of [2.62,10.49]) {
    const outline=[[.97,v-2.52],[.44,v-2.52],[.025,v-1.58],[.025,v+1.58],[.44,v+2.52],[.97,v+2.52]];
    for(let j=1;j<outline.length;j++) {
      const a=outline[j-1],b=outline[j],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const edge=elevation(art,a,b,[-(b[1]-a[1])/length,(b[0]-a[0])/length]);
      art.surface([edge.point(0,-.44),edge.point(length,-.44),edge.point(length,7.82),edge.point(0,7.82)],stone,'rubble');
      if(length>.6) for(const y of [2.00,5.77]) edge.window(length/2,y,length-.24,2.3,length>2?3:1);
      for(const y of [.28,3.60,7.26,7.68]) edge.slab(length/2,y,.07,length+.055,.14,.19,band);
      const count=Math.max(1,Math.round(length/.69));
      for(let n=0;n<count;n++) edge.slab((n+.5)*length/count,7.98,.02,.32,.40,.18,dress);
    }
    art.surface(outline.map(([u,w])=>at(u,7.75,w)),'#857f6b');
  }
  for(const y of [2.12,5.83]) face.window(6.56,y,1.75,2.18);
}

// The veranda faces the croquet lawn on the short return, with four open
// arches, slim posts and a shallow railed balcony above.
function veranda(art) {
  const e=elevation(art,[.88,13.20],[7.15,13.20],[0,1]);
  const w=e.len/4;
  for(let i=0;i<=4;i++) {
    e.slab(i*w,1.61,0,.16,3.25,.17,dress);
    e.slab(i*w,.24,0,.28,.48,.28,band);
    e.slab(i*w,2.89,0,.29,.22,.23,dress);
    e.slab(i*w,4.02,0,.11,.56,.11,dress);
  }
  for(let i=0;i<4;i++) {
    for(let n=0;n<8;n++) {
      const a=n*Math.PI/8,b=(n+1)*Math.PI/8;
      const s=(angle)=>i*w+w*.5*(1-Math.cos(angle));
      const p=angle=>e.point(s(angle),2.79+.64*Math.sin(angle),.05);
      art.surface([p(a),p(b),e.point(s(b),3.55,.05),e.point(s(a),3.55,.05)],dress);
    }
    for(let n=1;n<4;n++) e.slab((i+n/4)*w,4.02,0,.047,.43,.047,dress);
  }
  e.slab(e.len/2,3.60,-.46,e.len+.22,.22,1.30,band);
  e.slab(e.len/2,4.26,0,e.len+.18,.08,.11,dress);
}

function wallDormer(art,e,s,w,base,peak,depth) {
  const left=e.point(s-w/2,base,.14), right=e.point(s+w/2,base,.14), top=e.point(s,peak,.14);
  art.surface([left,right,top],stone,'rubble');
  for(const corner of [left,right]) {
    art.surface([corner,top,e.point(s,peak+.15,-depth)],tile,'slate');
    art.beam(corner,top,.095,.11,dress);
  }
  e.window(s,base+.27,Math.min(1.52,w*.56),1.49,2,.16);
}

export function drawStHildasSouth(art,record) {
  if(record.id!=='r12604937') return false;
  const points=ringOf(record.r[0]).map(local);
  if(ringArea(points)<0) points.reverse();
  const start=points.reduce((best,p,i)=>Math.hypot(...p)<Math.hypot(...points[best])?i:best,0);
  const ring=points.slice(start).concat(points.slice(0,start));
  drawRoofs(art,ring);
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const lawnFront=Math.abs(a[0])<.12 && Math.abs(b[0])<.12;
    const verandaSide=Math.max(a[0],b[0])<7.4 && Math.abs(a[1]-13.25)<.17 && Math.abs(b[1]-13.25)<.17;
    const offset=lawnFront?.94:0;
    const along=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    const segments=Math.ceil(len/.85);
    for(let k=0;k<segments;k++) {
      const [u,v]=along(k/segments), [uu,vv]=along((k+1)/segments), zone=section((u+uu)/2,(v+vv)/2);
      const low=verandaSide?3.56:-.65;
      art.surface([at(u+offset,low,v),at(uu+offset,low,vv),at(uu+offset,roofHeight(uu,vv,zone),vv),
        at(u+offset,roofHeight(u,v,zone),v)],stone,'rubble');
      if(verandaSide) art.surface([at(u,-.65,v-.93),at(uu,-.65,vv-.93),at(uu,3.56,vv-.93),at(u,3.56,v-.93)],stone,'rubble');
    }
  }
  drawLawnFront(art);
  const lawn=elevation(art,[7.28,15.92],[32.51,15.92],[0,1]);
  lawn.slab(lawn.len/2,3.55,.06,lawn.len,.13,.19,band);
  for(const u of [9.4,13.45,17.6,21.68,25.78,29.88]) {
    const s=u-7.28;
    wallDormer(art,lawn,s,3.32,9.76,12.35,2.05);
    if(u>15 && u<20.7) continue; // Glazing follows the projecting bay below.
    for(const y of [1.93,5.62]) lawn.window(s,y,2.10,2.07,3);
  }
  // The central canted projection in the garden face has its own stone mullions.
  const oriel=[[14.71,15.98],[14.85,17.96],[16.19,19.45],[19.37,19.52],[20.58,17.89],[20.65,15.98]];
  for(let i=1;i<oriel.length;i++) {
    const a=oriel[i-1],b=oriel[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const f=elevation(art,a,b,[-(b[1]-a[1])/l,(b[0]-a[0])/l]);
    for(const y of [2,5.6]) f.window(l/2,y,l-.30,2.08,l>2.4?3:2);
    f.slab(l/2,3.58,.065,l,.13,.17,band);
  }
  // Slender downpipes mark the joints between bays on the long lawn elevation.
  for(const s of [.4,8.1,16.9,24.7]) lawn.slab(s,4.56,.13,.09,8.90,.10,'#655e4c');
  const terrace=elevation(art,[.98,12.30],[7.16,12.30],[0,1]);
  const lawnGable=elevation(art,[.15,13.30],[7.25,13.25],[0,1]);
  lawnGable.window(3.70,9.70,2.85,2.05,3);
  lawnGable.window(3.70,5.73,1.42,1.93);
  lawnGable.slab(3.52,8.15,.04,7.0,.10,.14,band);
  terrace.slab(3.1,1.47,.04,1.57,2.94,.12,'#705d43','timber');
  veranda(art);

  const returnWest=elevation(art,[32.54,15.87],[32.54,28.68],[-1,0]);
  for(const s of [2.1,6.45,10.63]) {
    returnWest.window(s,2.15,2.10,2.25,3);
    returnWest.window(s,5.68,2.13,1.98,3);
    if(s>4) wallDormer(art,returnWest,s,3.35,7.47,9.62,1.65);
  }
  const returnEnd=elevation(art,[32.55,28.69],[44.95,28.69],[0,1]);
  for(const s of [2.0,5.85,9.95]) for(const y of [2.03,5.72]) returnEnd.window(s,y,2.05,2.10,3);
  const north=elevation(art,[.2,.00],[30.45,.00],[0,-1]);
  for(let s=2.1;s<north.len-1;s+=4.0) for(const y of [2.02,5.82]) north.window(s,y,1.80,2.12);
  const service=elevation(art,[31.01,-4.31],[54.32,-4.44],[0,-1]);
  for(let s=2.2;s<service.len-1;s+=4.4) service.window(s,2.18,2.12,1.36);
  const shortEnd=elevation(art,[54.88,3.0],[54.88,8.43],[1,0]);
  for(const y of [2.04,5.83,9.60]) shortEnd.window(2.64,y,1.95,1.98);

  // Chimneys visible above the villa range, from the 2018 lawn photograph.
  for(const [u,v,h,pots] of [[4.05,10.65,15.3,2],[7.15,5.1,14.85,3],[16.2,4.2,14.1,2],[39.6,7.55,14.2,2]]) {
    const start=roofHeight(u,v,'villa')-.60;
    const face=elevation(art,[u-.55,v],[u+.55,v],[0,1]);
    face.slab(.55,(h+start)/2,0,1.10,h-start,.69,stone,'rubble');
    face.slab(.55,h-.19,0,1.28,.22,.87,band);
    for(let i=0;i<pots;i++) {
      const s=(i+.5)*1.10/pots;
      art.add('round',...face.point(s,h+.21),.105,.45,.105,ridge);
    }
  }
  return true;
}
