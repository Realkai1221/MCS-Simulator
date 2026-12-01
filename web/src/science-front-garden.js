import * as THREE from 'three';
import {FlatBuilder,rgb} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {drawScienceLabHedge} from './science-lab-hedge.js';
import {drawScienceGardenLeaves} from './science-garden-leaves.js';
import {drawScienceGardenSpecimens} from './science-garden-specimens.js';

// The local axes follow the mapped street elevation and point towards Iffley Road.
const length=Math.hypot(26.2,45.3), dx=26.2/length,dz=45.3/length;
const at=(t,n)=>[56.4+dx*t+dz*n,61.6+dz*t-dx*n];
const rectangle=(t,n,w,d)=>[[t-w/2,n-d/2],[t+w/2,n-d/2],[t+w/2,n+d/2],[t-w/2,n+d/2]];
const outerBed=[[-19.2,4.99],[-2.75,4.99],[-2.75,2.05]];
const backWall=[[-16.9,-2.75],[-14.31,-.14],[-2.78,-.14],[-1.27,-1.63]];
const beds=[[-11.95,-5.17,2.68,1.25],[-8.55,-5.17,2.57,1.25],
  [-14.77,-7.55,1.20,1.26],[-9.2,-7.55,1.18,1.26]];
const pond=[-4.48,-7.30,2.38,2.92];

