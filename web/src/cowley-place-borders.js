import * as THREE from 'three';
import {FlatBuilder, rgb} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {drawJuniorGardenTrees} from './junior-garden-trees.js';
import {drawJuniorGardenPlanting} from './junior-garden-planting.js';
import {frontageEdge,frontagePoint} from './school-frontage.js';
import {seededRandom} from './world-art.js';

const tau=2*Math.PI;
const greens=['#476441','#58734b','#688056','#798953'];
const foliage=['#557044','#617c4e','#6e8857','#7d915b'];
const undergrowth=['#3d5945','#526b51','#647856','#70855e'];

// Use one coloured mesh per seasonally independent part of the garden.
function patches() {
  const xyz=[],colors=[];
  function surface(points,tint) {
    const col=rgb(tint);
    for(let i=2;i<points.length;i++) for(const p of [points[0],points[i-1],points[i]]) {
      xyz.push(...p); colors.push(...col);
    }
  }
  function mesh(name) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals(); geometry.computeBoundingSphere();
    const m=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    m.name=name; m.receiveShadow=true; return m;
  }
  return {surface,mesh};
}

// Two staggered rings give the little crowns ragged edges and lit shoulders.
function crown(batch,x,y,z,w,h,d,palette,rng) {
  const phase=rng()*tau, lower=[],upper=[], count=7;
  for(let i=0;i<count;i++) {
    const a=phase+tau*i/count, radius=.86+.18*rng();
    lower.push([x+w*radius*Math.cos(a),y+h*(.31+.18*rng()),z+d*radius*Math.sin(a)]);
    upper.push([x+w*.70*Math.cos(a+.21),y+h*(.68+.14*rng()),z+d*.70*Math.sin(a+.21)]);
  }
  const top=[x+w*.13,y+h,z-d*.05], foot=[x,y,z];
  for(let i=0;i<count;i++) {
    const j=(i+1)%count;
    batch.surface([foot,lower[i],lower[j]],palette[i%2]);
    batch.surface([lower[j],lower[i],upper[i],upper[j]],palette[(i+1)%3]);
    batch.surface([upper[j],upper[i],top],palette[2+(i%2)]);
  }
}

function twig(batch,a,b,radius,colour,tipRadius=radius*.68) {
  const direction=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
  const axial=Math.abs(direction.y)>.8 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0);
  const right=direction.clone().cross(axial).normalize(), up=right.clone().cross(direction);
  const sides=5;
  function ring(p,r) {
    return Array.from({length:sides},(_,i)=>{
      const angle=tau*i/sides;
      return new THREE.Vector3(...p).addScaledVector(right,r*Math.cos(angle))
        .addScaledVector(up,r*Math.sin(angle)).toArray();
    });
  }
  const low=ring(a,radius),top=ring(b,tipRadius);
  for(let i=0;i<sides;i++) batch.surface([low[i],low[(i+1)%sides],top[(i+1)%sides],top[i]],colour);
}

function prunedTree(wood,leaves,terrain,quality) {
  const [x,z]=frontagePoint(5.5,4.0), y=terrain.height(x,z), rng=seededRandom(192831);
  const p=(dx,dy,dz)=>[x+dx,y+dy,z+dz];
  const woodTone=['#625843','#726754','#70644e','#837660'];
  const fork=p(.10,1.23,-.05);
  twig(wood,p(0,.01,0),fork,.145,woodTone[0],.085);
  for(let i=0;i<8;i++) {
    const a=tau*i/8+rng()*.30,c=Math.cos(a),s=Math.sin(a);
    const reach=.69+.40*rng(), height=1.77+.51*rng();
    const elbow=p(c*reach*.55,height-.33,s*reach*.55),knuckle=p(c*reach,height,s*reach);
    twig(wood,fork,elbow,.069,woodTone[i%3]); twig(wood,elbow,knuckle,.052,woodTone[(i+1)%3],.047);
    for(let j=0;j<(quality==='low'?3:5);j++) {
      const dx=c*reach+(rng()-.5)*.65, dz=s*reach+(rng()-.5)*.64;
      const top=p(dx,height+.38+.38*rng(),dz);
      twig(wood,knuckle,top,.019,woodTone[(i+j)%4],.007);
      crown(leaves,top[0],top[1]-.40,top[2],.37,.55,.38,foliage,rng);
    }
  }
}

