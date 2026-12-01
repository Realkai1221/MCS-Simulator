import * as THREE from 'three';
import {crownMaterial} from './foliage.js';
import {seededRandom} from './world-art.js';

const leafColours={
  spring:['#a6b86b','#91a356','#b2be78','#819959'],
  summer:['#618049','#536f43','#738c50','#829a5c'],
  autumn:['#a5914b','#c4a05c','#977644','#9b9654'],
};
const tau=2*Math.PI;

function barkMaterial() {
  // Long, tapering bark fissures are painted into a small repeating linear map.
  const width=96,height=96, pixels=new Uint8Array(width*height*4), random=seededRandom(76215);
  const grooves=Array.from({length:24},()=>[random()*width,random()*tau,.5+random()*1.5,random()*tau]);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const t=tau*y/height;
    let light=.91+.055*random();
    for(const [offset,phase,amp,end] of grooves) {
      const line=offset+amp*Math.sin(t+phase)+.65*Math.sin(2*t+end);
      const d=Math.abs(THREE.MathUtils.euclideanModulo(x-line+width/2,width)-width/2);
      light-=.34*Math.max(0,1-d/1.4)*Math.max(0,Math.sin(t+end));
    }
    const i=4*(y*width+x), v=Math.round(255*light);
    pixels[i]=v; pixels[i+1]=v; pixels[i+2]=v; pixels[i+3]=255;
  }
  const tex=new THREE.DataTexture(pixels,width,height);
  tex.wrapT=tex.wrapS=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true; tex.needsUpdate=true;
  const material=new THREE.MeshLambertMaterial({vertexColors:true,map:tex});
  material.addEventListener('dispose',()=>tex.dispose());
  return material;
}

