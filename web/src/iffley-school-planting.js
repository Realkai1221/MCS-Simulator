import * as THREE from 'three';
import {FlatBuilder, rgb, ringOf} from './geom.js';
import {crownMaterial} from './foliage.js';
import {groundMaterial} from './ground-material.js';
import {drawJuniorGardenTrees} from './junior-garden-trees.js';
import {iffleyTreeFoliage} from './iffley-tree-foliage.js';
import {streetRoute} from './roadscape.js';
import {makeArt, seededRandom} from './world-art.js';

// Heights are the 97.5th-percentile returns within the five April 2023 EA
// vegetation crowns. The stems are inferred beneath them on the garden side.
const crowns=[
  {x:32.9,z:25.7,height:8.5,radius:3.9,yaw:-.46,bark:'#928376',leafSpread:1.23},
  {x:45.8,z:39.9,height:11.6,radius:5.9,yaw:2.40,bark:'#8a806d',leafSpread:1.40},
  {x:43.8,z:56.0,height:8.0,radius:3.5,yaw:.66,bark:'#bcb49e',leafSpread:1.10,pendulous:true},
  {x:63.25,z:63.5,height:11.5,radius:5.4,yaw:-1.01,bark:'#9c8e76',leafSpread:1.20},
  {x:75.1,z:82.0,height:15.1,radius:5.8,yaw:2.10,bark:'#938a75',leafSpread:1.36},
];

// A rounded clipping line, with foliage tips catching light above and on
// the forward face. Long unbroken flat faces read as a wall from the road.
const beechHedge=['#4f4e38','#656345','#777552','#908257','#756749','#4e513b'];

function hedging(art,point,first,last,depth,height,width,random,high,tones) {
  const rows=[],n=Math.ceil((last-first)/(high?.55:.92));
  for(let i=0;i<=n;i++) {
    const s=first+(last-first)*i/n;
    const spread=width*(.90+.10*random())*(i===0 || i===n ? .53 : 1), h=height*(.91+.08*random());
    const top=h*(i===0 || i===n ? .72 : 1)+.05*Math.sin(s*1.6);
    const cross=[[-.85,.07],[-1,.62],[-.76,.93],[-.22,1.0],[.56,.98],[.94,.76],[.87,.08]];
    rows.push(cross.map(([v,y])=>point(s,depth+v*spread,y*top)));
    // Small overlapping sprays soften the clipped face at eye level.
    const sprays=high?4:2;
    for(let j=0;j<sprays;j++) {
      const y=.38+.54*random(), side=depth-spread*(y>.78?.77:.94);
      const u=s+.25*random(), py=y*top, reach=.10+.10*random(), direction=j%2 ? -1 : 1;
      const root=point(u,side,py), tip=point(u+direction*reach,side-.10,py+.12);
      const mid=point(u+direction*reach*.50,side-.115,py+.09);
      art.surface([root,point(u,side-.075,py+.098),tip,mid],tones[2]);
      art.surface([mid,tip,point(u+direction*reach*.83,side-.05,py+.035),root],tones[3]);
    }
    if(high || i%2===0) {
      for(let j=0;j<3;j++) {
        const u=s+random()*.2, v=depth-spread*(.75+.18*random());
        art.surface([point(u,v,top*.85),point(u+.075,v-.035,top*.91),
          point(u+.042,v-.027,top*.96)],j%2 ? tones[2] : tones[3]);
      }
    }
  }
  for(let i=1;i<rows.length;i++) for(let j=0;j<rows[i].length-1;j++) {
    art.surface([rows[i-1][j],rows[i][j],rows[i][j+1],rows[i-1][j+1]],tones[j]);
  }
  for(const end of [rows[0],rows.at(-1)]) art.surface(end,tones[1]);
}

export function drawIffleySchoolPlanting(scene,data,terrain,{quality='high',season='summer'}={}) {
  const walk=data.roads?.find(r=>r.id==='w1154991959');
  if(!walk || !data.buildings?.some(b=>b.id==='w130878465')) return null;
  const route=streetRoute(ringOf(walk.p));
  if(!route || route.length<80) return null;
  const group=new THREE.Group(); group.name='Big School and Science roadside gardens';
  const soil=new FlatBuilder(terrain.bounds?terrain:null,1.4);
  const art=makeArt(group);
  const high=quality!=='low', random=seededRandom(27639);
  const plan=(s,v)=>route.at(s,-v);
  const point=(s,v,h)=>{
    const [x,z]=plan(s,v);
    return [x,terrain.height(x,z)+.314+h,z];
  };
  // Short ornamental garden railing in front of the mixed planting.
  const iron='#363e36', first=14,span=2.04;
  for(let i=0;i<10;i++) {
    const a=first+i*span, b=a+span;
    art.beam(point(a,1.47,-.012),point(a,1.47,.95),.053,.053,iron);
    for(const y of [.25,.76]) art.beam(point(a,1.47,y),point(b,1.47,y),.033,.04,iron);
    for(let j=1;j<10;j++) {
      const s=a+span*j/10;
      art.beam(point(s,1.47,.10),point(s,1.47,.84),.023,.023,iron);
    }
  }
  art.beam(point(first+10*span,1.47,-.012),point(first+10*span,1.47,.95),.053,.053,iron);

  // Beside Quinn, the taller, bronze-green hedge is the foreground to the
  // sloping roof, even when the camera is on the opposite pavement. Keep the
  // existing inset planting and the shelter's back panel separate from it.
  const southernWalk=data.roads.find(r=>r.id==='w1393886709');
  if(southernWalk) {
    const south=streetRoute(ringOf(southernWalk.p));
    if(south && south.length>66) {
      const at=(u,v,h)=>{
        const [x,z]=south.at(u,-v);
        return [x,terrain.height(x,z)+h,z];
      };
      for(const [a,b,height] of [[19.9,25.0,1.66],[39.1,64.0,2.03]]) {
        const stops=[a,...south.stations.filter(s=>s>a&&s<b),b];
        soil.poly([[...stops.map(u=>south.at(u,-1.41)),
          ...stops.reverse().map(u=>south.at(u,-3.27))]],.076,rgb('#635948'));
        hedging(art,at,a,b,2.37,height,.70,random,high,beechHedge);
      }
    }
  }
  const base=soil.mesh(groundMaterial('path'),-66);
  base.name='Iffley Road garden soil';
  art.finish(); group.add(base); scene.add(group);
  const hedge=group.getObjectByName('Campus plain surfaces');
  if(hedge) {
    const leaves=crownMaterial();
    leaves.side=THREE.DoubleSide;
    hedge.material=leaves;
  }
  const trees=drawJuniorGardenTrees(group,crowns,terrain,quality,season,'Iffley Road',iffleyTreeFoliage(high));
  return {group,setSeason:trees.setSeason};
}
