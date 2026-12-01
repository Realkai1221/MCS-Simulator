import * as THREE from 'three';
import {FlatBuilder,ringOf} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {bridgePoint,crossingHeight} from './world-data.js';

// The school's 2019 site plan carries the pedestrian arrow over the two bridges
// and onto open turf. The short approach to the veranda is illustrative wear.
const wornGrass = {spring:'#a4ae76', summer:'#b6ae79', autumn:'#a79b70', winter:'#918765'};
const gravel = new THREE.Color('#c2af91'); // same fine gravel as the bridge approaches
const sides = [-1,-.82,-.48,0,.48,.82,1];
const smooth = THREE.MathUtils.smoothstep;

// The narrow unmapped lawn between these three grass polygons is visible in
// the April 2026 bridge photograph. Follow the adjoining mapped edges and
// close at the two short bank segments, well short of the rest of the island.
export function spitLawnRing(data) {
  const areas=['w849354985','w904311968','w904311969','r1046961'].map(id=>data.areas.find(a=>a.id===id));
  if(areas.some(a=>!a)) return null;
  const [north,east,south]=areas.slice(0,3).map(a=>ringOf(a.r[0]));
  const river=areas[3].r.slice(1).map(ringOf).find(r=>r.some(([x,z])=>Math.hypot(x+84.7,z+26.5)<1));
  if(!river) return null;
  function nearest(r,x,z) {
    return r.reduce((best,p,i)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(r[best][0]-x,r[best][1]-z)?i:best,0);
  }
  function edge(r,start,end) {
    const from=nearest(r,...start), to=nearest(r,...end), n=r.length;
    const step=(to-from+n)%n<n/2 ? 1 : -1, result=[r[from]];
    for(let i=from;i!==to;) { i=(i+step+n)%n; result.push(r[i]); }
    return result;
  }
  const southEdge=edge(south,[-65.1,-27.4],[-82.3,-23.7]);
  const bank=river[nearest(river,-84.7,-26.5)], nextBank=river[nearest(river,-78.5,-19.5)];
  // The last lawn vertex is several centimetres riverward of the rounded
  // water polygon. End the grass on that mapped bank, including at low water.
  const inland=([x,z])=>(x-bank[0])*(nextBank[1]-bank[1])-(z-bank[1])*(nextBank[0]-bank[0]);
  const end=southEdge.at(-1), prev=southEdge.at(-2);
  if(inland(end)<0) {
    const t=inland(prev)/(inland(prev)-inland(end));
    southEdge[southEdge.length-1]=[prev[0]+t*(end[0]-prev[0]),prev[1]+t*(end[1]-prev[1])];
  }
  return [...edge(north,[-83.6,-30.2],[-70.2,-37.5]),
    ...edge(east,[-70.2,-37.5],[-64.3,-29.8]).slice(1),
    ...southEdge,bank];
}

export function drawSpitLawn(grass,data,color) {
  const ring=spitLawnRing(data);
  if(!ring) return;
  // Bisect every shared edge over two metres on both adjoining triangles.
  // A single adaptive height sample on only one side opens a narrow crack
  // when the player looks across the textured base terrain at a low angle.
  const lawn=new FlatBuilder(grass.terrain,2);
  lawn.poly([ring],.01,color);
  grass.p.push(...lawn.p);
  grass.c.push(...lawn.c);
}

function landing(bridge,other,toward,gravelDepth=0) {
  const dot=(other.x-bridge.x)*bridge.c+(other.z-bridge.z)*bridge.s;
  const sign=Math.sign(dot)*(toward?1:-1);
  const [x,z]=bridgePoint(bridge,sign*(bridge.length/2+(bridge.approach||0)),0);
  return {bridge,sign,point:new THREE.Vector2(x,z), away:new THREE.Vector2(sign*bridge.c,sign*bridge.s),
    width:bridge.width/2, lift:bridge.approach?gravelDepth:.082};
}