function courtGround(group,terrain) {
  const grade=terrain.bounds ? terrain : {...terrain,bounds:[18,26,99,115]};
  const turf=new FlatBuilder(grade,1.25), earth=new FlatBuilder(grade,1.25), paving=new FlatBuilder(grade,1.25);
  const ring=points=>points.map(([t,n])=>at(t,n));
  const patch=(layer,outline,height,colour)=>layer.poly([ring(outline)],height,rgb(colour));
  // Lap the turf under the lab bank. Its first row uses a different DTM
  // triangulation and stands 19 mm higher at this shallow viewing angle.
  const edge=[[.00,.035],[5.45,.035],[5.45,5.33],[-2.8,5.17],[-19.30,5.15],[-19.57,1.44],
    [-18.9,-2.36],[-16.33,-4.4],[-15.00,-7.32],[-13.49,-9.91],[-13.35,-13.45],
    [2.42,-13.45],[2.44,-8.02],[-.13,-8.02],[-.13,-4.30],[-.13,-.02]];
  patch(turf,edge,.061,'#819465');
  patch(earth,[[-19.18,4.99],[-19.2,2.95],[-17.6,.84],[-16.52,.39],[-14.6,2.34],[-3.6,2.37],[-2.7,1.31],[-1.05,.94],[-1.8,2.5],[-2.75,5.04]],.070,'#766b53');
  patch(earth,[[-.12,.06], [4.8,.06],[4.8,1.07],[3.04,.82],[2.33,1.55],[.98,1.77],[-.12,1.21]],.073,'#827760');
  patch(earth,[[-16.88,-2.76],[-14.31,-.16],[-2.79,-.16],[-1.33,-1.63],[-1.95,-2.27],[-14.31,-2.27],[-16.56,-3.66]],.073,'#645541');
  // The pale strip turns at the north corner. The four low planting plots
  // sit on finer gravel in its shelter. The outer triangular bank is grass.
  patch(paving,[[-18.47,-5.85],[-14.50,-1.79],[-1.35,-1.79],[-.13,-2.12],[-.13,-7.77],[-1.02,-7.77],[-1.02,-2.97],
    [-14.58,-2.97],[-17.75,-6.58]],.082,'#a7a598');
  patch(earth,[[-17.75,-6.61],[-14.47,-3.02],[-1.03,-3.02],[-1.03,-7.85],[2.40,-8.13],
    [2.40,-11.79],[-12.92,-11.79],[-14.73,-9.81],[-16.19,-9.03]],.077,'#a39b82');
  patch(earth,[[-14.46,-3.03],[-1.05,-3.03],[-1.05,-5.95],[-2.91,-5.95],[-2.91,-4.04],[-14.46,-4.04]],.087,'#66523d');
  // Soil rises inside the street-visible edging and slopes back into the bed.
  for(let i=0;i<17;i++) {
    const a=-19.16+i*16.37/17,b=-19.16+(i+1)*16.37/17;
    const section=t=>[[t,4.93,frontHeight(t)-.06],[t,4.50,frontHeight(t)-.09],[t,3.73,.23],[t,3.35,.075]];
    const left=section(a),right=section(b);
    for(let j=1;j<left.length;j++) {
      const A=left[j-1],B=right[j-1],C=right[j],D=left[j];
      for(const vertex of [A,B,C,A,C,D]) {
        const [x,z]=at(vertex[0],vertex[1]);earth.p.push(x,terrain.height(x,z)+vertex[2],z);earth.c.push(...rgb('#65573f'));
      }
    }
  }
  for(const [t,n,w,d] of beds) patch(earth,rectangle(t,n,w,d),.143,'#66533e');
  const add=(builder,mat,name,order)=>{
    const mesh=builder.mesh(mat,order); mesh.name=name; mesh.frustumCulled=true; group.add(mesh); return mesh;
  };
  const green=add(turf,groundMaterial('grass'),'Science garden angular grass bank',-68);
  const soil=add(earth,groundMaterial('path'),'Science garden gravel and planted soil',-67);
  soil.material.side=THREE.DoubleSide;
  const flags=groundMaterial('path'), original=flags.onBeforeCompile;
  flags.customProgramCacheKey=()=>'science-garden-flags';
  flags.onBeforeCompile=shader=>{
    original(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
      vec2 tile=vec2(dot(groundMetres,vec2(.5007,.8656))/.64,dot(groundMetres,vec2(.8656,-.5007))/.45);
      tile.x+=.5*mod(floor(tile.y),2.);vec2 e=min(fract(tile),1.-fract(tile));
      vec2 seam=1.-smoothstep(vec2(.007),vec2(.013)+min(fwidth(tile),vec2(.12)),e);
      diffuseColor.rgb*=1.-.22*max(seam.x,seam.y)+.068*(groundHash(floor(tile))-.5);`);
  };
  add(paving,flags,'Science garden flag path',-66);
  return green.material;
}

// 0.63 m is the recorded higher stretch. The road-facing plane lies at n=5.16.
function frontHeight(t) { return .49+.11*THREE.MathUtils.smoothstep(t,-19.2,-16.4)+.03*THREE.MathUtils.smoothstep(t,-14,-5); }

function gardenMasonry(group,terrain) {
  const xyz=[],col=[],uv=[],finish=[];
  function quad(vertices,coordinates,tint,kind) {
    const colour=rgb(tint);
    for(const i of [0,1,2,0,2,3]) {xyz.push(...vertices[i]);col.push(...colour);uv.push(...coordinates[i]);finish.push(kind);}
  }
  function wall(line,thickness,top,tint,cap,kind=0,level=null) {
    let along=0;
    for(let k=1;k<line.length;k++) {
      const a=line[k-1],b=line[k],tt=b[0]-a[0],nn=b[1]-a[1],span=Math.hypot(tt,nn);
      const slices=Math.ceil(span/1.05), width=thickness/2;
      function point(s,side,base) {
        const t=a[0]+s*tt-side*nn/span, n=a[1]+s*nn+side*tt/span,[x,z]=at(t,n);
        const y=terrain.height(x,z);
        return [x,base?y+.015:level??y+top(t,n),z];
      }
      for(let i=0;i<slices;i++) {
        const l=i/slices,r=(i+1)/slices,s0=along+l*span,s1=along+r*span;
        const bl=point(l,-width,true),br=point(r,-width,true),tl=point(l,-width,false),tr=point(r,-width,false);
        const fl=point(l,width,true),fr=point(r,width,true),cl=point(l,width,false),cr=point(r,width,false);
        const uvFace=(one,two,three,four)=>[[s0,one[1]],[s1,two[1]],[s1,three[1]],[s0,four[1]]];
        quad([bl,br,tr,tl],uvFace(bl,br,tr,tl),tint,kind);
        quad([cl,cr,fr,fl],uvFace(cl,cr,fr,fl),tint,kind);
        quad([tl,tr,cr,cl],[[s0,0],[s1,0],[s1,thickness],[s0,thickness]],cap,kind===0?1:2);
        if((k===1 && !i) || (k===line.length-1 && i===slices-1)) {
          const vs=k===1&&!i?[cl,fl,bl,tl]:[tr,br,fr,cr];
          quad(vs,[[0,vs[0][1]],[0,vs[1][1]],[thickness,vs[2][1]],[thickness,vs[3][1]]],tint,kind);
        }
      }
      along+=span;
    }
  }
  wall(outerBed,.34,frontHeight,'#85745b','#877c64');
  wall(backWall,.26,()=>.98,'#bba481','#aa9572');
  for(const [t,n,w,d] of beds) {
    const corners=rectangle(t,n,w,d);
    wall([...corners,corners[0]],.085,()=>.17,'#8c8270','#a49880',2);
  }
  const pool=rectangle(...pond),waterY=Math.max(...pool.map(([t,n])=>terrain.height(...at(t,n))))+.145;
  wall([...pool,pool[0]],.14,()=>0,'#8b897e','#b2ac94',2,waterY+.072);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(pond[2],pond[3]),new THREE.MeshPhongMaterial({
    color:'#46635b',specular:'#94aa9e',shininess:48}));
  const [x,z]=at(pond[0],pond[1]);water.position.set(x,waterY,z);
  water.rotation.order='YXZ';water.rotation.set(-Math.PI/2,-Math.atan2(dz,dx),0);
  water.name='Science garden ornamental pond';water.receiveShadow=true; group.add(water);
  const geo=new THREE.BufferGeometry();
  for(const [key,array,size] of [['position',xyz,3],['color',col,3],['uv',uv,2],['finish',finish,1]]) geo.setAttribute(key,new THREE.Float32BufferAttribute(array,size));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  material.customProgramCacheKey=()=>'science-garden-weathered-brick';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float finish; varying float faceType; varying vec2 courseUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfaceType=finish; courseUv=uv;');
    shader.fragmentShader=`varying float faceType; varying vec2 courseUv;
      float brickHash(vec2 p){ vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yxz+33.3);return fract((q.x+q.y)*q.z); }\n`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 cell=courseUv/(faceType<.5?vec2(.219,.075):faceType<1.5?vec2(.077,.33):vec2(.52,.20));
        if(faceType<.5) cell.x+=.5*mod(floor(cell.y),2.);
        vec2 e=min(fract(cell),1.-fract(cell));vec2 fw=min(fwidth(cell),vec2(.48));
        vec2 mortar=1.-smoothstep(vec2(.012,.034)-fw,vec2(.028,.065)+fw,e);
        float grain=brickHash(floor(courseUv*240.))-.5;
        float weather=.07*sin(courseUv.x*2.+courseUv.y*7.)+.045*sin(courseUv.x*8.+courseUv.y*24.);
        diffuseColor.rgb*=1.+.28*(brickHash(floor(cell))-.5)+grain*.10+weather;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.21),.56*max(mortar.x,mortar.y)*(1.-smoothstep(.25,1.2,max(fw.x,fw.y))));`);
  };
  const mesh=new THREE.Mesh(geo,material);mesh.name='Science garden brick beds and coping';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
}

export function drawScienceFrontGarden(scene,data,terrain,{quality='high',season='summer'}={}) {
  const group=new THREE.Group();group.name='Science Block front garden';
  if(!data.buildings?.some(b=>b.id==='w130878463')) return {group,setSeason(){}};
  const turf=courtGround(group,terrain);
  gardenMasonry(group,terrain);
  const lab=drawScienceLabHedge(group,terrain,at,{quality,season});
  const leaves=drawScienceGardenLeaves(group,terrain,at,beds,{quality,season});
  const specimens=drawScienceGardenSpecimens(group,terrain,at,{quality,season});
  const seasonTint={spring:'#edf4dc',summer:'#ffffff',autumn:'#ece2c4',winter:'#d8dcc4'};
  function setSeason(name) {
    turf.color.set(seasonTint[name]??seasonTint.summer);lab.setSeason(name);leaves.setSeason(name);specimens.setSeason(name);
  }
  setSeason(season);scene.add(group);return {group,setSeason};
}
