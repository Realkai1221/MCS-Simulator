import * as THREE from 'three';
import {ringOf} from './geom.js';
import {groundMaterial} from './ground-material.js';

const width=2.25, kerbWidth=.17, slab=.90;
const tones=['#b5afa4','#bcb6ac','#b2b0a9','#b1aca2','#aca9a3','#b7b1a6','#b9b4aa'].map(c=>new THREE.Color(c));
const repair=new THREE.Color('#a2a5a0');

// One small, mipmapped tile supplies the recessed joint and fine stone grain.
// The mesh sets the bond and individual flag colours in street coordinates.
function flagMaterial() {
  const size=64, pixels=new Uint8Array(size*size*4);
  let seed=24;
  for(let z=0;z<size;z++) for(let x=0;x<size;x++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const edge=Math.min(x,z,size-1-x,size-1-z);
    const value=(edge===0 ? 186 : edge===1 ? 234 : 245)+(seed>>>28)-7;
    pixels.set([value,value,value,255],4*(z*size+x));
  }
  const map=new THREE.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true; map.anisotropy=4; map.needsUpdate=true;
  return new THREE.MeshLambertMaterial({map,vertexColors:true,depthTest:false,depthWrite:false});
}

function nearestStation(route,x,z) {
  let nearest=0, best=Infinity;
  for(let i=1;i<route.p.length;i++) {
    const [a,b]=route.p[i-1], [c,d]=route.p[i], dx=c-a,dz=d-b;
    const t=THREE.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    const distance=(x-a-t*dx)**2+(z-b-t*dz)**2;
    if(distance<best) {
      best=distance;
      nearest=THREE.MathUtils.lerp(route.stations[i-1],route.stations[i],t);
    }
  }
  return nearest;
}

