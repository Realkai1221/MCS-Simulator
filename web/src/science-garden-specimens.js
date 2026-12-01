import * as THREE from 'three';
import {rgb} from './geom.js';
import {seededRandom} from './world-art.js';

// Two small crowns marked individually on existing survey 2308-PD-0020.
// The May 2025 habitat plan plots a third, larger tree separately.
const plants=[
  {t:-9.45,n:2.84,height:3.68,spread:1.66,lean:[-.10,.04],bark:'#736e58',rowan:true},
  {t:-10.47,n:-.64,height:4.05,spread:1.71,lean:[-.54,-.72],bark:'#736653',rowan:false},
];
const tau=2*Math.PI;

function sprayMap() {
  const w=128,h=80,bytes=new Uint8Array(w*h*4),random=seededRandom(8081);
  // One pinnate rowan spray and one loose broadleaf shoot. The transparent
  // margin stays green in the mip levels, including where individual leaflets thin out.
  for(let i=0;i<bytes.length;i+=4) {bytes[i]=167;bytes[i+1]=174;bytes[i+2]=133;}
  function ellipse(cx,cy,angle,reach,width,colour) {
    const c=Math.cos(angle),s=Math.sin(angle),r=Math.ceil(reach+1);
    for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++) {
      const x=Math.floor(cx)+i,y=Math.floor(cy)+j;if(x<0 || y<0 || x>=w || y>=h) continue;
      const u=(i*c+j*s)/reach,v=(-i*s+j*c)/width;
      if(Math.abs(u)>1 || Math.abs(v)>(1-u*u)**.83) continue;
      const k=4*(y*w+x),shade=(v<0?.89:1.015)+.04*Math.cos(13*u-4*Math.abs(v));
      bytes[k]=colour[0]*shade;bytes[k+1]=colour[1]*shade;bytes[k+2]=colour[2]*shade;bytes[k+3]=255;
    }
  }
  function stalk(x1,y1,x2,y2) {
    const count=Math.ceil(Math.hypot(x2-x1,y2-y1));
    for(let i=0;i<=count;i++) {
      const f=i/count,x=Math.round(x1+f*(x2-x1)),y=Math.round(y1+f*(y2-y1)),k=4*(y*w+x);
      bytes.set([125,126,88,235],k);
    }
  }
  for(let type=0;type<2;type++) {
    const x0=32+type*64;
    stalk(x0,4,x0-1,62);
    for(let sprig=0;sprig<5;sprig++) {
      const side=sprig%2?-1:1,baseY=15+sprig*8;
      const a=sprig===4?Math.PI*.52:Math.atan2(19,side*23);
      const c=Math.cos(a),s=Math.sin(a),len=sprig===4?20:27;
      stalk(x0,baseY,x0+c*len,baseY+s*len);
      for(let k=1;k<=(type?3:5);k++) {
        const terminal=k===(type?3:5),f=k/(type?3:5);
        const x=x0+c*len*f,y=baseY+s*len*f;
        for(const sign of terminal?[0]:[-1,1]) {
          const angle=a+sign*(type?.88:1.01),r=(type?5.7:3.15)*(.84+random()*.32);
          const pigment=random(),leaf=[172+pigment*40,181+pigment*43,125+pigment*31];
          if(type && sprig===1 && k===3) {leaf[0]+=15;leaf[1]-=20;}
          ellipse(x+r*Math.cos(angle),y+r*Math.sin(angle),angle,r,type?3.04:1.46,leaf);
        }
      }
    }
  }
  const map=new THREE.DataTexture(bytes,w,h);map.colorSpace=THREE.SRGBColorSpace;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;return map;
}

