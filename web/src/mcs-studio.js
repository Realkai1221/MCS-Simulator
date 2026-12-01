// Original Field's 2011 rooftop sports Studio, between the main Sports Hall
// and Michael Peagram Building. The recessed translucent hall, five coloured
// activity windows, white column line and green copper overhang follow the
// architect's description and Quintin Lake's commissioned exterior photographs.
// https://originalfield.com/our-projects/magdalen-college-school-sports-hall/
// https://blog.quintinlake.com/2012/09/13/sports-hall-at-magdalen-college-school-by-original-field-of-architecture/
// Walters & Cohen, 21/03158/FUL, design & access statement pp. 13–14 shows
// the return beside the glazed link. The adjoining link is a separate model.
// https://docs.planning.org.uk/20211122/8/R2M6TCMFIRD00/81jg3lww81yvzjl1.pdf#page=13
// OSM 940696210, EA SP50nw 2020 surface/terrain surveys, 2014 EA roof aerial.
// The 11 m and 6.6–7.8 m roof levels are measured. Panel widths, the recessed
// arcade depth, sign lettering and rooflight detail are visual approximations.
import * as THREE from 'three';
import {ringOf} from './geom.js';

export const MCS_STUDIO_ID='w940696210';
const ux=.47106758,uz=.88209713;
const pos=(u,y,v)=>[.6+u*ux-v*uz,y,178.7+u*uz+v*ux];
const local=([x,z])=>[(x-.6)*ux+(z-178.7)*uz,-(x-.6)*uz+(z-178.7)*ux];
const angle=-Math.atan2(uz,ux),groundBrick='#9e7969',copper='#5f968d',seam='#548980';
const white='#d9d6c8',frame='#485355',panel='#aeb6b4',zinc='#828b88';
const columnU=[2.53,5.95,9.37,12.79,16.21,19.63];
const towerHeight=u=>11.01+.17*Math.abs(u-12)/10;
const lowerHeight=(_,v)=>6.57+.27*(v-11.52);

function clip(poly,axis,value,keepAbove) {
  if(!poly.length)return [];
  const inside=p=>(p[axis]-value)*(keepAbove?1:-1);
  const out=[];let a=poly.at(-1),da=inside(a);
  for(const b of poly) {
    const db=inside(b);
    if((da>0)!==(db>0)) {
      const f=da/(da-db);out.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]);
    }
    if(db>=0)out.push(b);a=b;da=db;
  }
  return out;
}

const planOf=record=>ringOf(record.r[0]).map(local);
function groundShapes(plan) {
  return [clip(clip(plan,0,2.37,true),1,2.60,true),clip(clip(plan,0,2.37,false),1,9.76,true)];
}
function pad(u) {
  return [[u-.19,.14],[u+.19,.14],[u+.19,.53],[u-.19,.53]];
}
export function studioGroundPolygons(record) {
  if(record?.id!==MCS_STUDIO_ID || !record.r?.[0]?.length)return [];
  return [...groundShapes(planOf(record)),...columnU.map(pad)].filter(p=>p.length>=3)
    .map(p=>[p.map(([u,v])=>{const [x,,z]=pos(u,0,v);return [x,z];})]);
}

function slab(art,ring,bottom,height,side,top,material='plain') {
  if(ring.length<3)return;
  const upper=ring.map(([u,v])=>pos(u,height(u,v),v)),lower=ring.map(([u,v])=>pos(u,bottom,v));
  for(let i=0;i<ring.length;i++) {
    const j=(i+1)%ring.length;art.surface([lower[i],lower[j],upper[j],upper[i]],side,material);
  }
  const triangles=THREE.ShapeUtils.triangulateShape(ring.map(([u,v])=>new THREE.Vector2(u,v)),[]);
  for(const indices of triangles) art.surface(indices.map(i=>upper[i]),top);
  if(bottom>0)for(const t of triangles)art.surface(t.map(i=>lower[i]),white);
}

function box(art,u,y,v,w,h,d,c,mat) { art.box(...pos(u,y,v),w,h,d,c,[0,angle,0],mat); }
// Both street-side facades share their panel and light details. On the short
// elevation S increases along V, on the long elevation it increases along U.
function facade(art,fixed,short) {
  const point=(s,y,n=0)=>short?pos(fixed-n,y,s):pos(s,y,fixed-n);
  const bar=(s,y,n,w,h,d,c,mat)=>art.box(...point(s,y,n),w,h,d,c,[0,short?angle-Math.PI/2:angle,0],mat);
  const stroke=(a,b,width,c)=>art.beam(point(...a),point(...b),width,width,c);
  return {bar,stroke};
}
function light(f,s,y,w,h,colour,split=false) {
  f.bar(s,y,.075,w+.14,h+.14,.145,frame);
  f.bar(s,y,.158,w-.06,h-.06,.067,colour,'glass');
  if(split)f.bar(s,y-.10,.199,w,.07,.065,frame);
}
function activity(f,s,y,colour) {
  // Coloured spandrel glass is strongly pigmented even in overcast daylight.
  f.bar(s,y,.095,.68,.76,.16,frame);
  f.bar(s,y,.185,.53,.61,.046,colour);
  f.bar(s,y-.205,.212,.50,.031,.012,'#929a91');
}
function translucent(f,start,end,lo,hi) {
  f.bar((start+end)/2,(lo+hi)/2,.042,end-start,hi-lo,.060,'#b7c6c7');
  for(let s=start+.17,i=0;s<end;s+=.24,i++) {
    f.bar(s,(lo+hi)/2,.080,.025,hi-lo,.021,i%4?'#a4b6b9':'#819398');
  }
  for(const y of [lo+.05,lo+(hi-lo)*.5,hi-.04])f.bar((start+end)/2,y,.092,end-start,.052,.050,'#859398');
}
function copperSeams(f,start,end,lo,hi) {
  for(let s=start+.20;s<end-.06;s+=.56)f.bar(s,(lo+hi)/2,.042,.031,hi-lo,.040,seam);
}

