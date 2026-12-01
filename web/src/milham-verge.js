import * as THREE from 'three';
import {FlatBuilder, pointInRing, rgb} from './geom.js';
import {seededRandom} from './world-art.js';

// Outer edges of the existing turf and tree bed, joined at their two intersections.
const treeBed=[[32.1255,22.0495],[32.1,21.85],[32.35,10.7],[33.7,5.2],[35.2,4.05],[36.7,4.23],
  [37.9,6.4],[39.15,11.8],[40.4,17.75],[40.5,22.9],[40.3512,23.0161],[40.51,24.14],
  [39.2,25.50],[17.6,25.52],[17.52,22.9],[28.7,22.67],[32.08,22.08]];
const shrubBed=[[46.70,24.01],[48.41,22.64],[52.85,21.72],[55.39,22.48],
  [56.34,23.86],[55.5,25.29],[46.70,25.28]];
const trunkT=38.3,trunkN=22.20,surfaceRise=.061;
const tau=Math.PI*2;
const clamp=value=>Math.max(0,Math.min(1,value));

function edgeDistance(t,n,ring) {
  let least=Infinity;
  for(let j=0;j<ring.length;j++) {
    const [a,b]=ring[j], [c,d]=ring[(j+1)%ring.length], x=c-a, z=d-b;
    const f=clamp(((t-a)*x+(n-b)*z)/(x*x+z*z));
    least=Math.min(least,(t-a-f*x)**2+(n-b-f*z)**2);
  }
  return Math.sqrt(least);
}

function texture(pixels,w,h,repeat=false) {
  const map=new THREE.DataTexture(pixels,w,h);
  map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true; map.needsUpdate=true;
  if(repeat) map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}

