// 37–39 Cowley Road. Historic England 1186069 describes the two end stacks,
// three-light sashes, stone architraves and paired attic dormers.
// https://historicengland.org.uk/listing/the-list/list-entry/1186069
// The restored frontage, including the white lower western wing, low garden
// wall and railings, is illustrated in Oxford City Council's appraisal, fig. 53.
// https://www.oxford.gov.uk/downloads/file/114/st-clements-and-iffley-road-conservation-area-appraisal#page=17
// Sash proportions, stone repairs, the small central window and the double
// row of doors follow Collin West's 2013 exterior photos (94125 and 94129).
// https://britishlistedbuildings.co.uk/101186069-37-and-39-cowley-road-oxford-st-clements-ward/photos/94129
// OSM maps the whole row in one outline. The 2014 EA aerial and 2020 SP50nw
// surface survey resolve the break between the lower slate and brown tile roofs.
// The rail finials, garden planting and partly hidden rear are approximations.
import * as THREE from 'three';
import {ringOf} from './geom.js';
import {makeArt} from './world-art.js';

export const COWLEY_COTTAGES_ID='w307739363';
const ux=.99471442,uz=.10268020,angle=-Math.atan2(uz,ux);
const local=([x,z])=>[(x-165.3)*ux+(z-70.3)*uz,-(x-165.3)*uz+(z-70.3)*ux];
const at=(u,y,v)=>[165.3+u*ux-v*uz,y,70.3+u*uz+v*ux];
const brick='#916045',stone='#c5b99b',architrave='#d6c7a3',sash='#e2dfd0',glass='#626e72';
const tile='#746251',slate='#6a6a65',iron='#323735';
const split=5.9,eaves=5.50,crest=8.82,ridgeV=-2.46;

function box(art,u,y,v,w,h,d,colour,mat='plain') {
  art.box(...at(u,y,v),w,h,d,colour,[0,angle,0],mat);
}
function line(art,a,b,size,colour) { art.beam(at(...a),at(...b),size,size,colour); }
function face(art,pts,colour,mat) { art.surface(pts.map(p=>at(...p)),colour,mat); }