// Carry the flagstone walk into the darker, rolled surface beside the
// Anniversary Building. The colour breaks are flush asphalt reinstatements.
function southernFootways(r,start,terrain,kerbTop,indexPaving) {
  const positions=[],colours=[];
  const asphalt=new THREE.Color('#88847e'), patch=new THREE.Color('#777570');
  const edge=new THREE.Color('#817e78');
  const reinstatements=[
    {side:-1,start:78.2,end:85.4,inside:.94,outside:1.65},
    {side:1,start:95.6,end:99.8,inside:.55,outside:1.35}
  ];
  // This cut in the kerb is already represented by the car-park model.
  const entrance=nearestStation(r,-17.5,147);
  for(const side of r.road.street.pavements) {
    const sign=side==='left'?1:-1;
    const repair=reinstatements.find(p=>p.side===sign);
    const widths=[kerbWidth,kerbWidth+.15,repair.inside,repair.outside,width];
    const cuts=new Set([start,r.length,...r.stations,repair.start,repair.end]);
    for(let s=start+1.2;s<r.length;s+=1.2) cuts.add(s);
    if(sign===1) for(const d of [-8,-6,6,8]) cuts.add(entrance+d);
    const stations=[...cuts].filter(s=>s>=start && s<=r.length).sort((a,b)=>a-b);
    const point=(s,d)=>{
      const [x,z]=r.at(s,sign*(r.half+d));
      const entranceBlend=sign===1?THREE.MathUtils.smoothstep(Math.abs(s-entrance),6,8):1;
      const blend=entranceBlend*THREE.MathUtils.smoothstep(r.length-s,0,1.8);
      const rise=.052+(kerbTop(s)-.052)*(width-d)/(width-kerbWidth)*blend;
      return [x,terrain.height(x,z)+rise,z];
    };
    for(let i=1;i<stations.length;i++) {
      const a=stations[i-1],b=stations[i];
      if(b-a<1e-5) continue;
      const section=(a+b)/2;
      for(let j=1;j<widths.length;j++) {
        const left=widths[j-1],right=widths[j],depth=(left+right)/2;
        const tint=section>=repair.start && section<repair.end && depth>repair.inside && depth<repair.outside
          ? patch : j===1 ? edge : asphalt;
        const a0=point(a,left),a1=point(a,right),b0=point(b,left),b1=point(b,right);
        const faces=sign>0?[a0,b0,a1,a1,b0,b1]:[a0,a1,b0,a1,b1,b0];
        for(const vertex of faces) {
          positions.push(...vertex);
          colours.push(tint.r,tint.g,tint.b);
        }
        if(indexPaving) {
          indexPaving(...faces.slice(0,3));
          indexPaving(...faces.slice(3));
        }
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  geometry.computeVertexNormals(); geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,groundMaterial('road'));
  mesh.name='Cowley Place asphalt footways';
  mesh.renderOrder=-93.5;
  mesh.receiveShadow=true;
  return mesh;
}

export function buildCowleyPlacePaving(r,data,terrain,crossings,indexPaving) {
  if(r.road.id!=='w89477744') return null;
  const junior=data.mapFeatures?.find(f=>f.id==='junior-school');
  const hall=data.mapFeatures?.find(f=>f.id==='big-school');
  if(!junior?.r?.[0] || !hall?.r?.[0] || !r.road.street.pavements.length) return null;
  const hallRing=ringOf(hall.r[0]);
  if(!hallRing.length) return null;
  const south=hallRing.reduce((a,b)=>a[1]>b[1]?a:b);
  // Finish on a whole flag just beyond the southern end of Big School.
  const end=Math.min(r.length,Math.ceil((nearestStation(r,...south)+5)/slab)*slab);
  const wall=ringOf(junior.r[0]);
  const north=wall.findIndex(([x,z])=>Math.hypot(x-16.6,z-10.5)<.5);
  const near=wall[north], far=wall[(north+1)%wall.length];
  const wallEnd=near && far && Math.hypot(far[0]-3.3,far[1]-23.8)<.5 ? Math.min(end,nearestStation(r,...far)) : 0;
  const pos=[],uv=[],col=[],index=[];
  const smooth=THREE.MathUtils.smoothstep;
  const kerbTop=s=>crossings.reduce((top,c)=>Math.min(top,.073+.103*smooth(Math.abs(s-c.s),1.8,3.1)),.176);

  function strip(sign,finish,rows,firstCourse,point) {
    // Adjacent courses share all half-flag sections even where their joints
    // are staggered. This keeps the surface closed over the measured slope.
    const cuts=new Set([0,finish,...r.stations.filter(s=>s>0&&s<finish)]);
    if(wallEnd>0 && wallEnd<finish) cuts.add(wallEnd);
    for(let i=1;i*slab/2<finish;i++) cuts.add(i*slab/2);
    for(const c of crossings) for(const d of [-3.1,-1.8,1.8,3.1]) {
      if(c.s+d>0 && c.s+d<finish) cuts.add(c.s+d);
    }
    const stations=[...cuts].sort((a,b)=>a-b);
    for(let j=1;j<stations.length;j++) for(let row=0;row<rows;row++) {
      const a=stations[j-1], b=stations[j], course=firstCourse+row, shift=(course%2)*.5;
      const stone=Math.floor((a+b)/(2*slab)+shift);
      const tint=(stone+course*11+sign)%23===3 ? repair :
        tones[(stone*3+Math.floor(stone/5)+course*5+(sign+1))%tones.length];
      const i=pos.length/3;
      for(const [s,side] of [[a,0],[a,1],[b,0],[b,1]]) {
        const [x,z,rise]=point(s,(row+side)/rows);
        pos.push(x,terrain.height(x,z)+rise,z);
        uv.push(s/slab+shift-stone,side);
        col.push(tint.r,tint.g,tint.b);
      }
      if(sign>0) index.push(i,i+2,i+1,i+1,i+2,i+3);
      else index.push(i,i+1,i+2,i+1,i+3,i+2);
    }
  }

  for(const side of r.road.street.pavements) {
    const sign=side==='left'?1:-1;
    strip(sign,end,3,0,(s,t)=>{
      const depth=THREE.MathUtils.lerp(kerbWidth,width,t);
      const blend=smooth(s,0,1.5);
      const rise=.052+(kerbTop(s)-.052)*(1-t)*blend;
      return [...r.at(s,sign*(r.half+depth)),rise];
    });
  }

  // Between the zebra and the three street gables, flags reach the masonry.
  // Fit the cut course to the mapped face and stop at its two corners.
  if(wallEnd>0 && r.road.street.pavements.includes('right')) {
    strip(-1,wallEnd,4,3,(s,t)=>{
      const [x,z]=r.at(s,-r.half-width), f=s/wallEnd;
      const wallX=THREE.MathUtils.lerp(near[0],far[0],f), wallZ=THREE.MathUtils.lerp(near[1],far[1],f);
      return [THREE.MathUtils.lerp(x,wallX,t),THREE.MathUtils.lerp(z,wallZ,t),.052];
    });
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  if(indexPaving) {
    const vertices=geo.getAttribute('position');
    const points=Array.from({length:vertices.count},(_,i)=>[vertices.getX(i),vertices.getY(i),vertices.getZ(i)]);
    for(let i=0;i<index.length;i+=3) indexPaving(points[index[i]],points[index[i+1]],points[index[i+2]]);
  }
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,flagMaterial());
  mesh.name='Cowley Place frontage flags';
  mesh.renderOrder=-93.5; // after general pavement, before carriageway and markings
  mesh.receiveShadow=true;
  return {meshes:[mesh,southernFootways(r,end,terrain,kerbTop,indexPaving)],kerbTop};
}