function rose(batch,bloom,wood,x,y,z,rng,high) {
  const reds=['#a7555f','#bc6371','#cb8590','#c8a094'];
  const tint=reds[Math.floor(rng()*reds.length)];
  const stems=high?4:3;
  for(let i=0;i<stems;i++) {
    const a=tau*i/stems+.55*rng(), c=Math.cos(a),s=Math.sin(a);
    const radius=.16+.12*rng(), height=.43+.40*rng();
    const tx=x+c*radius, tz=z+s*radius;
    twig(wood,[x,y,z],[tx,y+height,tz],.011,'#665d41',.006);
    for(let j=1;j<=3;j++) {
      const f=.21*j, lx=x+c*radius*f,lz=z+s*radius*f;
      const ly=y+height*f, size=.92-.10*j;
      for(const side of [-1,1]) {
        const dx=Math.cos(a+side*1.36),dz=Math.sin(a+side*1.36);
        // A rose leaf is compound. Side leaflets fan from the raised midrib;
        // the larger terminal leaflet catches the light at the shoot tip.
        for(let k=0;k<(high?3:2);k++) {
          const terminal=k===0, spread=terminal?0:(k===1?.75:-.75);
          const dir=a+side*1.36+spread, ex=Math.cos(dir),ez=Math.sin(dir);
          const anchor=terminal?.083:.042, width=(terminal?.042:.032)*size;
          const reach=(terminal?.132:.101)*size, px=lx+dx*anchor,pz=lz+dz*anchor;
          const mx=px+ex*reach*.55,mz=pz+ez*reach*.55;
          const start=[px,ly+.025,pz],tip=[px+ex*reach,ly+.103,pz+ez*reach];
          batch.surface([start,[mx-ez*width,ly+.085,mz+ex*width],tip],greens[(i+j)%4]);
          batch.surface([tip,[mx+ez*width,ly+.072,mz-ex*width],start],greens[(i+j+k+1)%4]);
        }
      }
    }
    if(i===0 || rng()>.40) {
      const core=[tx,y+height-.018,tz], centre=[tx,y+height+.048,tz];
      for(let k=0;k<5;k++) {
        const rad=.048+.012*rng(), angle=tau*(k+.13)/5;
        const edge=t=>[tx+rad*Math.cos(t),y+height+.035+.016*Math.sin(t),tz+rad*Math.sin(t)];
        const l=edge(angle-.59),r=edge(angle+.59);
        bloom.surface([core,r,l],tint);bloom.surface([l,r,centre],k%2?tint:'#d58d90');
      }
    }
  }
}

// The little Georgian front plot has weathered limestone and narrow iron
// uprights, a different scale and finish to the looped garden edging opposite.
function houseRailing(batch,terrain) {
  const origin=[-3.18,38.8], end=[2.00,30.8];
  const dx=end[0]-origin[0], dz=end[1]-origin[1], length=Math.hypot(dx,dz);
  const c=dx/length, s=dz/length;
  const point=(u,v,h)=>{
    const x=origin[0]+c*u-s*v,z=origin[1]+s*u+c*v;
    return [x,terrain.height(x,z)+h,z];
  };
  function course(a,b,low,top,half,tint) {
    const ring=(h)=>[point(a,-half,h),point(b,-half,h),point(b,half,h),point(a,half,h)];
    const lower=ring(low),upper=ring(top);
    for(let i=0;i<4;i++) batch.surface([lower[i],lower[(i+1)%4],upper[(i+1)%4],upper[i]],tint);
    batch.surface(upper,tint);
  }
  const stones=['#979589','#a4a295','#aca89b','#aaa69a'];
  for(const [a,b] of [[0,3.18],[4.53,length]]) {
    const blocks=Math.ceil((b-a)/.77);
    for(let i=0;i<blocks;i++) {
      const u=a+i*(b-a)/blocks,v=a+(i+1)*(b-a)/blocks;
      course(u,v,.016,.28,.15,stones[i%4]); course(u+.007,v-.007,.28,.34,.18,'#b5b1a3');
    }
    for(const h of [.50,1.18]) twig(batch,point(a,0,h),point(b,0,h),.019,'#363b38',.019);
    const pickets=Math.round((b-a)/.157);
    for(let i=0;i<=pickets;i++) {
      const u=a+(b-a)*i/pickets, tip=1.34+(i%2)*.024;
      twig(batch,point(u,0,.33),point(u,0,tip-.075),.019,'#303631',.019);
      twig(batch,point(u,0,tip-.075),point(u,0,tip+.03),.032,'#3f443e',.001);
    }
  }
}

const bigSchoolBed=(u,v)=>[11.15-.47*u+v,40.0+u+.24*v];
const localRing=(frame,uv)=>uv.map(([u,v])=>frame(u,v));

