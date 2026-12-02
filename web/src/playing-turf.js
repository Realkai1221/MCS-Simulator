import * as THREE from 'three';

let pileTexture;

// One seamless metre of short fibres, with a coarse channel for variations in
// the cut. Mipmapping averages individual tips when looking across the field.
function turfTexture() {
  if(pileTexture) return pileTexture;
  const size=128, pixels=new Uint8Array(size*size*2);
  let seed=2022014;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<pixels.length;i+=2) {
    pixels[i]=86+random()*48;
    pixels[i+1]=120;
  }
  for(let i=0;i<8500;i++) {
    const x=random()*size,z=random()*size,length=1.4+random()*4.6;
    const angle=-.65+random()*1.3, dx=Math.sin(angle),dz=Math.cos(angle);
    const light=83+random()*115;
    for(let j=0;j<length;j++) {
      const px=(Math.floor(x+j*dx)+size)%size,pz=Math.floor(z+j*dz)%size;
      pixels[2*(pz*size+px)]=light+15*j/length;
    }
  }
  for(let z=0;z<size;z++) for(let x=0;x<size;x++) {
    const u=x*2*Math.PI/size,v=z*2*Math.PI/size;
    pixels[2*(z*size+x)+1]=128+30*Math.sin(2*u+v+.8*Math.sin(v))
      +24*Math.sin(u-3*v)+14*Math.cos(3*u+2*v);
  }
  pileTexture=new THREE.DataTexture(pixels,size,size,THREE.RGFormat);
  pileTexture.name='Close-cut playing turf';
  pileTexture.wrapS=pileTexture.wrapT=THREE.RepeatWrapping;
  pileTexture.magFilter=THREE.LinearFilter;
  pileTexture.minFilter=THREE.LinearMipmapLinearFilter;
  pileTexture.generateMipmaps=true;
  pileTexture.anisotropy=4;
  pileTexture.needsUpdate=true;
  return pileTexture;
}

export function addTurfSampling(shader) {
  shader.uniforms.playingPile={value:turfTexture()};
  shader.vertexShader='varying vec2 turfXZ;\n'+shader.vertexShader.replace(
    '#include <project_vertex>','turfXZ=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>');
  shader.fragmentShader=`varying vec2 turfXZ;
    uniform sampler2D playingPile;
    float sward(vec2 p) {
      vec2 uv=vec2(dot(p,vec2(.875,-.485)),dot(p,vec2(.485,.875)));
      float tips=texture2D(playingPile,uv*.96).r;
      float thatch=texture2D(playingPile,uv*.087).g;
      float heads=texture2D(playingPile,vec2(-uv.y,uv.x)*.37).r;
      return 1.+.58*(tips-.52)+.19*(heads-.52)+.26*(thatch-.5);
    }
  `+shader.fragmentShader;
}

export function turfMaterial(surface) {
  const material=new THREE.MeshLambertMaterial({vertexColors:true,depthTest:false,depthWrite:false});
  const summer={value:0};
  if(surface==='outfield') material.userData.summer=summer;
  material.customProgramCacheKey=()=>'chch-sports-'+surface;
  material.onBeforeCompile=shader=>{
    addTurfSampling(shader);
    let finish='diffuseColor.rgb *= sward(turfXZ);';
    if(surface==='outfield') {
      shader.uniforms.summerSquare=summer;
      shader.fragmentShader='uniform float summerSquare;\n'+shader.fragmentShader;
      finish=`
        vec2 fromSquare=turfXZ-vec2(36.5,329.);
        vec2 local=vec2(dot(fromSquare,vec2(.87462,-.48481)),dot(fromSquare,vec2(.48481,.87462)));
        float mower=sin(local.y*1.04+.08*sin(local.x*.095));
        diffuseColor.rgb*=1.+.065*smoothstep(-.25,.25,mower);
        if(summerSquare>.5 && abs(local.x)<18.5 && abs(local.y)<14.) {
          float margin=min(18.5-abs(local.x),14.-abs(local.y));
          float wickets=smoothstep(-.15,.15,cos(local.x*1.03));
          vec3 cut=vec3(.202,.275,.117)*(1.+.10*wickets);
          float strip=min(1.525-abs(local.x),12.-abs(local.y));
          float ends=smoothstep(6.4,10.0,abs(local.y))*exp(-abs(local.x)*1.45);
          vec3 rolled=mix(vec3(.395,.347,.184),vec3(.317,.235,.130),ends);
          cut=mix(cut,rolled,smoothstep(-.10,.10,strip));
          diffuseColor.rgb=mix(diffuseColor.rgb,cut,smoothstep(0.,.75,margin));
        }
        diffuseColor.rgb*=sward(turfXZ);`;
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',
      '#include <alphamap_fragment>\n'+finish);
  };
  return material;
}
