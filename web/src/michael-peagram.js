// Michael Peagram Building, the dining and art block on Cowley Place.
// Roof planes and rooflights use the 2020 DSM. See data/michael-peagram.md.
import {ShapeUtils,Vector2} from 'three';
import {ringOf} from './geom.js';
import {drawPeagramLink,peagramLinkGroundRing} from './peagram-link.js';

export const PEAGRAM_ID='w256325726';

const stone='#d2c2a1', stoneShadow='#bcaa8b', plinth='#a29279';
const copper='#74a79b', fascia='#538d81', standingSeam='#97b8a9';
const glass='#728f97', frame='#3e5356', timber='#94775a';
const courtColumns=[1.2,6.7,12.2,17.7,23.2,28.7,34.2];
const glassLine=2.15;

export function fitsPeagram(record) {
  if(record.id!==PEAGRAM_ID || record.r.length!==1 || record.r[0].length!==22) return false;
  const ring=ringOf(record.r[0]);
  return ring.some(([x,z])=>Math.hypot(x+25.3,z-149.9)<1.5)
    && ring.some(([x,z])=>Math.hypot(x+6.5,z-182.5)<1.5);
}

function buildingAxes(record) {
  const outline=ringOf(record.r[0]);
  const first=outline.findIndex(([x,z])=>Math.hypot(x+25.3,z-149.9)<1.5);
  const next=outline[(first+1)%outline.length];
  const step=Math.hypot(next[0]+6.5,next[1]-182.5)<1.5 ? 1 : -1;
  const ring=outline.map((_,i)=>outline[(first+(i-1)*step+outline.length)%outline.length]);
  const [x,z]=ring[1];
  const dx=ring[2][0]-x,dz=ring[2][1]-z, length=Math.hypot(dx,dz);
  const c=dx/length,s=dz/length;
  const point=(u,y,v)=>[x+c*u-s*v,y,z+s*u+c*v];
  const plan=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
  const local=ring.map(([px,pz])=>[(px-x)*c+(pz-z)*s,-(px-x)*s+(pz-z)*c]);
  return {point,plan,local,angle:-Math.atan2(s,c)};
}

function recessedGround(local) {
  return local.map(([u,v],i)=>[u,i===1||i===2 ? glassLine : v]);
}

// The colonnade has a recessed glazed wall and separate pale stone piers.
// The atlas continues to use the original upper-floor outline.
export function peagramGroundPolygons(record) {
  if(!fitsPeagram(record)) return record.r.length?[record.r.map(ringOf)]:[];
  const {plan,local}=buildingAxes(record);
  const glassWall=recessedGround(local).map(p=>plan(...p));
  const piers=courtColumns.map(u=>[[u-.25,.24],[u+.25,.24],[u+.25,.79],[u-.25,.79]].map(p=>plan(...p)));
  return [[glassWall],...piers.map(p=>[p]),[peagramLinkGroundRing(plan)]];
}

