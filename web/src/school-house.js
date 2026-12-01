// Blomfield's School House, 1893–95. Model metres follow OSM way 130878031.
// Historic England 1369343 identifies its mullioned windows, gabled roof, clock
// cupola and projecting stair turret. The school's 125th-anniversary archival
// photograph shows the gable and alternating attic dormers facing the bridges.
// https://historicengland.org.uk/listing/the-list/list-entry/1369343
// https://www.mcsoxford.org/wp-content/uploads/2019/08/MCS-News-WEB.pdf#page=6
// Cowley Place's three gables and the dressed chimney shafts are visible here:
// https://www.geograph.org.uk/photo/3967243
// https://www.geograph.org.uk/photo/3967256
// Roof profiles use the Environment Agency's 2020 SP50nw 1 m LZ/FZ DSM above
// the median DTM foundation. Slender finials, mouldings and sheltered roofs
// below the 1 m survey resolution are simplified.
import * as THREE from 'three';
import {ringOf} from './geom.js';
import {drawJuniorSchoolStreet} from './junior-school.js';
import {drawJuniorSchoolOriel} from './junior-school-oriel.js';

export const SCHOOL_HOUSE_ID='w130878031';
// U runs SE, from School Field toward Cowley Place. V runs NE along the river.
const ux=.72083289,uz=.69310890;
const pos=(u,y,v)=>[-24.6+u*ux+v*uz,y,1.7+u*uz-v*ux];
const local=([x,z])=>[(x+24.6)*ux+(z-1.7)*uz,(x+24.6)*uz-(z-1.7)*ux];
const stone='#cbbda2',trim='#ded0b3',shade='#aa9c83',slate='#656c6c',lead='#777c77';
const glass='#5d7177',iron='#454c49';