export function drawSchoolFieldPaths(scene,data,bridges,terrain,season='summer') {
  const east=bridges.find(b=>b.roadId==='w46710104'), west=bridges.find(b=>b.roadId==='w49588154');
  if(!east || !west || !data.areas.some(a=>a.id==='w3662793')) return null;
  const positions=[], indices=[], weights=[], colors=[], ramps=new Set();

  function vertex(x,y,z,u,stone,strength,feather=1) {
    const i=positions.length/3;
    positions.push(x,y,z);
    weights.push(stone,1+.025*Math.sin(x*1.4-z*1.8));
    colors.push(0,0,0,strength*(1-feather*smooth(Math.abs(u),.55+stone*.22,1)));
    return i;
  }

  function connect(a,b) {
    for(let i=1;i<a.length;i++) indices.push(a[i-1],a[i],b[i-1],a[i],b[i],b[i-1]);
  }

  // The bank row also starts the next strip, including its gravel finish.
  function ramp(end,connected=true) {
    const {bridge,sign,width}=end;
    if(!bridge.approach) return undefined;
    ramps.add(bridge);
    let previous;
    const steps=6;
    for(let i=0;i<=steps;i++) {
      const t=i/steps, u=sign*(bridge.length/2+bridge.approach*t);
      const feather=smooth(t,.2,.9), strength=connected?1:1-.75*smooth(t,.78,1);
      const lift=i===steps ? end.lift : 0;
      const row=sides.map(s=>{
        const v=sign*s*width, [x,z]=bridgePoint(bridge,u,v);
        return vertex(x,crossingHeight(bridge,u,v,terrain)+lift,z,s,1,strength,feather);
      });
      if(previous) connect(previous,row);
      previous=row;
    }
    return previous;
  }

  // Cross sections share vertices. The irregular feather reveals the live grass
  // underneath, while a walking-scale world-space grit pattern textures gravel.
  function strip(curve,length,profile,first,last) {
    const segments=Math.ceil(length/.85);
    let previous=first;
    for(let row=first?1:0;row<=segments;row++) {
      const t=row/segments, p=curve.getPoint(t), dir=curve.getTangent(t);
      const {width,stone,strength,lift=0}=profile(t);
      const next=(row===segments && last) || sides.map(u=>{
        const edge=Math.abs(u);
        const roughness=Math.sin(p.x*2.1+p.y*.9+u*7)*Math.sin(Math.PI*t);
        const offset=u*width*(1+.085*edge*roughness);
        const x=p.x-dir.y*offset, z=p.y+dir.x*offset;
        return vertex(x,terrain.height(x,z)+.038+lift,z,u,stone,strength);
      });
      if(previous) connect(previous,next);
      previous=next;
    }
  }

  const a=landing(east,west,true), b=landing(west,east,true);
  const aRow=ramp(a), bRow=ramp(b);
  ramp(landing(east,west,false),false);
  const length=a.point.distanceTo(b.point), reach=length*.36;
  const spit=new THREE.CubicBezierCurve(a.point,a.point.clone().addScaledVector(a.away,reach),
    b.point.clone().addScaledVector(b.away,reach),b.point);
  strip(spit,length,t=>({width:THREE.MathUtils.lerp(a.width,b.width,t),stone:1,strength:1,
    lift:a.lift*(1-smooth(t,0,.17))+b.lift*smooth(t,.83,1)}),aRow,bRow?.reverse());

  // The triangulated bank rises 4.2 cm through the first field-side gravel
  // panel. Carry a 5.5 cm finish over the toe and taper it into the field.
  const field=landing(west,east,false,.055), start=field.point;
  const entry=new THREE.CubicBezierCurve(start,start.clone().addScaledVector(field.away,5),
    start.clone().add(new THREE.Vector2(-9,8)),start.clone().add(new THREE.Vector2(-11.6,15)));
  strip(entry,20,t=>{
    const stone=1-smooth(t,.03,.31), tuft=.85+.15*Math.sin(t*32);
    return {width:field.width*(1+.15*Math.sin(t*9)-.34*t), stone,
      strength:stone+(1-stone)*.29*tuft*(1-smooth(t,.37,1)), lift:field.lift*(1-smooth(t,0,.12))};
  },ramp(field));

  if(data.buildings.some(r=>r.id==='w191317781')) {
    const approach=new THREE.CubicBezierCurve(new THREE.Vector2(-136.9,138.5),new THREE.Vector2(-138.0,140.1),
      new THREE.Vector2(-139.9,143.7),new THREE.Vector2(-137.3,146.95));
    strip(approach,10,t=>({width:.70+.54*t, stone:0,
      strength:.25*smooth(t,0,.32)*(1-smooth(t,.80,1))*(.75+.25*Math.sin(t*11))}));
  }

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const color=new THREE.Float32BufferAttribute(colors,4);
  geometry.setAttribute('color',color);
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material=groundMaterial('path');
  material.transparent=true;
  material.depthTest=true;
  material.polygonOffset=true;
  // The rendered terrain triangles can sit a few centimetres above the
  // bilinear walking height. Bias depth at grazing angles at the ramp toe.
  material.polygonOffsetFactor=-6;
  material.polygonOffsetUnits=-3;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='White Bridges gravel and School Field turf wear';
  mesh.receiveShadow=true;
  scene.add(mesh);

  function setSeason(name) {
    const turf=new THREE.Color(wornGrass[name] || wornGrass.summer), tint=new THREE.Color();
    for(let i=0;i<color.count;i++) {
      tint.copy(turf).lerp(gravel,weights[2*i]).multiplyScalar(weights[2*i+1]);
      color.setXYZ(i,tint.r,tint.g,tint.b);
    }
    color.needsUpdate=true;
  }
  setSeason(season);
  return {setSeason,ramps};
}