export function drawMichaelPeagram(art,record) {
  if(!fitsPeagram(record)) return false;
  const {point,local,angle}=buildingAxes(record);
  function box(u,y,v,width,height,depth,colour,mat='plain') {
    art.box(...point(u,y,v),width,height,depth,colour,[0,angle,0],mat);
  }
  function face(corners,colour,material='plain') {
    art.surface(corners.map(p=>point(...p)),colour,material);
  }
  function roofPolygon(outline,height,colour) {
    for(const tri of ShapeUtils.triangulateShape(outline.map(p=>new Vector2(...p)),[])) {
      face(tri.map(i=>[outline[i][0],height,outline[i][1]]),colour);
    }
  }
  function wall(a,b,bottom,top,colour,mat) {
    face([[a[0],bottom,a[1]],[b[0],bottom,b[1]],[b[0],top,b[1]],[a[0],top,a[1]]],colour,mat);
  }

  const ground=recessedGround(local);
  for(let i=0;i<ground.length;i++) {
    const a=ground[i],b=ground[(i+1)%ground.length];
    wall(a,b,-.85,.30,plinth,'masonry');
    if(i===0) {
      const end=[b[0]+(a[0]-b[0])*.21,b[1]+(a[1]-b[1])*.21];
      wall(a,end,.30,7.88,stone,'masonry');
      wall(end,b,.30,3.0,glass,'glass');
      wall(end,b,3.0,3.96,'#5fa89f');
      wall(end,b,3.96,6.76,glass,'glass');
      wall(end,b,6.76,7.88,stone,'masonry');
    } else wall(a,b,.30,7.88,i===1 ? glass : stone,i===1 ? 'glass' : i>=8 ? 'brick' : 'masonry');
  }
  roofPolygon(local,7.89,'#81827c');
  const returnRoof=local.slice(2,6).concat([[35,14],[35,0]]);
  roofPolygon(returnRoof,10.83,'#a4a19a');
  for(let i=0;i<returnRoof.length;i++)
    wall(returnRoof[i],returnRoof[(i+1)%returnRoof.length],7.88,10.83,stone,'masonry');

  // The dining frontage sits in shade behind two-storey piers. Projecting
  // transoms and timber kick panels give the glazed wall depth at walking height.
  for(let i=0;i<courtColumns.length;i++) {
    const u=courtColumns[i];
    box(u,3.83,.515,.50,8.00,.55,stone,'masonry');
    if(i===courtColumns.length-1) break;
    const next=courtColumns[i+1], width=next-u, mid=(u+next)/2;
    const bayHeight=6.76;
    const mullion=(station,y,h,w=.08)=>box(station,y,glassLine-.073,w,h,.11,frame);
    mullion(mid,4.84,3.75);
    for(const h of [3.18,4.00,6.19]) box(mid,h,glassLine-.080,width,.09,.12,frame);
    box(mid,.32,glassLine-.068,width-.09,.25,.10,timber,'timber');
    if(i<2) {
      for(const t of [.18,.56,.80]) mullion(u+t*width,1.69,2.98);
      box(mid,3.56,glassLine-.091,width-.12,.07,.11,timber);
      box(mid,3.50,glassLine-.103,width-.12,.87,.05,'#5fa89f');
    } else {
      // The four dining bays beside the Studio have a row of timber frames.
      for(let door=0;door<4;door++) {
        const x=u+.30+(width-.60)*(door+.5)/4, w=(width-.60)/4;
        box(x,1.68,glassLine-.088,w-.06,3.04,.075,timber,'timber');
        box(x,1.71,glassLine-.144,w-.26,2.76,.053,glass,'glass');
      }
    }
    box(mid,(7.99+bayHeight)/2,.90,width,7.99-bayHeight,1.82,stone,'masonry');
    box(mid,6.75,.90,width,.09,1.83,stoneShadow);
  }
  box(17.78,8.11,.46,35.55,.19,1.12,stone);
  box(.25,7.39,3.82,.57,1.26,7.22,stone,'masonry');
  box(.24,8.11,3.82,.63,.19,7.22,stone);
  for(const v of [2.24,4.46,6.63]) box(-.10,3.52,v,.075,6.4,.095,frame);

  // Main roof falls from either long eave to a central valley. A shorter
  // stepped return connects the block to the rest of the athletics range.
  const lo=.10, hi=35.45, near=.12, far=24.75, valley=12.55;
  const roofY=v=>12.13+Math.abs(v-valley)*.091;
  const corners=[[lo,near],[hi,near],[hi,far],[lo,far]];
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4];
    const stations=a[1]===b[1]?[a,b]:[a,[a[0],valley],b];
    for(let j=1;j<stations.length;j++){
      const p=stations[j-1],q=stations[j];
      face([[p[0],7.90,p[1]],[q[0],7.90,q[1]],[q[0],roofY(q[1]),q[1]],[p[0],roofY(p[1]),p[1]]],stone,'masonry');
    }
  }
  const e0=lo-.63,e1=hi+.63,v0=near-.81,v1=far+.81;
  for(const [a,b] of [[v0,valley],[valley,v1]]) {
    face([[e0,roofY(a),a],[e1,roofY(a),a],[e1,roofY(b),b],[e0,roofY(b),b]],copper);
    for(const u of [e0,e1])
      face([[u,roofY(a)-.23,a],[u,roofY(b)-.23,b],[u,roofY(b),b],[u,roofY(a),a]],fascia);
  }
  for(const [v,side] of [[v0,-1],[v1,1]]) {
    const cap=roofY(v);
    box((e0+e1)/2,cap-.65,v-side*.26,e1-e0,1.31,.55,fascia);
    box((e0+e1)/2,cap-.06,v,e1-e0,.14,.12,copper);
    for(let u=e0+.69;u<e1;u+=.88)
      box(u,cap-.70,v+side*.025,.024,1.19,.047,'#68998d');
  }
  for(let u=lo+.42;u<hi;u+=1.04) {
    for(const [a,b] of [[v0,valley],[valley,v1]])
      art.beam(point(u,roofY(a)+.018,a),point(u,roofY(b)+.018,b),.028,.031,standingSeam);
  }
  box((lo+hi)/2,12.15,valley,hi-lo,.055,.19,'#597d78');

  // Six paired northlights. Their glass faces north-west, with shallow grey
  // caps falling back to the south-east. The final pair meets the roof plant.
  function northlight(u,start,end) {
    const width=3.03, ridge=14.22,back=13.82;
    for(const v of [start,end])
      face([[u,roofY(v),v],[u+width,roofY(v),v],[u+width,back,v],[u,ridge,v]],fascia);
    for(const [off,h,tint,material] of [[0,ridge,glass,'glass'],[width,back,fascia,'plain']])
      face([[u+off,roofY(start),start],[u+off,roofY(end),end],[u+off,h,end],[u+off,h,start]],tint,material);
    face([[u-.06,ridge+.055,start-.07],[u+width+.06,back+.055,start-.07],
      [u+width+.06,back+.055,end+.07],[u-.06,ridge+.055,end+.07]],'#a2a7a2');
    const panes=Math.ceil((end-start)/1.1);
    for(let i=0;i<=panes;i++) {
      const v=start+(end-start)*i/panes,h=roofY(v);
      box(u-.025,(ridge+h)/2,v,.048,ridge-h,.046,fascia);
    }
  }
  for(const [i,u] of [3.45,8.89,14.32,19.75,25.18,30.61].entries()) {
    northlight(u,2.7,9.85);
    northlight(u,15.48,i===5?20.03:21.78);
  }
  box(32.92,13.84,15.60,3.17,3.23,3.01,'#a2aaa5');
  for(let j=0;j<9;j++) box(32.92,13.12+j*.22,14.08,2.73,.074,.07,'#737e7b');

  // The surveyed elevation shows five paired upper windows and one offset
  // single light, each with a shallow opening light above the main pane.
  for(const [i,u] of [5.42,9.98,15.35,20.74,26.14,31.54].entries()) {
    const w=i===0 ? 1.01 : 2.46, y=9.55;
    box(u,y,near-.02,w,2.48,.10,frame);
    box(u,y,near-.09,w-.15,2.31,.045,glass,'glass');
    if(i>0)box(u,y,near-.13,.086,2.35,.055,frame);
    box(u,10.16,near-.13,w-.09,.095,.061,frame);
    box(u,8.27,near-.11,w+.15,.094,.22,stoneShadow);
  }
  // The last narrow upper light is visible around the north corner from Cowley Place.
  box(lo-.025,9.53,3.92,.085,2.46,.85,frame);
  box(lo-.081,9.53,3.92,.041,2.28,.69,glass,'glass');
  box(lo-.115,10.13,3.92,.06,.085,.73,frame);
  // Three-storey service elevation: banded buff brick, grouped horizontal
  // lights at mid-height and narrower vertical openings above and below.
  for(let bay=0;bay<6;bay++) {
    const u=3.48+5.3*bay;
    for(const off of [-1.49,1.49]){
      box(u+off,9.94,far+.043,.76,2.76,.09,frame);
      box(u+off,9.94,far+.098,.62,2.61,.04,glass,'glass');
    }
  }
  // Cowley Place elevation: quieter masonry below the teaching level.
  // Small groups of timber-framed lights break up the pale return and plinth.
  for(const [i,j] of [[8,9],[9,10],[10,0],[0,1]]) {
    const a=ground[i],b=ground[j];
    const du=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(du,dv);
    if(len<4) continue;
    const bays=Math.floor(len/3.6);
    const at=(s,y,d)=>point(a[0]+(du*s+dv*d)/len,y,a[1]+(dv*s-du*d)/len);
    for(let k=0;k<bays;k++){
      const mid=(k+.5)*len/bays;
      if(i===0 && a[1]+dv*mid/len<7.2) continue;
      for(const y of [2.0,5.67]){
        const pane=(w,h,d,colour,mat)=>art.surface([at(mid-w/2,y-h/2,d),at(mid+w/2,y-h/2,d),
          at(mid+w/2,y+h/2,d),at(mid-w/2,y+h/2,d)],colour,mat);
        pane(1.57,1.85,.028,timber,'timber');pane(1.37,1.63,.043,glass,'glass');
        art.beam(at(mid,y-.81,.065),at(mid,y+.81,.065),.055,.048,frame);
      }
    }
  }
  drawPeagramLink(art,point,angle);
  return true;
}