function clip(poly,k,n,sign) {
  if(!poly.length)return poly;
  const out=[];let a=poly.at(-1),da=sign*(a[k]-n);
  for(const b of poly) {
    const db=sign*(b[k]-n);
    if((db>0)!==(da>0)) {
      const t=da/(da-db);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
    if(db>=0)out.push(b);
    a=b;da=db;
  }
  return out;
}

// Cut a roof range to the mapped outline, so returns and angled ends retain
// their real footprint. Only the outside edges of the clipped triangles become
// walls; their internal triangulation never produces spurious dividing walls.
function range(art,triangles,[u0,u1,v0,v1],k,ridge,top,slope,openWall) {
  const walls=new Map(),height=p=>top-Math.abs(p[k]-ridge)*slope;
  const id=p=>p.map(n=>Math.round(n*1000)).join(',');
  for(const tri of triangles) {
    const piece=clip(clip(clip(clip(tri,0,u0,1),0,u1,-1),1,v0,1),1,v1,-1);
    if(piece.length<3)continue;
    for(const sign of [-1,1]) {
      const roof=clip(piece,k,ridge,sign);
      if(roof.length>=3)art.surface(roof.map(([u,v])=>pos(u,height([u,v]),v)),slate,'slate');
    }
    for(let i=0;i<piece.length;i++) {
      const a=piece[i],b=piece[(i+1)%piece.length],aa=id(a),bb=id(b);
      if(aa===bb) continue;
      const key=aa<bb?aa+';'+bb:bb+';'+aa;
      if(walls.has(key))walls.delete(key);else walls.set(key,[a,b]);
    }
  }
  for(const [a,b] of walls.values()) {
    if(openWall && openWall(a) && openWall(b))continue;
    const edge=[b];if((a[k]-ridge)*(b[k]-ridge)<0) {
      const t=(ridge-b[k])/(a[k]-b[k]);edge.push([b[0]+(a[0]-b[0])*t,b[1]+(a[1]-b[1])*t]);
    }
    edge.push(a);
    art.surface([pos(a[0],-.65,a[1]),pos(b[0],-.65,b[1]),
      ...edge.map(([u,v])=>pos(u,height([u,v]),v))],stone,'rubble');
  }
}

function elevation(art,u,v,du,dv,nu,nv) {
  const angle=-Math.atan2(uz*du-ux*dv,ux*du+uz*dv);
  const point=(s,y,n=0)=>pos(u+du*s+nu*n,y,v+dv*s+nv*n);
  const box=(s,y,n,w,h,d,c,mat,yawOffset=0)=>art.box(...point(s,y,n),w,h,d,c,[0,angle+yawOffset,0],mat);
  const face=(pts,c,mat)=>art.surface(pts.map(p=>point(...p)),c,mat);
  const beam=(a,b,w,c)=>art.beam(point(...a),point(...b),w,w,c);
  return {point,box,face,beam};
}

// Fit the fenestration plane to its actual OSM wall. The Cowley Place wall
// drifts nearly forty centimetres across the elevation.
function wallFace(art,start,end,side=1) {
  const du=end[0]-start[0],dv=end[1]-start[1],len=Math.hypot(du,dv);
  return elevation(art,...start,du/len,dv/len,side*dv/len,-side*du/len);
}

function windows(f,s,y,w,h,lights,pediment=false) {
  f.box(s,y,.036,w+.23,h+.22,.175,trim);
  f.box(s,y,.135,w,h,.054,glass,'glass');
  for(let i=1;i<lights;i++)f.box(s+w*(i/lights-.5),y,.188,.095,h+.02,.12,trim);
  f.box(s,y+h*.20,.19,w+.08,.095,.13,trim);
  f.box(s,y-h/2-.05,.13,w+.36,.14,.31,shade);
  if(pediment) {
    const p=[];
    for(let i=0;i<=10;i++) {const a=i*Math.PI/10;p.push([s+Math.cos(a)*(w+.27)/2,y+h/2+.11+Math.sin(a)*.24,.14]);}
    f.face(p,trim);f.box(s,y+h/2+.06,.13,w+.34,.10,.2,shade);
  }
}

function dormer(f,s,arched) {
  const half=.85,foot=9.20,shoulder=10.83,peak=arched?11.29:11.54;
  const front=[[s-half,foot,0],[s+half,foot,0],[s+half,shoulder,0]];
  for(let i=1;i<(arched?8:2);i++) {
    const a=i*Math.PI/(arched?8:2);
    front.push([s+Math.cos(a)*half,shoulder+Math.sin(a)*(peak-shoulder),0]);
  }
  front.push([s-half,shoulder,0]);f.face(front,trim,'masonry');
  for(let i=2;i<front.length-1;i++) {
    const a=front[i],b=front[i+1];
    f.face([[a[0],a[1]+.085,.13],[b[0],b[1]+.085,.13],
      [b[0],b[1]+.085,-2.12],[a[0],a[1]+.085,-2.12]],slate,'slate');
    f.beam([a[0],a[1],.10],[b[0],b[1],.10],.095,lead);
  }
  windows(f,s,10.10,1.12,1.31,2);
}

function stack(art,u,v,y,w,d) {
  const f=elevation(art,u,v,1,0,0,1);
  f.box(0,y-1.2,0,w,2.4,d,stone,'masonry');
  f.box(0,y-.07,0,w+.22,.22,d+.19,trim);
  f.box(0,y+.08,0,w+.32,.11,d+.28,shade);
  for(let i=0;i<3;i++)f.box(w*(i-1)*.277,y+.151,0,w*.18,.045,d*.60,'#544f48');
}

function clock(art) {
  const u=16.07,v=6.19;
  const f=elevation(art,u,v,1,0,0,1);
  f.box(0,13.84,0,1.86,1.66,1.86,stone,'masonry');
  f.box(0,14.80,0,1.95,.25,1.95,trim);
  for(const [du,dv,nu,nv] of [[1,0,0,1],[-1,0,0,-1],[0,1,1,0],[0,-1,-1,0]]) {
    const g=elevation(art,u+.875*nu,v+.875*nv,du,dv,nu,nv);
    g.box(0,15.15,0,1.76,.64,.133,'#72766a','timber');
    const centre=g.point(0,15.17,.088),outside=g.point(0,15.17,.18);
    const normal=new THREE.Vector3(...outside).sub(new THREE.Vector3(...centre)).normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),normal);
    art.add('disc',...centre,.36,.08,.36,'#ded8ba',q);
    g.beam([0,15.17,.145],[-.16,15.28,.145],.032,iron);
    g.beam([0,15.17,.145],[.05,15.43,.145],.026,iron);
  }
  f.box(0,15.51,0,1.96,.12,1.96,lead);
  for(const a of [-.72,.72])for(const b of [-.72,.72])f.box(a,15.96,b,.15,.91,.15,'#b8b5a4');
  art.add('hex',...pos(u,15.91,v),.40,.56,.40,'#494d48');
  art.add('cone',...pos(u,16.57,v),1.39,.48,1.39,lead,[0,.02,0]);
  art.add('crown',...pos(u,16.74,v),.73,.42,.73,lead);
  art.add('cone',...pos(u,17.05,v),.35,.50,.35,lead);
  f.box(0,17.47,0,.051,.61,.051,iron);
}

