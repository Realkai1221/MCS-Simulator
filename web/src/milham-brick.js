import * as THREE from 'three';
import {seededRandom} from './world-art.js';

// Eight 225 x 75 mm courses repeat in both directions. A separate relief
// channel gives the rounded arrises and raked joints a response to night lighting.
function brickMaterial() {
  const width=512,height=256, colour=new Uint8Array(width*height*4), relief=new Uint8Array(width*height);
  const random=seededRandom(41981);
  const palette=[[154,85,65],[159,92,70],[167,96,71],[143,83,67],
    [156,91,73],[149,91,77],[165,103,81],[135,79,65]];
  const faces=Array.from({length:64},()=>palette[Math.floor(random()*palette.length)]);
  const grain=Float32Array.from({length:32*16},()=>random()-.5), sandColour=[190,169,141];
  const noise=(x,y)=>grain[(x&31)+(y&15)*32];
  const mix=(a,b,t)=>a+(b-a)*t;
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=y*width+x,row=y>>5, px=(x+(row%2)*32)&511, face=faces[row*8+(px>>6)];
    const fx=px%64+.5,fy=y%32+.5;
    const broad=mix(mix(noise(x>>4,y>>4),noise((x>>4)+1,y>>4),(x&15)/16),
      mix(noise(x>>4,(y>>4)+1),noise((x>>4)+1,(y>>4)+1),(x&15)/16),(y&15)/16);
    const sand=random()-.5, pits=random()<.035 ? random()*17 : 0;
    // Distances in millimetres remain consistent on the non-square texels.
    const edge=Math.min(Math.min(fx,64-fx)*225/64,Math.min(fy,32-fy)*75/32)+sand*1.4+broad*1.8;
    const clay=THREE.MathUtils.smoothstep(edge,3.5,6.1);
    const rise=THREE.MathUtils.smoothstep(edge,3.6,9.0);
    const shade=19*broad+9*sand-pits-8*(1-rise);
    for(let ch=0;ch<3;ch++) {
      const mortar=sandColour[ch]+9*broad+13*sand;
      colour[4*i+ch]=mix(mortar,face[ch]+shade,clay);
    }
    colour[4*i+3]=255;
    relief[i]=32+rise*(180+18*broad+8*sand-pits);
  }
  function texture(pixels,format) {
    const map=new THREE.DataTexture(pixels,width,height,format);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=true; map.anisotropy=4; map.needsUpdate=true;
    return map;
  }
  const map=texture(colour,THREE.RGBAFormat), bumpMap=texture(relief,THREE.RedFormat);
  map.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshLambertMaterial({map,bumpMap,bumpScale:.004,side:THREE.DoubleSide});
  material.addEventListener('dispose',()=>{map.dispose();bumpMap.dispose();});
  return material;
}

export function drawMilhamBrick(group,point) {
  const start=46.75,end=55.51,centre=25.13,half=.15;
  const body=[],uv=[],coping=[],tints=[],tri=[0,1,2,0,2,3];
  const base=point(start,centre,0)[1];
  function wallFace(points,along) {
    for(const i of tri) {
      body.push(...points[i]);
      uv.push(along[i]/1.80,(points[i][1]-base)/.60);
    }
  }
  function capFace(points,tint) {
    for(const i of tri) {
      coping.push(...points[i]);
      tints.push(tint.r,tint.g,tint.b);
    }
  }
  const count=16,bay=(end-start)/count;
  const colours=['#67645a','#6e695b','#645f55','#736b5c','#6a6558'].map(c=>new THREE.Color(c));
  for(let i=0;i<count;i++) {
    const t0=start+i*bay,t1=t0+bay;
    for(const side of [-1,1]) {
      const n=centre+side*half;
      const a=side>0?t0:t1,b=side>0?t1:t0;
      wallFace([point(a,n,-.12),point(a,n,1.51),point(b,n,1.51),point(b,n,-.12)],
        [a-start,a-start,b-start,b-start]);
    }
    // Slightly pitched, overhanging coping slabs have a chamfer at each
    // outside lip. Narrow joints catch shadow between the individual units.
    const profile=[[-.181,1.506],[-.181,1.541],[-.171,1.552],[0,1.564],[.171,1.552],[.181,1.541],[.181,1.506]];
    const cross=t=>profile.map(([n,h])=>point(t,centre+n,h));
    const a=cross(t0+.0024),b=cross(t1-.0024), tint=colours[(i*3+Math.floor(i/4))%colours.length];
    for(let j=1;j<a.length;j++) capFace([a[j-1],b[j-1],b[j],a[j]],tint);
    for(let j=1;j<a.length-1;j++) {
      const k=a.length-1;
      for(const [p,reverse] of [[a,false],[b,true]]) {
        for(const ix of reverse?[k,j-1,j]:[k,j,j-1]) {
          coping.push(...p[ix]); tints.push(tint.r,tint.g,tint.b);
        }
      }
    }
  }
  for(const t of [start,end]) {
    const a=centre+(t===start?-half:half),b=2*centre-a;
    wallFace([point(t,a,-.12),point(t,a,1.51),point(t,b,1.51),point(t,b,-.12)],
      [t-start,t-start,t-start+2*half,t-start+2*half]);
  }
  function mesh(name,positions,attribute,values,size,material) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute(attribute,new THREE.Float32BufferAttribute(values,size));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m=new THREE.Mesh(g,material); m.name=name; m.receiveShadow=true; m.castShadow=true;
    group.add(m);
  }
  mesh('Iffley red brickwork',body,'uv',uv,2,brickMaterial());
  mesh('Iffley weathered coping',coping,'color',tints,3,
    new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
}