// This small non-repeating colour field describes the whole site in court coordinates.
// A separate repeating centimetre-scale grain survives a pavement-height close-up.
function earthMaterial() {
  const random=seededRandom(84325), fields=Float32Array.from({length:1024},random);
  const noise=(x,z)=>{
    const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz;
    const u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
    const get=(a,b)=>fields[((iz+b)&31)*32+((ix+a)&31)];
    return (get(0,0)*(1-u)+get(1,0)*u)*(1-v)+(get(0,1)*(1-u)+get(1,1)*u)*v;
  };
  const w=192,h=112,pixels=new Uint8ClampedArray(w*h*4);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
    const t=16+(i+.5)*42/w,n=3+(j+.5)*24/h,ring=t<44?treeBed:shrubBed;
    const large=noise(t*.65,n*.65), small=noise(t*2.7,n*2.7);
    const trunk=Math.hypot((t-trunkT)/4.2,(n-trunkN)/3.3);
    const hedge=Math.hypot(Math.max(t-34.2,19-t,0)/2.7,(n-24.43)/1.55);
    const soil=clamp(1.48-Math.min(trunk,hedge,t>45?.8:4)+(large-.5)*1.3+(small-.5)*.62);
    const shade=(large-.5)*23+(small-.5)*13;
    const k=(j*w+i)*4;
    pixels[k]=128-13*soil+shade; pixels[k+1]=143-46*soil+shade; pixels[k+2]=91-18*soil+shade*.77;
    const edge=edgeDistance(t,n,ring)*(pointInRing(t,n,ring)?1:-1);
    pixels[k+3]=255*clamp((edge-.04+.16*(small-.5))/.28);
  }
  const map=texture(new Uint8Array(pixels.buffer),w,h);
  map.colorSpace=THREE.SRGBColorSpace;
  const side=128,dust=new Uint8ClampedArray(side*side*4);
  for(let i=0;i<dust.length;i+=4) {
    const x=(i/4)%side, y=Math.floor(i/(4*side));
    const scatter=(random()-.5)*40+(noise(x/8,y/8)-.5)*28;
    dust[i]=126+scatter; dust[i+1]=126+scatter; dust[i+3]=255;
  }
  // Tiny pointed grass blades and decomposing leaves; wrap the marks across tile edges.
  for(let k=0;k<560;k++) {
    const x=random()*side,y=random()*side,angle=tau*random(),c=Math.cos(angle),s=Math.sin(angle);
    const litter=k<62, length=(litter?1.4:.8)+random()*(litter?2.3:1.8);
    const width=litter?.65+random()*.65:.43, tone=(random()-.40)*85;
    for(let v=-4;v<=4;v++) for(let u=-4;u<=4;u++) {
      if(Math.abs(u*c+v*s)/length+Math.abs(-u*s+v*c)/width>=1) continue;
      const ix=(Math.floor(x)+u+side)%side,iy=(Math.floor(y)+v+side)%side,p=4*(iy*side+ix);
      dust[p+(litter?1:0)]+=tone;
      if(litter) dust[p+2]=80+random()*110;
    }
  }
  const grain=texture(new Uint8Array(dust.buffer),side,side,true);
  const material=new THREE.MeshLambertMaterial({map,depthTest:false,depthWrite:false,
    blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  material.onBeforeCompile=shader=>{
    shader.uniforms.vergeGrain={value:grain};
    shader.fragmentShader='uniform sampler2D vergeGrain;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 grain=texture2D(vergeGrain,vMapUv*vec2(42.,24.)/1.52).rgb;
      diffuseColor.a=smoothstep(.22,.78,diffuseColor.a+(grain.r-.5)*.92);
      float soil=smoothstep(.74,1.13,diffuseColor.r/max(.01,diffuseColor.g));
      diffuseColor.rgb*=.65+.70*mix(grain.r,grain.g,soil);
      diffuseColor.rgb+=vec3(.063,.035,.009)*grain.b*soil;
    `);
  };
  material.customProgramCacheKey=()=>'milham-verge-grain';
  material.addEventListener('dispose',()=>{map.dispose();grain.dispose();});
  return material;
}

function plantCover(at,high,surface) {
  const random=seededRandom(39035),pos=[],col=[];
  const leaves=['#8b7752','#70583b','#a68d60','#8f6c42','#827958'];
  const foliage=['#506638','#628048','#75864b','#6e8043','#829255'];
  function triangle(a,b,c,color,shade) {
    const tint=rgb(color,shade);
    for(const p of [a,b,c]) {pos.push(...p);col.push(...tint);}
  }
  // Sample the actual subdivided earth triangles so litter lies on the visible grade.
  function ground(t,n) {
    const [x,z]=at(t,n),p=surface.p;
    for(let i=0;i<p.length;i+=9) {
      const ax=p[i],az=p[i+2],bx=p[i+3]-ax,bz=p[i+5]-az,cx=p[i+6]-ax,cz=p[i+8]-az;
      const dx=x-ax,dz=z-az,det=bx*cz-bz*cx;
      const b=(dx*cz-dz*cx)/det,c=(bx*dz-bz*dx)/det;
      if(b>=-.00001 && c>=-.00001 && b+c<=1.00001) return p[i+1]+b*(p[i+4]-p[i+1])+c*(p[i+7]-p[i+1]);
    }
    // Floating-point edge cases use the same surveyed height and lift as the bed.
    return surface.terrain.height(x,z)+surfaceRise;
  }
  function folded(t,n,a,length,width,crest,tipY,color) {
    const c=Math.cos(a),s=Math.sin(a);
    function point(u,v,h) {
      const tt=t+u*c-v*s, nn=n+u*s+v*c, [x,z]=at(tt,nn);
      return [x,ground(tt,nn)+h,z];
    }
    const base=point(0,0,.012),left=point(length*.55,width,crest*.66+.012);
    const right=point(length*.42,-width,crest*.46+.012),tip=point(length,0,tipY+.013);
    triangle(base,left,tip,color,.88); triangle(base,tip,right,color,1.06);
  }
  function inBed(t,n,margin) {
    const ring=t<44?treeBed:shrubBed;
    return pointInRing(t,n,ring) && edgeDistance(t,n,ring)>margin;
  }
  for(let i=0;i<(high?245:135);i++) {
    const a=random()*tau,r=Math.sqrt(random()),belt=random()>.64;
    const t=belt?18.0+random()*17.5:trunkT+r*4.55*Math.cos(a);
    const n=belt?24.15+(random()-.5)*2.2:trunkN+r*3.65*Math.sin(a);
    if(!inBed(t,n,.20) || Math.hypot(t-trunkT,n-trunkN)<.41) continue;
    folded(t,n,tau*random(),.055+.091*random(),.015+.021*random(),
      .008+.024*random(),.002+.015*random(),leaves[Math.floor(random()*leaves.length)]);
  }
  const colonies=[[38.9,22.6],[36.8,24.65],[35.1,21.5],[32.65,23.55],[31.2,24.9],[26.3,23.35],
    [21.65,25.15],[37.9,17.4],[35.2,12.4],[34.8,7.5],[49.7,24],[53.8,24.5]];
  for(const [ct,cn] of colonies) {
    const dense=ct>32 && cn>20, clumps=dense?(high?6:4):(high?4:2);
    const broad=random()>.37 && cn>19;
    for(let k=0;k<clumps;k++) {
      const a=random()*tau,r=.72*Math.sqrt(random()),t=ct+r*Math.cos(a),n=cn+r*.65*Math.sin(a);
      if(!inBed(t,n,.31)) continue;
      const phase=random()*tau,blades=broad?5:6,scale=.65+random()*.65;
      for(let j=0;j<blades;j++) {
        const length=(broad?.09:.065)+random()*(broad?.11:.10);
        const height=(broad?.085:.13)+random()*.10;
        folded(t,n,phase+tau*j/blades+(random()-.5)*.64,length*scale,
          (broad?.029:.012)*scale,height*scale,(broad?.50:.92)*height*scale,foliage[(j+k)%foliage.length]);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name='Milham Ford fallen leaves and verge plants';mesh.receiveShadow=true;
  return mesh;
}

export function drawMilhamVerge(group,terrain,at,{quality='high',season='summer'}={}) {
  const high=quality!=='low', surface=new FlatBuilder(terrain.bounds?terrain:{...terrain,bounds:[-Infinity,-Infinity,Infinity,Infinity]},high?2.1:3.2);
  for(const ring of [treeBed,shrubBed]) surface.poly([ring.map(([t,n])=>at(t,n))],surfaceRise,[1,1,1]);
  const earth=surface.mesh(earthMaterial(),-67); earth.name='Milham Ford bankside turf and leaf litter';earth.frustumCulled=true;
  const [x0,z0]=at(0,0),[xt,zt]=at(1,0),[xn,zn]=at(0,1),uv=[];
  for(let i=0;i<surface.p.length;i+=3) {
    const x=surface.p[i]-x0,z=surface.p[i+2]-z0;
    uv.push((x*(xt-x0)+z*(zt-z0)-16)/42,(x*(xn-x0)+z*(zn-z0)-3)/24);
  }
  earth.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const cover=plantCover(at,high,surface);
  group.add(earth,cover);
  const tones={spring:['#edf2da','#e7f0c7'],summer:['#ffffff','#ffffff'],
    autumn:['#ecddb9','#e5c68d'],winter:['#d9d8c3','#ccbd9f']};
  function setSeason(name) {
    const [soil,leaves]=tones[name]??tones.summer;
    earth.material.color.set(soil); cover.material.color.set(leaves);
  }
  setSeason(season);
  return {setSeason};
}
