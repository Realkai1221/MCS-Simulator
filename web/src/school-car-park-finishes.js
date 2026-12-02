import * as THREE from 'three';
import {rgb} from './geom.js';
import {parkingLayout} from './parking-layout.js';
import {addBayStencils} from './school-car-park-stencils.js';

const lerp = (a,b,t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
const count = builder => builder.p.length/3;
let sharedGrain;

// A metre of graded stone in binder. Wrap the chips over the tile edges before
// generating mip levels so grazing views and the phone renderer sample the same mix.
export function carParkAggregateMap() {
  if (sharedGrain) return sharedGrain;
  const size=256, data=new Uint8Array(size*size);
  let seed=971;
  const random=() => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for (let i=0;i<data.length;i++) data[i]=80+45*random()+35*random();
  for (let i=0;i<14500;i++) {
    const x=random()*size, y=random()*size, yaw=random()*Math.PI;
    const c=Math.cos(yaw), s=Math.sin(yaw), long=.72+random()**2*2.8;
    const short=long*(.42+.53*random()), shade=random()<.24 ? 48+36*random() : 130+106*random();
    const radius=Math.ceil(long);
    for (let row=-radius;row<=radius;row++) for (let col=-radius;col<=radius;col++) {
      const dx=Math.floor(x)+col+.5-x, dy=Math.floor(y)+row+.5-y;
      const u=Math.abs((c*dx+s*dy)/long), v=Math.abs((c*dy-s*dx)/short);
      const edge=Math.max(u, v, (u+v)*.74);
      if (edge>=1) continue;
      const at=((Math.floor(y)+row+size)%size)*size+(Math.floor(x)+col+size)%size;
      const cover=Math.min(1,(1-edge)*2.7);
      data[at]+=cover*(shade+9*(dx*c+dy*s)/long-data[at]);
    }
  }
  const map=new THREE.DataTexture(data,size,size,THREE.RedFormat);
  map.name='Car park crushed aggregate';
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=4;
  map.needsUpdate=true;
  return sharedGrain=map;
}

// Both yards use the same aggregate in world metres. The playground binder is
// lighter, and the parking finish changes gradually at the ends of the bays.
const yardGrain=`
  float chip = texture2D(carParkGrain,p/.96).r;
  float coarse = patchNoise(p*.28+vec2(43.,8.));
  float fines = texture2D(carParkGrain,vec2(-p.y,p.x)/3.4+vec2(.13,.4)).r;
  float broad = patchNoise(p*.084+vec2(9.,21.));
  float tone = 1. + .26*(coarse-.5) + .24*(broad-.5) + .19*(fines-.5) + .85*(chip-.5);
  vec3 playground = vec3(.165,.169,.168)*tone;`;

const asphaltFragment=yardGrain+`
  diffuseColor.rgb=playground;
  if (vCarParkFinish.x > .5) {
    float backX = p.y < 118.13 ? mix(20.4,21.,clamp((p.y-115.5)/2.63,0.,1.))
                              : mix(21.,22.8,clamp((p.y-118.13)/29.71,0.,1.));
    float southEdge = 147.84 - max(0.,p.x-22.8)*(.74/8.1);
    float insideLot = max(backX-p.x,p.y-southEdge);
    float parking = smoothstep(0.,1.35,insideLot + .12*(coarse-.5));
    float radius = length((p-vec2(.5,140.))*vec2(.95,.87));
    float pass = 2.-smoothstep(.18,1.45,abs(radius-10.7))-smoothstep(.18,1.45,abs(radius-12.3));
    float wear = pass*smoothstep(127.,141.,p.y)*(1.-smoothstep(151.,158.,p.y));
    vec3 asphalt = vColor.rgb*vec3(.64,.70,.77)*(tone-.10*wear);
    diffuseColor.rgb=mix(playground,asphalt,parking);
  }`;

const kingballFragment=yardGrain+`
  float wear = smoothstep(.31,.78,patchNoise(p*.48));
  float exposed = .11 + .28*wear + .48*smoothstep(.60,.82,chip);
  vec3 pigment = vColor.rgb*(.98+.38*(chip-.5)+.11*(coarse-.5));
  diffuseColor.rgb=mix(pigment,playground,exposed);`;

const paintFragment=`
  if (vCarParkFinish.x > .5) {
    float grit = texture2D(carParkGrain,p/.96).r;
    float scuff = texture2D(carParkGrain,vec2(p.y,-p.x)/3.4).r;
    float weather = patchNoise(p*1.7);
    float side = smoothstep(.64,.98,abs(vCarParkFinish.y));
    // Chips expose binder along the rolled edge. Mip filtering retains the full
    // narrow line once the chips fall below a pixel.
    float chip = (1.-smoothstep(.22,.39,grit)) * (.28+1.15*side+.32*scuff);
    float flake = smoothstep(.55,.69,scuff)*(.14+.33*side);
    float cover = clamp(1.-chip-flake, .08, 1.);
    vec3 pigment = vColor.rgb * (.81+.15*weather+.28*(grit-.5));
    diffuseColor.rgb=mix(vec3(.102,.106,.111),pigment,cover);
  }`;

function finishMaterial(material,kind) {
  const fragment={asphalt:asphaltFragment,markings:paintFragment,kingball:kingballFragment}[kind];
  const original=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-school-'+kind;
  material.onBeforeCompile=function(shader,renderer) {
    original.call(this,shader,renderer);
    shader.uniforms.carParkGrain={value:carParkAggregateMap()};
    if(kind!=='kingball') {
      shader.vertexShader='attribute vec2 carParkFinish;\nvarying vec2 vCarParkFinish;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvCarParkFinish = carParkFinish;');
      shader.fragmentShader='varying vec2 vCarParkFinish;\n'+shader.fragmentShader;
    }
    shader.fragmentShader='uniform sampler2D carParkGrain;\n'+shader.fragmentShader
      .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'+fragment);
  };
}