// The brick courtyard return carries a small burgundy MCS SPORT wordmark.
function wordmark(f) {
  const glyphs={M:[[0,0,0,1],[0,1,.5,.45],[.5,.45,1,1],[1,1,1,0]],
    C:[[1,1,0,1],[0,1,0,0],[0,0,1,0]],S:[[1,1,0,1],[0,1,0,.5],[0,.5,1,.5],[1,.5,1,0],[1,0,0,0]],
    P:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[1,.5,0,.5]],O:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0]],
    R:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[1,.5,0,.5],[.35,.5,1,0]],T:[[0,1,1,1],[.5,1,.5,0]]};
  let s=4.20;
  for(const char of 'MCS SPORT') {
    for(const [a,b,c,d] of glyphs[char]||[])f.stroke([s+a*.19,2.47+b*.235,.122],[s+c*.19,2.47+d*.235,.122],.029,'#7e4140');
    s+=char===' '?.16:.26;
  }
}

export function drawMcsStudio(art,record) {
  if(record?.id!==MCS_STUDIO_ID || !record.r?.[0]?.length)return false;
  const plan=planOf(record),body=groundShapes(plan),high=clip(clip(plan,0,2.21,true),1,11.52,false);
  for(const base of body)slab(art,base,-.43,()=>3.02,groundBrick,'#9b9283','brick');
  slab(art,clip(plan,1,11.52,true),3.00,lowerHeight,'#a8a59b','#888f8e');
  slab(art,clip(clip(plan,0,2.21,false),1,9.76,true),3.00,()=>7.76,'#a7afa9',zinc);
  for(const base of body)slab(art,clip(base,1,11.52,false),3.01,()=>7.10,'#b6c3c2',panel);
  slab(art,high,7.04,()=>9.73,panel,panel);
  slab(art,high,9.72,towerHeight,copper,zinc);
  // Wrap the copper at the far end of the arcade, including the step where
  // the public roof outline meets the other hall.
  for(let i=0;i<high.length;i++) {
    const a=high[i],b=high[(i+1)%high.length];
    if(Math.min(a[0],b[0])<21.5)continue;
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.01)continue;
    const n=[(b[1]-a[1])*.02/len,-(b[0]-a[0])*.02/len];
    art.surface([[a,7.045],[b,7.045],[b,9.75],[a,9.75]]
      .map(([p,y])=>pos(p[0]+n[0],y,p[1]+n[1])),copper);
  }
  const front=facade(art,2.365,true),frontTop=facade(art,2.207,true),side=facade(art,2.60,false),upper=facade(art,-.005,false);
  for(const u of columnU) {
    box(art,u,3.545,.335,.38,7.09,.39,white);
    box(art,u,.055,.335,.45,.11,.45,'#b0aaa1');
  }
  translucent(front,2.6,9.50,3.02,7.08);
  translucent(side,2.36,21.70,3.02,7.07);
  for(const [s,y,c] of [[3.29,5.85,'#d8764e'],[4.97,4.76,'#e2b748'],[6.42,4.89,'#e1c76a'],
    [7.75,5.85,'#cb5845']])activity(front,s,y,c);
  for(const [s,y,c] of [[4.7,5.58,'#d8b865'],[7.15,6.10,'#d77551'],[10.72,5.28,'#d1aa57'],
    [13.15,5.80,'#bd6253'],[16.2,4.92,'#cb7658'],[19.05,5.68,'#ccad6b']])activity(side,s,y,c);
  for(const s of [4.56,6.81,9.06,11.31,13.56,15.81,18.06,20.31])light(side,s,1.87,.46,.42,'#879199');
  front.bar(5.67,1.49,.043,4.57,1.09,.10,'#c1bbad');
  for(let i=0;i<4;i++)light(front,4.03+i*1.09,1.49,.97,.82,'#94a2a3');
  wordmark(front);

  frontTop.bar(3.25,8.37,.034,6.40,2.65,.064,panel);
  light(frontTop,3.41,8.34,2.52,1.38,'#819aa3');
  translucent(frontTop,6.45,8.95,7.09,9.72);light(frontTop,7.91,8.24,.66,.70,'#afc3bd');
  frontTop.bar(10.23,7.65,.046,2.55,4.16,.07,copper);copperSeams(frontTop,9.0,11.49,5.57,10.97);
  copperSeams(frontTop,.04,9.0,9.75,11.08);
  upper.bar(17.04,8.40,.054,9.12,2.72,.095,copper);
  copperSeams(upper,2.24,12.50,9.75,11.04);copperSeams(upper,12.52,21.64,7.07,11.04);
  for(const s of [3.48,5.29,7.10,8.91,10.72,13.03,15.01,16.98,18.95,20.73])
    light(upper,s,8.47,.61,1.60,'#8199a1',true);

  // Six narrow glazed lights repeat along the 2014 north-up aerial.
  for(const u of [3.90,7.38,9.58,13.03,15.24,18.72]) {
    const y=towerHeight(u);
    box(art,u,y+.055,6.52,.82,.12,1.19,'#9baca8');
    box(art,u,y+.132,6.52,.67,.059,1.01,'#bbcdcc','glass');
  }
  return true;
}
