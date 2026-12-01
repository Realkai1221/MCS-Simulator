import * as THREE from 'three';
import {FlatBuilder, rgb, ringOf} from './geom.js';
import {crownGeometries,crownMaterial} from './foliage.js';
import {groundMaterial} from './ground-material.js';
import {drawJuniorGardenPlanting} from './junior-garden-planting.js';
import {drawJuniorGardenTrees} from './junior-garden-trees.js';
import {streetRoute} from './roadscape.js';
import {makeArt, seededRandom} from './world-art.js';

// Heights are the 97.5th-percentile returns within the five April 2023 EA
// vegetation crowns. The stems are inferred beneath them on the garden side.
const crowns=[
  {x:32.9,z:25.7,height:8.5,radius:3.9,yaw:-.46,bark:'#928376'},
  {x:45.8,z:39.9,height:11.6,radius:5.9,yaw:2.40,bark:'#8a806d'},
  {x:43.8,z:56.0,height:8.0,radius:3.5,yaw:.66,bark:'#736c5b'},
  {x:63.25,z:63.5,height:11.5,radius:5.4,yaw:-1.01,bark:'#9c8e76'},
  {x:75.1,z:82.0,height:15.1,radius:5.8,yaw:2.10,bark:'#938a75'},
];

// A rounded clipping line, with foliage tips catching light above and on
// the forward face. Long unbroken flat faces read as a wall from the road.
const gardenHedge=['#4a583e','#627249','#728250','#82915a','#687951','#495c42'];
const beechHedge=['#4f4e38','#656345','#777552','#908257','#756749','#4e513b'];