export function drawSchoolHouse(art,record) {
  if(record?.id!==SCHOOL_HOUSE_ID || !record.r?.[0]?.length)return false;
  const ring=ringOf(record.r[0]).map(local);
  const triangles=THREE.ShapeUtils.triangulateShape(ring.map(([u,v])=>new THREE.Vector2(u,v)),[])
    .map(indices=>indices.map(i=>ring[i]));
  const nearest=(u,v)=>ring.reduce((a,b)=>Math.hypot(b[0]-u,b[1]-v)<Math.hypot(a[0]-u,a[1]-v)?b:a);
  const southCorner=nearest(35.4,3.4), northCorner=nearest(35.8,22.2);
  const du=northCorner[0]-southCorner[0], dv=northCorner[1]-southCorner[1];
  const onStreet=p=>Math.abs((p[0]-southCorner[0])*dv-(p[1]-southCorner[1])*du)<.001;
  range(art,triangles,[-1,17.97,-.3,6.66],1,3.65,13.03,.86); // projecting river gable
  range(art,triangles,[17.75,32.87,1.55,9.68],1,6.18,13.12,.83);
  range(art,triangles,[10.56,19.88,4.15,30.0],0,15.65,13.81,.80); // dormered river range
  range(art,triangles,[3.87,25.66,26.5,33.0],1,29.43,13.40,.93);
  range(art,triangles,[19.63,25.57,19.14,29.5],0,22.67,12.6,.90);
  // The perforated street wall and three cross-gables are drawn on this exact edge below.
  range(art,triangles,[29.06,36.0,3.25,22.37],0,32.87,12.39,1.07,onStreet);
  range(art,triangles,[18.35,24.25,9.65,19.43],0,21.00,4.13,.13);
  range(art,triangles,[24.15,30.10,17.80,19.65],1,18.88,6.47,.78);
  range(art,triangles,[3.72,8.84,6.48,10.22],0,6.32,10.32,.11); // stair turret

  const river=wallFace(art,nearest(10.6,6.6),nearest(10.6,26.6),-1);
  for(let k=0;k<5;k++) {
    const s=2.15+3.83*k;
    windows(river,s,2.30,2.14,1.96,3,true);windows(river,s,6.24,1.37,1.68,2);
    dormer(river,s,k%2===1);
  }
  river.box(9.94,8.93,.04,19.88,.17,.26,trim);
  const riverEnd=wallFace(art,nearest(0,0),nearest(.3,6.4),-1);
  for(const y of [2.25,6.0,9.58])windows(riverEnd,3.31,y,2.92,2.08,4);
  for(const [s,y] of [[.04,9.90],[6.39,10.67]])riverEnd.beam([s,y,.04],[3.65,13.09,.04],.14,trim);
  const endBay=wallFace(art,nearest(4.3,26.6),nearest(4.0,32.7),-1);
  for(const y of [2.22,5.94,9.45])windows(endBay,3.10,y,2.36,1.86,3);

  const street=wallFace(art,southCorner,northCorner);
  const gableEnd=wallFace(art,northCorner,nearest(29.1,22.3));
  const setBackWing=wallFace(art,nearest(25,19.3),nearest(25.5,32));
  const length=Math.hypot(du,dv);
  const ridgeDistance=s=>(southCorner[0]+du*s/length-32.87)*length/dv;
  drawJuniorSchoolStreet(street,gableEnd,setBackWing,length,ridgeDistance);
  const south=wallFace(art,nearest(0,0),nearest(17.8,0)),north=wallFace(art,nearest(4,32.7),nearest(25.5,32),-1);
  for(const s of [2.13,6.20,10.25,14.30])for(const y of [2.2,5.9,9.10])windows(south,s,y,1.82,1.91,3,y===2.2);
  for(const s of [2.13,6.20,9.90])for(const y of [2.2,5.9])windows(north,s,y,1.82,1.91,3,y===2.2);
  drawJuniorSchoolOriel(north);
  const step=wallFace(art,nearest(17.9,2.3),nearest(31.6,1.7));
  for(const s of [2.12,6.07,10.12])for(const y of [2.19,6.15,9.36])windows(step,s,y,1.67,1.73,3);

  // The five mapped sides of the projecting staircase bay.
  const turret=[[3.8,6.6],[3.9,8.8],[5.1,10.1],[7.8,10],[8.8,8.6],[8.8,6.5]].map(([u,v])=>nearest(u,v));
  for(let i=1;i<turret.length;i++) {
    const a=turret[i-1],b=turret[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const f=wallFace(art,a,b,-1);
    for(const y of [3.0,6.58,8.94])windows(f,l/2,y,Math.min(l*.6,1.08),1.27,2);
    f.box(l/2,9.91,0,l+.09,.18,.23,trim);
  }
  stack(art,29.17,6.21,15.27,1.48,.85);stack(art,13.67,29.45,15.36,1.74,.82);
  stack(art,20.63,19.98,15.35,1.12,.83);
  clock(art);
  return true;
}
