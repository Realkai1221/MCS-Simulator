import * as THREE from 'three';
import {rgb} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {seededRandom} from './world-art.js';

const start=4.8, finish=52.3, edge=t=>5.29+.0174*t, tau=Math.PI*2;

// The May 2025 ecology survey found mostly beech along the laboratory bank.
// Each shoot in this original tile carries alternating pointed, ribbed leaves.
// R records light on the blade and G picks individual bronze leaves by season.
function beechTexture() {
  const size=128,data=new Uint8Array(size*size*4),random=seededRandom(74935);
  for(let i=0;i<data.length;i+=4) {data[i]=18+24*random();data[i+3]=255;}
  function blade(x,y,angle,length,width,light,bronze) {
    const c=Math.cos(angle),s=Math.sin(angle),r=Math.ceil(length+1);
    for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++) {
      const u=(i*c+j*s)/length,v=(-i*s+j*c)/width;
      if(Math.abs(u)>1 || v*v>(1-u*u)**1.85) continue;
      const px=(Math.floor(x)+i+size)%size,py=(Math.floor(y)+j+size)%size,k=4*(py*size+px);
      const vein=Math.cos(17*u-3*Math.abs(v))*.026+(Math.abs(v)<.10?.075:0);
      data[k]=Math.min(255,(light+.13*(1-v*v)+(v<0?.038:-.040)+vein)*255);
      data[k+1]=bronze;
    }
  }
  for(let k=0;k<195;k++) {
    const x=random()*size,y=random()*size,a=tau*random(),c=Math.cos(a),s=Math.sin(a);
    const light=.16+.51*random(), rank=random();
    for(let j=0;j<5;j++) {
      const side=j%2?1:-1,twig=j*2.45;
      blade(x+c*twig-side*s*2.4,y+s*twig+side*c*2.4,a+side*(.52+.32*random()),
        2.7+random()*2.45,1.45+random()*.86,light+.13*random(),255*(.80*rank+.20*random()));
    }
  }
  const map=new THREE.DataTexture(data,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

const colours={
  spring:['#445332','#849754','#ae925c',.91,'#fbfbe8'],
  summer:['#34432c','#788351','#a68558',.90,'#ffffff'],
  autumn:['#49482e','#9a9158','#a67a49',.52,'#f2e9d3'],
  winter:['#494333','#796e48','#94734e',.28,'#dedec9'],
};

function beechMaterial() {
  const map=beechTexture(),material=new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide});
  const uniforms={beechShade:{value:new THREE.Color()},beechTip:{value:new THREE.Color()},
    beechCopper:{value:new THREE.Color()},bronzeThreshold:{value:.90}};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader='uniform vec3 beechShade, beechTip, beechCopper;\nuniform float bronzeThreshold;\n'
      +shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 leaf=texture2D(map,vMapUv).rg;
        vec3 green=mix(beechShade,beechTip,leaf.r);
        float bronze=smoothstep(bronzeThreshold-.05,bronzeThreshold+.05,leaf.g);
        diffuseColor.rgb*=mix(green,beechCopper*(.52+.66*leaf.r),bronze);
      `);
  };
  material.customProgramCacheKey=()=>'science-lab-beech';
  material.addEventListener('dispose',()=>map.dispose());
  function tint([shade,tip,copper,threshold]) {
    uniforms.beechShade.value.set(shade);uniforms.beechTip.value.set(tip);
    uniforms.beechCopper.value.set(copper);uniforms.bronzeThreshold.value=threshold;
  }
  return {material,tint};
}

function geometry(name,positions,colours,indices,material,uv) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  if(uv) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,material);mesh.name=name;mesh.receiveShadow=true;
  return mesh;
}

function grassBank(point) {
  const p=[],col=[],idx=[],random=seededRandom(52725);
  // The survey has shallow soil beneath the low windows, grass across the bank,
  // then a thinner organic margin directly beneath the hedge.
  const rows=Math.ceil((finish-start)/1.0);
  for(let i=0;i<=rows;i++) {
    const t=start+(finish-start)*i/rows,outer=edge(t),soil=.55+.20*Math.sin(t*.43)+.15*random();
    const profile=[[.025,'#766b53'],[soil,'#877e5e'],[soil+.35,'#82905f'],
      [2.85+.16*Math.sin(t*.45),'#84965d'],[outer-1.54,'#738152'],
      [outer-1.19,'#807453'],[outer-.60,'#76694d'],[outer-.035,'#897b59']];
    const base=p.length/3;
    for(let j=0;j<profile.length;j++) {
      const [n,colour]=profile[j];p.push(...point(t,n,.080));col.push(...rgb(colour,.94+.105*random()));
      if(i && j) {
        const c=base+j,a=c-profile.length-1;
        idx.push(a,c-1,c,a,c,a+1);
      }
    }
  }
  const bank=geometry('Science laboratory grass bank and leaf soil',p,col,idx,groundMaterial('grass'));
  bank.renderOrder=-66;
  return bank;
}

function foliage(point,high,material) {
  const p=[],col=[],uv=[],idx=[],random=seededRandom(61266);
  const first=5.0,count=Math.ceil((finish-first)/(high?.42:.68));
  function vertex(t,n,h,u,v,light) {
    const i=p.length/3;p.push(...point(t,n,h));uv.push(u,v);col.push(light,light,light);return i;
  }
  // A near-vertical clipped face with a rounded shoulder, irregular crown and
  // a thinner, uneven base. Surveyed trees retain their original root positions.
  const section=[[-.9,.11,.55],[-1,.47,.78],[-.94,.82,.86],[-.76,.955,.94],
    [-.44,1,1.04],[.16,1.01,1.05],[.65,.975,1.02],[.90,.91,.95],
    [.98,.77,.90],[1,.42,.85],[.92,.17,.76],[.74,.095,.60]];
  let prev;
  for(let i=0;i<=count;i++) {
    const t=first+(finish-first)*i/count;
    const end=Math.min(1,(t-first)/.65,(finish-t)/.65);
    const centre=edge(t)-.78+.025*Math.sin(t*.81);
    const width=(.57+.032*Math.sin(t*1.3)+.022*random())*(.83+.17*end);
    const h=1.48+.17*(t-first)/(finish-first)+.045*Math.sin(t*.55)+.04*(random()-.5)-.08*(1-end);
    const row=[];let arc=0,prior;
    for(const [d,v,light] of section) {
      const n=centre+width*d+.030*(random()-.5);
      const y=h*v+.024*(random()-.5)+(v<.2?.035*Math.sin(t*1.44):0);
      if(prior) arc+=Math.hypot(n-prior[0],y-prior[1]);
      row.push(vertex(t,n,y,t/.85,arc/.85,light*(.95+.1*random())));prior=[n,y];
    }
    if(prev) for(let j=1;j<row.length;j++) idx.push(prev[j-1],row[j-1],row[j],prev[j-1],row[j],prev[j]);
    if(!i || i===count) {
      // Map the cut end across its own width, independent of the long face.
      const cap=row.map((id,j)=>{
        const k=p.length/3,[d,v,light]=section[j];
        p.push(p[id*3],p[id*3+1],p[id*3+2]);uv.push(width*d/.85,h*v/.85);
        col.push(light*.91,light*.91,light*.91);return k;
      });
      for(let j=1;j+1<cap.length;j++) {
        if(i) idx.push(cap[0],cap[j+1],cap[j]);else idx.push(cap[0],cap[j],cap[j+1]);
      }
    }
    prev=row;
    // Leaf pairs cast a fine outline on the top and streetward shoulder.
    for(let j=0;j<(high?6:3);j++) {
      const tt=THREE.MathUtils.clamp(t+(random()-.5)*.25,first+.12,finish-.12);
      const d=.15+.70*random(),n=centre+width*d;
      const y=h*(1.012-.14*d*d),angle=random()*tau,length=.048+.041*random(),baseUV=t/.85;
      for(const sign of [-1,1]) {
        const c=Math.cos(angle+sign*.59),s=Math.sin(angle+sign*.59),w=length*.25,l=length*.52;
        const rise=.023+.034*random(),a=vertex(tt,n,y-.017,baseUV,.45,.95);
        const l1=vertex(tt+c*l-w*s,n+s*l+w*c,y+rise,baseUV+.03,.49,1.12);
        const b=vertex(tt+c*length,n+s*length,y+rise*.90,baseUV+.07,.51,1.04);
        const r=vertex(tt+c*l+w*s,n+s*l-w*c,y+rise*.68,baseUV+.03,.54,.94);
        idx.push(a,b,l1,a,r,b);
      }
    }
  }
  const mesh=geometry('Science laboratory clipped beech hedge',p,col,idx,material,uv);
  mesh.castShadow=true;return mesh;
}

function underHedge(point,high) {
  const p=[],col=[],idx=[],random=seededRandom(41731);
  function vert(pt,colour) {const i=p.length/3;p.push(...pt);col.push(...colour);return i;}
  // Slender dark iron is mainly glimpsed between the lowest leaves. Three
  // sides per bar retain its profile in oblique views from either pavement.
  function upright(t,n,height,radius,colour) {
    const tint=rgb(colour),base=p.length/3;
    for(const h of [.035,height]) for(let j=0;j<3;j++) {
      const a=tau*j/3;vert(point(t+radius*Math.cos(a),n+radius*Math.sin(a),h),tint);
    }
    for(let j=0;j<3;j++) {const a=base+j,b=base+(j+1)%3;idx.push(a,b,a+3,b,b+3,a+3);}
  }
  const first=5.06,last=finish-.05,bays=25,iron=rgb('#45473d');
  for(let i=0;i<bays;i++) {
    const a=first+(last-first)*i/bays,b=first+(last-first)*(i+1)/bays;
    for(let j=0;j<10;j++) {
      const t=a+(b-a)*j/10;
      upright(t,edge(t)-.245,j?1.23:1.31,j?.012:.026,'#43463d');
    }
    for(const y of [.25,1.05]) {
      const k=p.length/3;
      for(const t of [a,b]) for(const v of [-.015,.015]) vert(point(t,edge(t)-.247,y+v),iron);
      idx.push(k,k+2,k+3,k,k+3,k+1);
    }
  }
  upright(last,edge(last)-.245,1.31,.026,'#43463d');
  const leafColours=['#856945','#987a4d','#977f54','#716646'];
  for(let i=0;i<(high?280:160);i++) {
    const t=first+.14+random()*(last-first-.28);
    const n=random()<.8?edge(t)-(.18+random()*.98):.20+random()*.44;
    const a=random()*tau,c=Math.cos(a),s=Math.sin(a),l=.037+.037*random(),w=l*.37;
    const k=p.length/3,tint=rgb(leafColours[i%4],.91+.18*random());
    for(const [u,v,h] of [[-l,0,.094],[0,w,.105],[l,0,.095],[0,-w,.097]]) {
      vert(point(t+u*c-v*s,n+u*s+v*c,h),tint);
    }
    idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  return geometry('Science laboratory garden iron and fallen beech leaves',p,col,idx,
    new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
}

export function drawScienceLabHedge(group,terrain,at,{quality='high',season='summer'}={}) {
  const point=(t,n,h)=>{
    const [x,z]=at(t,n);return [x,terrain.height(x,z)+h,z];
  };
  const beech=beechMaterial(),bank=grassBank(point);
  group.add(bank,foliage(point,quality!=='low',beech.material),underHedge(point,quality!=='low'));
  function setSeason(name) {
    const palette=colours[name]??colours.summer;
    beech.tint(palette);bank.material.color.set(palette[4]);
  }
  setSeason(season);return {setSeason};
}