function buffer(positions,colors,indices,uv) {
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  if(uv) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function drawScienceGardenSpecimens(group,terrain,at,{quality='high',season='summer'}={}) {
  const high=quality!=='low',random=seededRandom(39421);
  const wood=[],woodCol=[],woodIdx=[],leaf=[],leafCol=[],leafIdx=[],uv=[];
  const up=new THREE.Vector3(0,1,0),sideAxis=new THREE.Vector3(1,0,0);
  function rod(a,b,ra,rb,shade,sides) {
    const axis=b.clone().sub(a).normalize(),across=axis.clone().cross(Math.abs(axis.y)>.86?sideAxis:up).normalize();
    const around=axis.clone().cross(across),first=wood.length/3;
    for(const [centre,radius] of [[a,ra],[b,rb]]) for(let j=0;j<sides;j++) {
      const phase=tau*j/sides,pt=centre.clone().addScaledVector(across,Math.cos(phase)*radius)
        .addScaledVector(around,Math.sin(phase)*radius);
      wood.push(pt.x,pt.y,pt.z);woodCol.push(...shade);
    }
    for(let j=0;j<sides;j++){
      const k=first+j,l=first+(j+1)%sides;woodIdx.push(k,l,l+sides,k,l+sides,k+sides);
    }
  }
  function spray(base,azimuth,size,rise,plant) {
    const c=Math.cos(azimuth),s=Math.sin(azimuth),dir=new THREE.Vector3(c,rise,s).normalize();
    const across=new THREE.Vector3(-s,0,c),tip=base.clone().addScaledVector(dir,size);
    const tilt=(random()-.5)*.55;across.y=tilt;across.normalize();
    const first=leaf.length/3,tone=rgb(plant.rowan?'#adba86':'#a6b68a',.86+.25*random());
    for(const [end,width] of [[base,-.28],[base,.28],[tip,.42],[tip,-.42]]) {
      const v=end.clone().addScaledVector(across,width*size);
      leaf.push(v.x,v.y,v.z);leafCol.push(...tone);
    }
    const u=plant.rowan?0:.5;
    uv.push(u+.005,.007,u+.495,.007,u+.495,.994,u+.005,.994);
    leafIdx.push(first,first+1,first+2,first,first+2,first+3);
  }
  for(const plant of plants) {
    const [x,z]=at(plant.t,plant.n),ground=terrain.height(x,z),h=plant.height,r=plant.spread;
    const firstWood=wood.length,firstLeaf=leaf.length;
    const [xt,zt]=at(plant.t+plant.lean[0],plant.n+plant.lean[1]);
    const pt=(c,s,rad,v)=>new THREE.Vector3(x+(xt-x)*v+c*rad,ground+h*v,z+(zt-z)*v+s*rad);
    const bark=rgb(plant.bark),twig=rgb('#786951'),young=rgb('#806d50');
    const root=pt(0,0,0,-.018),inclination=random()*tau;
    const c0=Math.cos(inclination),s0=Math.sin(inclination);
    const fork=pt(c0,s0,.085,.26),mid=pt(c0,s0,.16,.53),leader=pt(c0,s0,.33,.82);
    rod(root,fork,.069,.058,bark,6);rod(fork,mid,.058,.045,bark,5);rod(mid,leader,.042,.019,bark,5);
    const n=plant.rowan?7:9;
    for(let i=0;i<n;i++) {
      const a=inclination+i*2.4+.34*random(),c=Math.cos(a),s=Math.sin(a);
      const v=i/(n-1),radius=r*(1.02-.53*v)*(.84+.20*random());
      const attach=Math.max(0,Math.min(1,v+(random()-.5)*.14));
      const base=attach<.52?fork.clone().lerp(mid,attach/.52):mid.clone().lerp(leader,(attach-.52)/.48);
      const curve=(random()-.5)*.60;
      const elbow=pt(Math.cos(a+curve),Math.sin(a+curve),radius*.41,.45+.34*v);
      const knee=pt(c,s,radius*.72,.61+.28*v);
      rod(base,elbow,.033-.013*v,.022,twig,4);rod(elbow,knee,.022,.013,twig,4);
      if(!plant.rowan || i%2===0) spray(knee,a+.24,.30+.19*random(),.12+.62*random(),plant);
      for(let b=0;b<(high?4:3);b++) {
        const turn=a+(b-1.4)*.52+.33*random(),direction=new THREE.Vector3(Math.cos(turn),0,Math.sin(turn));
        const start=b===0?elbow:knee,l=(b===0?.62:.34)*r*(.75+.38*random());
        const end=start.clone().addScaledVector(direction,l);
        end.y+=h*(.065+.095*random()+.03*v);rod(start,end,.012,.004,young,3);
        for(const sign of [-1,1]) {
          const az=turn+sign*(.38+.58*random()),reach=.18+.14*random();
          const foot=end.clone().lerp(start,.08+.34*random());
          const tip=foot.clone().add(new THREE.Vector3(Math.cos(az)*reach,.055+.20*random(),Math.sin(az)*reach));
          rod(foot,tip,.005,.0018,young,3);
          spray(tip,az+.3*(random()-.5),.33+.22*random(),.31+.48*random(),plant);
          if(high || b%2===0) spray(foot,az+sign*.67,.32+.17*random(),.28+.36*random(),plant);
        }
      }
    }
    // Fit the end shoots to the surveyed height without flattening their tips.
    const parts=[[wood,firstWood],[leaf,firstLeaf]];let highest=ground;
    for(const [xyz,first] of parts) for(let i=first+1;i<xyz.length;i+=3) highest=Math.max(highest,xyz[i]);
    const scale=h/(highest-ground);
    for(const [xyz,first] of parts) for(let i=first+1;i<xyz.length;i+=3) xyz[i]=ground+(xyz[i]-ground)*scale;
  }
  const branches=new THREE.Mesh(buffer(wood,woodCol,woodIdx),new THREE.MeshLambertMaterial({vertexColors:true}));
  branches.name='Science garden small deciduous stems';branches.castShadow=high;branches.receiveShadow=true;
  const map=sprayMap(),material=new THREE.MeshLambertMaterial({map,vertexColors:true,alphaTest:.32,side:THREE.DoubleSide});
  material.addEventListener('dispose',()=>map.dispose());
  const leaves=new THREE.Mesh(buffer(leaf,leafCol,leafIdx,uv),material);
  leaves.name='Science garden rowan and small deciduous sprays';leaves.castShadow=high;leaves.receiveShadow=true;
  group.add(branches,leaves);
  function setSeason(name) {
    leaves.visible=name!=='winter';
    material.color.set(name==='autumn'?'#ecc197':name==='spring'?'#ebf2ce':'#ffffff');
  }
  setSeason(season);return {setSeason};
}