// Clip each planar roof slope against the original outline, including the
// angled western end shared with the terrace. Works for either winding order.
function clip(polygon,coordinate,limit,above) {
  if(!polygon.length)return [];
  const out=[],value=p=>(p[coordinate]-limit)*(above?1:-1);
  let a=polygon.at(-1),va=value(a);
  for(const b of polygon) {
    const vb=value(b);
    if((vb>0)!==(va>0)) {
      const t=va/(va-vb);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
    if(vb>=0)out.push(b);
    a=b;va=vb;
  }
  return out;
}

function roofAndWalls(art,ring,cottage) {
  const wall=cottage?stone:'#ddd8c6',roof=cottage?tile:slate;
  const e=cottage?eaves:5.13,h=cottage?crest:7.22;
  const height=v=>h-(h-e)*Math.abs(v-ridgeV)/-ridgeV;
  for(let k=0;k<ring.length;k++) {
    const a=ring[k],b=ring[(k+1)%ring.length];
    const p=[[a[0],-.45,a[1]],[b[0],-.45,b[1]],[b[0],height(b[1]),b[1]]];
    if((a[1]-ridgeV)*(b[1]-ridgeV)<0) {
      const t=(ridgeV-b[1])/(a[1]-b[1]);p.push([b[0]+(a[0]-b[0])*t,h,ridgeV]);
    }
    p.push([a[0],height(a[1]),a[1]]);
    face(art,p,wall,cottage?'rubble':'plain');
  }
  for(const front of [true,false]) {
    const slope=clip(ring,1,ridgeV,front);
    face(art,slope.map(([u,v])=>[u,height(v)+.04,v]),roof,'slate');
  }
  const s=clip(ring,1,ridgeV,true).filter(p=>Math.abs(p[1]-ridgeV)<.001).map(p=>p[0]);
  line(art,[Math.min(...s),h+.09,ridgeV],[Math.max(...s),h+.09,ridgeV],.15,cottage?'#886b50':slate);
}

function window(art,u,base,v,w,h,threeLight,dressed) {
  const y=base+h/2;
  if(dressed) {
    box(art,u,y,v+.014,w+.40,h+.32,.10,architrave,'masonry');
    face(art,[[u-.085,base+h+.05,v+.078],[u+.085,base+h+.05,v+.078],
      [u+.125,base+h+.30,v+.078],[u-.125,base+h+.30,v+.078]],'#c3b493');
  }
  box(art,u,y,v+.071,w+.05,h+.06,.092,sash);
  box(art,u,y,v+.125,w-.10,h-.11,.030,glass,'glass');
  box(art,u,base-.008,v+.084,w+.20,.102,.21,'#beb9a8');
  box(art,u,y,v+.16,w-.03,.055,.065,sash);
  for(const sign of [-1,1]) {
    if(threeLight) {
      box(art,u+sign*w*.267,y,v+.16,.063,h-.052,.059,sash);
      box(art,u+sign*w*.090,y,v+.158,.026,h-.08,.028,sash);
    } else {
      box(art,u+sign*w/6,y,v+.159,.027,h-.08,.032,sash);
    }
    box(art,u,y+sign*h*.254,v+.157,w-.07,.025,.029,sash);
  }
}

function dormer(art,u) {
  const front=.025,half=.72,spring=6.78,peak=7.52;
  face(art,[[u-half,5.45,front],[u+half,5.45,front],[u+half,spring,front],
    [u,peak,front],[u-half,spring,front]],sash,'timber');
  for(const side of [-1,1]) {
    const s=u+side*half;
    face(art,[[s,5.48,front],[s,spring,front],[s,spring,-.99]],'#858077');
    face(art,[[s+side*.071,spring+.01,.15],[u,peak+.10,.15],[u,peak+.10,-1.50],
      [s+side*.071,spring+.01,-.91]],tile,'slate');
    line(art,[s+side*.045,spring,.137],[u,peak+.075,.137],.080,sash);
  }
  window(art,u,5.56,.032,.97,1.10,false,false);
}

function chimney(art,u,west) {
  const length=west?.82:.73;
  box(art,u,8.68,ridgeV,length,.94,.65,west?'#b8a78a':brick,'masonry');
  if(west)box(art,u,8.96,ridgeV,length+.12,.14,.75,'#cbbda2');
  box(art,u,9.23,ridgeV,.55,.80,.51,brick,'masonry');
  box(art,u,9.66,ridgeV,.65,.14,.60,'#8e634f','masonry');
  art.add('round',...at(u,9.97,ridgeV),.16,.52,.16,'#b29a80');
  art.add('round',...at(u,10.24,ridgeV),.19,.09,.19,'#897b6a');
}

export function drawCowleyCottages(art,record) {
  if(record?.id!==COWLEY_COTTAGES_ID || !record.r?.[0]?.length)return false;
  const plan=ringOf(record.r[0]).map(local);
  roofAndWalls(art,clip(plan,0,split,false),false);
  roofAndWalls(art,clip(plan,0,split,true),true);
  for(const u of [7.30,14.13]) {
    window(art,u,.65,0,1.50,1.37,true,true);
    window(art,u,3.15,0,1.52,1.40,true,true);
    dormer(art,u);
  }
  window(art,10.97,3.12,0,.48,.66,false,false);
  for(const u of [9.53,11.39]) {
    box(art,u,1.05,.030,1.04,2.10,.17,'#c2b69b','masonry');
    box(art,u,1.015,.129,.80,1.99,.088,sash,'timber');
    for(let i=1;i<6;i++)box(art,u-.39+i*.13,1.015,.178,.011,1.91,.010,'#c3c0b3');
    box(art,u,2.12,.055,.19,.22,.14,'#b3a68d');
  }
  box(art,10.40,2.75,.07,.075,5.5,.095,iron);
  box(art,(split+15.58)/2,5.47,.043,15.58-split,.12,.105,'#4d4940');
  for(const u of [2.0,4.27])for(const y of [.72,3.14]) window(art,u,y,0,.85,1.22,false,false);
  chimney(art,split+.24,true);chimney(art,15.58-.31,false);
  return true;
}

// The wall follows the *building* side of mapped sidewalk w1317622807. The
// pavement runs diagonally past the older cottage row and tapers the gardens.
const wallA=[168.15,71.12],wallB=[183.28,79.44];
const wallLength=Math.hypot(wallB[0]-wallA[0],wallB[1]-wallA[1]);
const tx=(wallB[0]-wallA[0])/wallLength,tz=(wallB[1]-wallA[1])/wallLength;
const onWall=(s,inset=0)=>[wallA[0]+s*tx+inset*tz,wallA[1]+s*tz-inset*tx];

export function drawCowleyCottageFrontage(scene,data,terrain) {
  if(!data.buildings.some(b=>b.id===COWLEY_COTTAGES_ID))return {obstacles:[]};
  const group=new THREE.Group();group.name='Cowley cottage garden wall and ironwork';scene.add(group);
  const art=makeArt(group),obstacles=[];
  const ground=(s,inset,h)=>{const [x,z]=onWall(s,inset);return [x,terrain.height(x,z)+h,z];};
  for(const [start,end] of [[0,6.95],[8.42,wallLength]]) {
    const corners=[onWall(start,.14),onWall(end,.14),onWall(end,-.14),onWall(start,-.14)];
    obstacles.push([corners]);
    for(const side of [-1,1]) {
      const inset=side*.13;
      art.surface([ground(start,inset,-.15),ground(end,inset,-.15),ground(end,inset,.32),
        ground(start,inset,.32)],'#a69a7f','masonry');
    }
    for(const s of [start,end]) {
      art.surface([ground(s,-.13,-.15),ground(s,.13,-.15),ground(s,.13,.32),ground(s,-.13,.32)],'#a69a7f','masonry');
    }
    art.surface(corners.map(([x,z])=>[x,terrain.height(x,z)+.33,z]),'#ccc2ac');
    for(const h of [.43,.88])art.beam(ground(start,0,h),ground(end,0,h),.037,.034,iron);
    const pickets=Math.ceil((end-start)/.197);
    for(let i=0;i<=pickets;i++) {
      const s=start+(end-start)*i/pickets;
      const pier=i%10===0 || i===pickets,w=pier?.071:.034,h=pier?1.10:.99;
      const [x,y,z]=ground(s,0,0);
      art.box(x,y+(h+.32)/2,z,w,h-.32,w,iron);
      art.add('tip',x,y+h+.052,z,w*.9,.129,w*.9,iron,[0,Math.PI/4,0]);
    }
  }
  // Two narrow garden beds leave an unobstructed opening off the pavement.
  for(const [a,b,c,d] of [[.20,6.88,1.30,.07],[8.52,wallLength-.10,3.5,1.65]]) {
    art.surface([ground(a,.18,.041),ground(b,.18,.041),ground(b,c,.041),ground(a,d+.17,.041)],'#7f785e','grass');
    const n=Math.floor((b-a)/1.13);
    for(let i=0;i<n;i++) {
      const t=(i+.5)/n,s=a+(b-a)*t,inset=.24+(c*(t)+d*(1-t))*.40;
      const [x,y,z]=ground(s,inset,.34);
      art.add('crown',x,y,z,.43,.30+(i%3)*.06,.39,i%2?'#697749':'#627347',[0,s,0]);
    }
  }
  art.finish();
  return {obstacles};
}