function hedging(art,point,first,last,depth,height,width,random,high,tones=gardenHedge) {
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
  const art=makeArt(group), spring=new THREE.Group(), blooms=makeArt(spring);
  const high=quality!=='low', random=seededRandom(27639);
  const plan=(s,v)=>route.at(s,-v);
  const point=(s,v,h)=>{
    const [x,z]=plan(s,v);
    return [x,terrain.height(x,z)+h,z];
  };
  // The mapped footway curves around the Big School garden. The lower beds
  // have a scalloped back edge; the clipped science bed is long and narrow.
  function bed(stations,colour) {
    const front=stations.map(([s])=>plan(s,1.27));
    const back=stations.map(([s,depth])=>plan(s,depth)).reverse();
    soil.poly([[...front,...back]],.074,rgb(colour));
  }
  bed([[13.5,2.0],[15.4,4.6],[22.2,5.3],[29.3,4.9],[36.0,5.65],[42.0,4.5],[46.5,2.7]],'#655e49');
  bed([[51,2.6],[55,3.2],[67,3.4],[79,3.3],[route.length-2.0,2.6]],'#625b47');
  // Short ornamental garden railing in front of the mixed planting.
  const iron='#363e36', first=14,span=2.04;
  for(let i=0;i<10;i++) {
    const a=first+i*span, b=a+span;
    art.beam(point(a,1.47,.06),point(a,1.47,.95),.053,.053,iron);
    for(const y of [.25,.76]) art.beam(point(a,1.47,y),point(b,1.47,y),.033,.04,iron);
    for(let j=1;j<10;j++) {
      const s=a+span*j/10;
      art.beam(point(s,1.47,.10),point(s,1.47,.84),.023,.023,iron);
    }
  }
  art.beam(point(first+10*span,1.47,.06),point(first+10*span,1.47,.95),.053,.053,iron);

  // Three irregular groups of shrubs show distinct light and dark masses.
  const shrubColours=['#536e43','#74864c','#687c45','#859356','#4d6945'];
  for(const [begin,end,depth,base] of [[16.2,25.2,3.44,.78],[28.1,36.2,3.50,1.14],[37.3,43.8,3.03,.72]]) {
    for(let s=begin;s<end;s+=.87+.43*random()) {
      const v=depth+.25*(random()-.5), size=base*(.72+.52*random());
      for(let j=0;j<4;j++) {
        const a=1.61*j+random()*.45;
        const center=point(s+.39*Math.cos(a),v+.39*Math.sin(a),.24+size*.33);
        art.add('leaf',...center,size*(.52+.20*random()),size*(.52+.16*random()),size*.57,
          shrubColours[(Math.floor(s)+j)%shrubColours.length],[0,a,.15]);
      }
    }
  }
  const row=(a,b,v)=>[plan(a,v),plan(b,v)];
  drawJuniorGardenPlanting(art,terrain,[
    {points:row(15,29,2.04),width:.78,kind:'perennial'},
    {points:row(31.7,43.5,2.15),width:.80,kind:'perennial'},
  ],quality,blooms);
  hedging(art,point,51.4,route.length-2.6,2.25,1.38,.59,random,high);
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
      for(const [a,b,height] of [[4.2,25.0,1.66],[39.1,64.0,2.03]]) {
        const stops=[a,...south.stations.filter(s=>s>a&&s<b),b];
        soil.poly([[...stops.map(u=>south.at(u,-1.41)),
          ...stops.reverse().map(u=>south.at(u,-3.27))]],.076,rgb('#635948'));
        hedging(art,at,a,b,2.37,height,.70,random,high,beechHedge);
      }
    }
  }
  // A lawn connects the lower planting to the north gable. Its tapered edge
  // leaves the adjoining forecourt paving exposed.
  const grass=new FlatBuilder(terrain.bounds?terrain:null,1.4);
  grass.poly([[[30.8,22.7],[34.8,20.7],[39.5,21.8],[45.1,30.7],[49.0,39.4],[47.7,43.5],
    [40.0,42.3],[39.9,35.2],[32.6,29.8],[30.7,29.8]]],.047,rgb('#7e935d'));
  const lawn=grass.mesh(groundMaterial('grass'),-68); lawn.name='Big School planted lawn';
  const base=soil.mesh(groundMaterial('path'),-66);
  base.name='Iffley Road garden soil';
  art.finish(); blooms.finish(); group.add(lawn,base,spring); scene.add(group);
  // Reuse a softly lobed crown and textured leaf material for the shrubs and
  // the inner foliage of the deciduous trees. The separate boughs carry the
  // outside sprays and stay visible as the crowns thin in autumn.
  const [form,...unused]=crownGeometries(false);
  for(const g of unused) g.dispose();
  const leaves=crownMaterial(), shrubs=group.getObjectByName('Campus leaf-plain');
  leaves.side=THREE.DoubleSide;
  group.getObjectByName('Campus plain surfaces').material=leaves;
  shrubs.geometry=form; shrubs.material=leaves; shrubs.computeBoundingSphere();
  const inner=new THREE.InstancedMesh(form,leaves,crowns.length), pose=new THREE.Object3D();
  inner.name='Iffley Road inner canopies'; inner.castShadow=high; inner.receiveShadow=true;
  for(const [i,t] of crowns.entries()) {
    pose.position.set(t.x,terrain.height(t.x,t.z)+t.height*.66,t.z);
    pose.rotation.y=t.yaw;
    pose.scale.set(t.radius*.91,t.height*.31,t.radius*.84);
    pose.updateMatrix();
    inner.setMatrixAt(i,pose.matrix);
  }
  inner.computeBoundingSphere(); group.add(inner);
  const trees=drawJuniorGardenTrees(group,crowns,terrain,quality,season,'Iffley Road');
  function setSeason(name) {
    spring.visible=name==='spring';
    inner.visible=name==='summer' || name==='autumn';
    if(inner.visible) {
      const palette=name==='autumn' ? ['#a69b59','#ac9455','#a18047','#91925c','#bd9f56']
        : ['#768955','#7d9251','#758651','#6c8149','#758e50'];
      for(const [i,colour] of palette.entries()) inner.setColorAt(i,new THREE.Color(colour));
      inner.instanceColor.needsUpdate=true;
    }
    trees.setSeason(name);
  }
  setSeason(season);
  return {group,setSeason};
}