export function drawCowleyPlaceBorders(scene,data,terrain,{quality='high',season='summer'}={}) {
  if(!data.mapFeatures?.some(f=>f.id==='1928-building')) return null;
  const group=new THREE.Group(); group.name='Cowley Place front gardens';
  const measured=terrain.bounds?terrain:null;
  const grass=new FlatBuilder(measured,1.5), soil=new FlatBuilder(measured,1.2);
  const wood=patches(), evergreen=patches(), deciduous=patches(), flowers=patches();
  const high=quality!=='low',rng=seededRandom(192812);
  const paint=(builder,frame,uv,h,tint)=>builder.poly([localRing(frame,uv)],h,rgb(tint));

  // Cut the south end of the lawn to the return of the white cross-wing.
  const lawn=[[-19.7,frontageEdge-.07],[27.18,frontageEdge-.07],[27.18,1.52],[17.00,1.52],
    [16.82,8.0],[-19.7,8.0]];
  paint(grass,frontagePoint,lawn,.082,'#789457');
  paint(soil,frontagePoint,[[-.82,-2.58],[.82,-2.58],[.97,8.14],[-.55,8.14]],.096,'#b5a786');
  // A dark ribbon of soil remains visible between individual rose bushes.
  const frontRoses=frontageEdge+.54;
  for(const [u0,u1,depth] of [[-18.9,-1.04,frontRoses],[1.08,26.8,frontRoses],
    [-18.65,-1.05,7.70],[1.20,16.25,7.70]]) {
    const edge=[];
    for(let u=u0;u<u1;u+=1.3) edge.push([u,depth+.32+.10*Math.sin(u*.74)]);
    edge.push([u1,depth+.32],[u1,depth-.30],[u0,depth-.30]);
    paint(soil,frontagePoint,edge,.096,'#584c3c');
    for(let u=u0+.47;u<u1-.28;u+=1.0+rng()*.28) {
      const [x,z]=frontagePoint(u,depth+.08*(rng()-.5)), y=terrain.height(x,z)+.10;
      rose(deciduous,flowers,wood,x,y,z,rng,high);
    }
  }
  const shrubStrip=(frame,begin,end,depth)=>{
    for(let u=begin;u<end;u+=.81) {
      const [x,z]=frame(u,depth+.16*(rng()-.5)), h=.40+.24*Math.sin(u*.51)**2+.16*rng();
      const y=terrain.height(x,z)+.09;
      crown(evergreen,x,y,z,.51,h,.55,undergrowth,rng);
      if(high) for(let j=0;j<3;j++) {
        const a=tau*(j+rng()*.35)/3;
        crown(evergreen,x+.36*Math.cos(a),y+h*.31,z+.36*Math.sin(a),.22,.29,.23,undergrowth,rng);
      }
    }
  };
  shrubStrip(frontagePoint,-18.3,-10.9,6.45);
  shrubStrip(frontagePoint,17.7,26.3,1.09);
  // The mixed bed on the bend is separate from Big School's lower stair apron.
  const northBed=[[.0,.0],[12.5,.0],[12.5,1.56],[.0,2.15]];
  paint(soil,bigSchoolBed,northBed,.085,'#665642');
  shrubStrip(bigSchoolBed,.65,11.9,1.02);
  const edges=[{points:localRing(bigSchoolBed,[[.42,.18],[5.7,.25],[12.1,.23]]),kind:'perennial',width:.61}];
  drawJuniorGardenPlanting(evergreen,terrain,edges,quality);
  prunedTree(wood,deciduous,terrain,quality);
  if(data.buildings?.some(b=>b.id==='w297562925')) houseRailing(wood,terrain);

  const turf=grass.mesh(groundMaterial('grass'),-67); turf.name='1928 Building front lawn';
  const beds=soil.mesh(groundMaterial('path'),-66); beds.name='Cowley Place warm garden path and soil';
  const branches=wood.mesh('Cowley Place ironwork, pruned tree and rose canes'); branches.castShadow=high;
  const shrubs=evergreen.mesh('Cowley Place evergreen planting');
  const leaf=deciduous.mesh('Cowley Place garden leaves'); leaf.castShadow=high;
  const blooms=flowers.mesh('Cowley Place garden roses');
  group.add(turf,beds,branches,shrubs,leaf,blooms);scene.add(group);
  // The drooping canopy beside the hall and the broad tree farther down the
  // lawn break up the long street elevations in the September 2024 panorama.
  const streetTrees=drawJuniorGardenTrees(group,[
    {x:7.35,z:50.5,height:12.9,radius:4.1,yaw:.7,bark:'#c3ba9e',pendulous:true},
    {x:6.5,z:73.6,height:10.6,radius:4.5,yaw:2.1,bark:'#928575'},
  ],terrain,quality,season,'Cowley Place');
  function setSeason(key) {
    streetTrees.setSeason(key);
    leaf.visible=key!=='winter'; blooms.visible=key==='summer';
    leaf.material.color.set(key==='autumn'?'#dab892':key==='spring'?'#e3efbb':'#ffffff');
    turf.material.color.set(key==='winter'?'#d2d1ba':key==='autumn'?'#e2d3af':'#ffffff');
  }
  setSeason(season);
  return {group,setSeason};
}