function arrow(details,x,z,yaw) {
  const shape=[[-.14,-1.3],[.14,-1.3],[.14,.26],[.51,.26],[0,1.28],[-.51,.26],[-.14,.26]];
  const c=Math.cos(yaw), s=Math.sin(yaw);
  details.poly([shape.map(([u,v])=>[x+u*c+v*s,z-u*s+v*c])],.06,rgb('#d8d3bf'));
}

// Small flush cast covers visible on the completion photograph. Both sit
// inside the lot, below the level of the paint, in the existing detail batch.
function cover(details,x,z,yaw) {
  const c=Math.cos(yaw), s=Math.sin(yaw);
  const at=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
  const rect=(w,h)=>[at(-w,-h),at(w,-h),at(w,h),at(-w,h)];
  details.poly([rect(.37,.275)],.052,rgb('#514e49'));
  details.poly([rect(.341,.246)],.053,rgb('#756f65'));
  for (let i=-3;i<=3;i++) {
    for (let j=-2;j<=2;j++) {
      const u=i*.081, v=j*.078+(i%2)*.013;
      details.ribbon([at(u-.021,v-.011),at(u+.021,v+.011)],.009,.054,rgb('#898278'),false);
    }
  }
}

// Emit the parking paint once, in the same batch as the courtyard markings.
// Invoke after addInnerSchoolyard and before the mapped lot/apron polygons.
export function addSchoolCarParkFinishes(surface,details,courtPaint) {
  const asphaltStart=count(surface);
  cover(details,8.3,148.8,-1.06);
  cover(details,12.4,151.3,-1.06);
  const paintStart=count(details), edges=[];
  const white=rgb('#e3dfcf');
  function stripe(a,b,width,height,color=white) {
    const start=count(details);
    details.ribbon([a,b],width,height,color,false);
    const dx=b[0]-a[0], dz=b[1]-a[1], scale=2/(Math.hypot(dx,dz)*width);
    for (let i=start*3;i<details.p.length;i+=3) {
      const cross=((details.p[i+2]-a[1])*dx-(details.p[i]-a[0])*dz)*scale;
      edges.push(Math.round(127*THREE.MathUtils.clamp(cross,-1,1)));
    }
  }
  for (const [a,b] of parkingLayout.lines) stripe(a,b,.095,.062);
  const [a,b,c,d]=parkingLayout.accessibleAisle;
  for (let i=0;i<8;i++) {
    stripe(lerp(a,d,i/8),lerp(b,c,(i+1)/8),.08,.063);
    stripe(lerp(b,c,i/8),lerp(a,d,(i+1)/8),.08,.063);
  }
  // The survey also shows larger diamond meshes between the north ends of
  // the two facing rows and the 1928 frontage. The far edges are fitted to
  // the game's existing asphalt, leaving a margin at the building face.
  function endHatch(divider,farBack,farMouth) {
    const [back,mouth]=divider;
    const length=Math.hypot(mouth[0]-back[0],mouth[1]-back[1]);
    const width=Math.hypot(back[0]-farBack[0],back[1]-farBack[1]);
    const point=(u,v)=>lerp(lerp(farBack,farMouth,u),lerp(back,mouth,u),v);
    const step=1.38/length, slope=width/length;
    const faded=rgb('#d6d4c9');
    for (let intercept=-Math.ceil(slope/step)*step; intercept<1; intercept+=step) {
      const low=Math.max(0,-intercept/slope), high=Math.min(1,(1-intercept)/slope);
      if (high-low<.015) continue;
      const u0=intercept+slope*low, u1=intercept+slope*high;
      stripe(point(u0,low),point(u1,high),.072,.063,faded);
      stripe(point(u0,1-low),point(u1,1-high),.072,.063,faded);
    }
    stripe(farBack,farMouth,.075,.063,faded);
    stripe(farMouth,mouth,.075,.063,faded);
  }
  endHatch(parkingLayout.lines[0],[20.40,115.91],[16.17,115.62]);
  endHatch(parkingLayout.lines[14],[1.12,114.57],[7.36,115.08]);
  // Across surveyed bays 24 and 23, the diagonal strokes stop short of their
  // numbers. Endpoints are clipped to the actual dividers rather than the apron.
  const [left,right]=[parkingLayout.lines[6],parkingLayout.lines[8]];
  const at=(u,v)=>lerp(lerp(left[0],right[0],u),lerp(left[1],right[1],u),v);
  for (let i=-2;i<5;i++) {
    const u=i*.22, span=.49, end=.86;
    const v0=Math.max(0,-u/span), v1=Math.min(1,(1-u)/span);
    if (v0<v1) stripe(at(u+span*v0,v0*end),at(u+span*v1,v1*end),.072,.063,rgb('#d5d2c7'));
  }
  arrow(details,10.6,127.4,-.05);
  arrow(details,11.2,146,-1.07);
  addBayStencils(details);
  const paintEnd=count(details);
  return {
    applyTo(mesh,builder) {
      if (builder===courtPaint) {
        finishMaterial(mesh.material,'kingball');
        return;
      }
      if (builder!==surface && builder!==details) return;
      const isAsphalt=builder===surface, vertices=mesh.geometry.getAttribute('position').count;
      const flags=new Int8Array(vertices*2);
      const first=isAsphalt ? asphaltStart : paintStart, end=isAsphalt ? vertices : paintEnd;
      for (let i=first;i<end;i++) {
        flags[i*2]=127;
        if (!isAsphalt) flags[i*2+1]=edges[i-first] ?? 0;
      }
      mesh.geometry.setAttribute('carParkFinish',new THREE.BufferAttribute(flags,2,true));
      finishMaterial(mesh.material,isAsphalt ? 'asphalt' : 'markings');
    }
  };
}