// Keep the live forks visible between terminal groups. Each group describes
// one spray of leaves on a bough, with lobes formed by the attached shoots.
function sprayGeometry(high) {
  const g=new THREE.SphereGeometry(1,high?9:7,high?5:4);
  const p=g.getAttribute('position'), normal=g.getAttribute('normal'), v=new THREE.Vector3(), colours=[];
  for(let i=0;i<p.count;i++) {
    v.fromBufferAttribute(p,i);
    const lobe=Math.sin(5.8*v.x+1.4*v.z)*Math.cos(3.6*v.y-2.8*v.z);
    const reach=1+.15*lobe+.06*Math.cos(6*v.z+3*v.y);
    p.setXYZ(i,v.x*reach,v.y*reach,v.z*reach);
    normal.setXYZ(i,v.x,v.y,v.z);
    const tone=.78+.17*v.y+.06*lobe;
    colours.push(tone,tone*1.015,tone*.96);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  g.computeBoundingSphere();
  return g;
}

export function drawJuniorGardenTrees(parent,placements,terrain,quality='high',season='summer',label='Junior School garden',foliage) {
  const high=quality!=='low', p=[], n=[], uv=[], colours=[], indices=[], sprays=[];
  const bark=new THREE.Color(), tangent=new THREE.Vector3(), axis=new THREE.Vector3(), cross=new THREE.Vector3();

  // Transport the cross section around each bend; there are no cylindrical
  // end faces or overlapping collars to catch the light at a fork.
  function limb(path,radii,sides,phase,wood,rootFlare=false) {
    const first=p.length/3, rings=sides+1;
    let length=0;
    axis.set(Math.cos(phase),0,Math.sin(phase));
    for(let k=0;k<path.length;k++) {
      const pos=path[k];
      if(k) length+=pos.distanceTo(path[k-1]);
      tangent.subVectors(path[Math.min(path.length-1,k+1)],path[Math.max(0,k-1)]).normalize();
      axis.addScaledVector(tangent,-axis.dot(tangent)).normalize();
      cross.crossVectors(tangent,axis);
      for(let j=0;j<=sides;j++) {
        const a=tau*j/sides, ca=Math.cos(a), sa=Math.sin(a);
        const nx=ca*axis.x+sa*cross.x, ny=ca*axis.y+sa*cross.y, nz=ca*axis.z+sa*cross.z;
        const furrow=.5+.5*Math.cos(5*a+phase), flare=rootFlare&&k<2?(k===0?.30:.15):.035;
        const r=radii[k]*(1+flare*furrow);
        p.push(pos.x+nx*r,pos.y+ny*r,pos.z+nz*r); n.push(nx,ny,nz);
        uv.push(j/sides,phase+length/2.9);
        const tone=.85+.16*furrow+.035*Math.sin(.8*length+a);
        colours.push(wood.r*tone,wood.g*tone,wood.b*tone);
        if(k && j) {
          const d=first+k*rings+j, b=d-rings;
          indices.push(b-1,b,d-1,b,d,d-1);
        }
      }
    }
  }

  for(const [i,tree] of placements.entries()) {
    const {x,z,height:h,radius:r}=tree, ground=terrain.height(x,z), random=seededRandom(61547+i*139);
    const yaw=-(tree.yaw??0)+i*.92, girth=Math.min(h*.021,r*.115);
    const axisAt=f=>new THREE.Vector3(x+r*f*(.11*Math.sin(f*4+yaw)+.08*Math.cos(yaw)),
      ground+h*f,z+r*f*(.13*Math.cos(f*4+yaw)-.035));
    const offset=(o,a,d,y,side=0)=>new THREE.Vector3(o.x+Math.cos(a)*d-Math.sin(a)*side,
      o.y+y,o.z+Math.sin(a)*d+Math.cos(a)*side);
    const rel=(a,b,t)=>a.clone().lerp(b,t);
    const wood=bark.set(tree.bark ?? ['#a2957e','#9b907b','#927f67'][i%3]);
    const stem=[-.013,.014,.065,.19,.33,.49,.66,.79,.89,.98].map(axisAt);
    limb(stem,[1.50,1.29,1.04,.91,.81,.67,.49,.31,.15,.023].map(v=>v*girth),high?13:10,yaw,wood,true);

    function leaves(centre,angle,size,depth,vertical) {
      // Reserve the measured tree top for the summer leader.
      const spread=tree.leafSpread??1;
      size*=spread; depth*=spread; vertical*=Math.sqrt(spread);
      centre.y=Math.min(centre.y,ground+h-vertical*1.08);
      sprays.push({centre,angle,size,depth,vertical,tilt:(random()-.5)*.42,shade:Math.floor(random()*4),vigour:.75+.25*random()});
    }
    const arms=9;
    for(let j=0;j<arms;j++) {
      const tier=j/(arms-1), a=yaw+j*2.39996+(random()-.5)*.55;
      const origin=axisAt(.20+.60*tier+.025*random());
      const span=r*(.71-.27*tier+.10*random());
      // The lowest scaffolds reach across the lawn. Higher forks climb
      // towards the leader and leave sky between their upper spray tips.
      const incline=.125+.13*THREE.MathUtils.smoothstep(tier,0,.5)-.07*tier;
      const rise=Math.min(h*(incline+.035*random()),ground+h*.87-origin.y);
      const bow=(random()-.5)*.38*span;
      const arm=[origin,offset(origin,a,span*.19,rise*.39,bow*.25),offset(origin,a,span*.43,rise*.77,bow),
        offset(origin,a,span*.72,rise*.95,bow*.65),offset(origin,a,span,rise*(.88+.12*random()),bow*.4)];
      const base=girth*(.57-.27*tier);
      limb(arm,[base,base*.83,base*.66,base*.41,base*.09],high?7:5,a,wood);
      for(let k=0;k<3;k++) {
        const at=rel(arm[k+1],arm[k+2],.32+.35*random()), sign=(j+k)%2 ? -1 : 1;
        const turn=a+sign*(.53+.49*random()), width=r*(.24+.12*random());
        const climb=tree.pendulous ? -h*(.033+.058*random())
          : Math.min(h*(.06+.065*random()),ground+h*.922-at.y);
        const elbow=offset(at,turn,width*.45,climb*.47,sign*width*.12);
        const tip=offset(at,turn,width,climb,sign*width*.06), thick=base*(.35-.05*k);
        limb([at,elbow,tip],[thick,thick*.65,thick*.10],5,turn,wood);
        for(let q=0;q<4;q++) {
          const start=rel(elbow,tip,q/4), twist=turn+(q%2?-1:1)*(.45+random());
          const run=r*(.10+.12*random()), lift=h*(.025+.038*random())*(tree.pendulous ? -2 : 1);
          if(!high && q%2) continue;
          const bend=offset(start,twist,run*.48,lift*.65), end=offset(start,twist,run,lift);
          limb([start,bend,end],[thick*.32,thick*.19,.007],3,twist,wood);
          if(high || q===0) {
            const bud=offset(bend,twist+.78,run*.44,lift*.72);
            limb([bend,bud],[thick*.16,.005],3,twist,wood);
          }
        }
        if(tree.pendulous) {
          const spray=tip.clone();
          spray.y-=.04*h;
          leaves(spray,turn,r*(.21+.085*random()),r*.23,h*(.12+.028*random()));
        } else leaves(tip.clone(),turn,r*(.23+.07*random()),r*(.17+.08*random()),h*(.085+.025*random()));
      }
      leaves(arm[3].clone(),a,r*.34,r*.25,h*.12);
    }
    leaves(axisAt(.925),yaw,r*.32,r*.29,h*.091);
  }

  if(!sprays.length) return {setSeason(){}};
  const geometry=new THREE.BufferGeometry();
  for(const [name,data,size] of [['position',p,3],['normal',n,3],['color',colours,3],['uv',uv,2]])
    geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
  geometry.setIndex(indices); geometry.computeBoundingSphere();
  const timber=new THREE.Mesh(geometry,barkMaterial());
  timber.name=label+' trunks and boughs'; timber.receiveShadow=true; timber.castShadow=true;
  const canopy=new THREE.InstancedMesh(foliage?.geometry ?? sprayGeometry(high),
    foliage?.material ?? crownMaterial(),sprays.length);
  canopy.name=label+' leaf clusters'; canopy.receiveShadow=true; canopy.castShadow=true;
  parent.add(timber,canopy);
  const matrix=new THREE.Matrix4(), scale=new THREE.Vector3(), q=new THREE.Quaternion(), colour=new THREE.Color();
  const rotation=new THREE.Euler(0,0,0,'YXZ');
  function setSeason(name) {
    canopy.visible=name!=='winter';
    if(!canopy.visible) return;
    const palette=leafColours[name]||leafColours.summer;
    sprays.forEach((s,i)=>{
      const growth=name==='spring' ? .43*s.vigour : name==='autumn' ? .88*s.vigour : 1;
      q.setFromEuler(rotation.set(s.tilt*.36,-s.angle,s.tilt));
      scale.set(s.size*growth,s.vertical*growth,s.depth*growth);
      canopy.setMatrixAt(i,matrix.compose(s.centre,q,scale));
      canopy.setColorAt(i,colour.set(palette[s.shade]));
    });
    canopy.instanceColor.needsUpdate=true; canopy.instanceMatrix.needsUpdate=true;
    canopy.computeBoundingSphere(); canopy.computeBoundingBox();
  }
  setSeason(season);
  return {canopy,setSeason};
}
