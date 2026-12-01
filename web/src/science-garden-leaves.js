import * as THREE from 'three';
import {crownGeometries} from './foliage.js';
import {seededRandom} from './world-art.js';

// Layer overlapping lance-shaped blades on a repeating tile. A dark pocket
// between neighbouring sprays shows through at the outline of a shrub.
function glossyCoreMaterial() {
  const size=128,pixels=new Uint8Array(size*size*4),random=seededRandom(8235);
  for(let i=0;i<pixels.length;i+=4) pixels.set([53,65,59,30],i);
  function blade(x,y,angle,length,width,tone) {
    const c=Math.cos(angle),s=Math.sin(angle),reach=Math.ceil(length+1);
    for(let j=-reach;j<=reach;j++) for(let i=-reach;i<=reach;i++) {
      const u=(i*c+j*s)/length, v=(-i*s+j*c)/width-.11*Math.sin(3*u);
      if(Math.abs(u)>=1 || Math.abs(v)>(1-u*u)**1.06) continue;
      const pixel=4*(((Math.floor(y)+j+size)%size)*size+(Math.floor(x)+i+size)%size);
      const rib=Math.max(0,1-8*Math.abs(v)), vein=Math.max(0,Math.cos(16*u-5*Math.abs(v)))**8;
      const value=tone+(v>0?15:-25)+23*rib+11*vein+14*Math.sin((u+1)*1.57);
      pixels[pixel]=value*.94; pixels[pixel+1]=value; pixels[pixel+2]=value*.91; pixels[pixel+3]=255;
    }
  }
  for(let i=0;i<155;i++) {
    const x=random()*size,y=random()*size,a=random()*2*Math.PI,light=83+random()*112;
    for(let j=0;j<5;j++) {
      const side=j%2?1:-1, u=j*2.4, v=side*1.9;
      blade(x+Math.cos(a)*u-Math.sin(a)*v,y+Math.sin(a)*u+Math.cos(a)*v,
        a+side*(.56+random()*.39),4.6+random()*4.9,1.7+random()*1.8,light+random()*12);
    }
  }
  const map=new THREE.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping; map.repeat.set(2,1);
  map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true; map.needsUpdate=true;
  const material=new THREE.MeshPhongMaterial({map,bumpMap:map,bumpScale:.012,alphaTest:.44,
    vertexColors:true,specular:'#394b37',shininess:18});
  material.addEventListener('dispose',()=>map.dispose());return material;
}

// A short branch for the face of the evergreen border. At phone resolution
// one alpha-tested card carries a dozen distinct leaves without tessellating them.
function branchCardMaterial() {
  const size=128,pixels=new Uint8Array(size*size*4);
  for(let i=0;i<pixels.length;i+=4) pixels.set([176,182,164,0],i);
  function ink(x,y,tone,alpha) {
    if(x<0 || y<0 || x>=size || y>=size) return;
    const p=(y*size+x)*4;
    pixels[p]=Math.min(255,tone*.965);pixels[p+1]=Math.min(255,tone);pixels[p+2]=Math.min(255,tone*.91);
    pixels[p+3]=Math.round(alpha*255);
  }
  function blade(x,y,a,length,width,shade) {
    const c=Math.cos(a),s=Math.sin(a),r=Math.ceil(length*.55+width);
    const cx=x+c*length*.5,cy=y+s*length*.5;
    for(let j=Math.floor(cy-r);j<=cy+r;j++) for(let i=Math.floor(cx-r);i<=cx+r;i++) {
      const u=((i-x)*c+(j-y)*s)/length;
      if(u<=0 || u>=1) continue;
      const v=(-(i-x)*s+(j-y)*c)/width-.14*Math.sin(u*4.4);
      const distance=(Math.sin(Math.PI*u)**.90-Math.abs(v))*width;
      if(distance<=-.4) continue;
      const rib=Math.exp(-Math.abs(v)*13),secondary=Math.max(0,Math.cos(24*u-5*Math.abs(v)))**10;
      const light=shade+26*Math.sin(Math.PI*u)+(v>0?15:-18)+rib*33+secondary*9;
      ink(i,j,light,Math.min(1,distance+.5));
    }
  }
  function twig(x,y,angle,length,spread) {
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let j=0;j<length;j+=.5) ink(Math.round(x+j*c),Math.round(y+j*s),125,.95);
    for(let j=1;j<=7;j++) {
      const side=j%2?1:-1,f=j/9;
      blade(x+length*f*c,y+length*f*s,angle+side*(.71+.18*(j%3)),
        spread*(1.20-.43*f),spread*(.20+.025*(j%2)),137+((j*29+Math.round(x))%65));
    }
    blade(x+length*c*.90,y+length*s*.90,angle+.1,spread*.84,spread*.16,194);
  }
  twig(59,15,2.10,61,25); twig(65,18,.98,62,26); twig(58,7,1.61,85,27);
  const map=new THREE.DataTexture(pixels,size,size);map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  const material=new THREE.MeshPhongMaterial({map,alphaTest:.35,side:THREE.DoubleSide,specular:'#3b503f',shininess:22});
  material.addEventListener('dispose',()=>map.dispose());return material;
}

// A little terminal shoot. The central crease, curved margins and turned
// tips catch different amounts of light on the waxy street-facing leaves.
function sprayGeometry(high) {
  const p=[],col=[],indices=[];
  for(let i=0;i<(high?5:4);i++) {
    const a=2.39996*i,c=Math.cos(a),s=Math.sin(a),len=.69+(i%3)*.135;
    const width=.15+(i%2)*.025, h=i*.074;
    const vertices=[[.02,0,h],[.40,-width,h+.19],[.49,0,h+.235],[.38,width,h+.18],
      [.75,-width*.72,h+.21],[.77,0,h+.248],[.72,width*.7,h+.20],[1,0,h+.105]];
    const first=p.length/3;
    for(const [j,[u,v,y]] of vertices.entries()) {
      p.push(u*len*c-v*s,y,u*len*s+v*c);
      const shade=[.57,.70,.94,.82,.87,1,.91,.95][j];col.push(shade*.94,shade,shade*.90);
    }
    const faces=high?[0,2,1,0,3,2,1,2,4,2,5,4,2,3,6,2,6,5,4,5,7,5,6,7]:[0,2,1,0,3,2,1,2,7,2,3,7];
    for(const v of faces) indices.push(first+v);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function drawScienceGardenLeaves(group,terrain,at,beds,{quality='high',season='summer'}={}) {
  const high=quality!=='low',random=seededRandom(41960),sprays=[],clumps=[],branches=[];
  const tau=2*Math.PI;
  const colours=['#557341','#496a43','#658449','#789352','#406347','#66824d'];
  function spray(t,n,y,r,width,tilt,tint) {
    const [x,z]=at(t,n);
    sprays.push({x,z,y,r,width,tilt,tint,angle:random()*tau});
  }
  function bush(t,n,base,w,h,d,kind) {
    const [x,z]=at(t,n),y=terrain.height(x,z)+base;
    const tint=colours[Math.floor(random()*colours.length)];
    clumps.push({x,y:y+h*.48,z,w:w*.85,h:h*.47,d:d*.82,tint,angle:Math.atan2(-dz,dx)});
    const count=Math.ceil((w+d)*h*(high?28:17))+4,phase=random()*tau;
    for(let i=0;i<count;i++) {
      const up=-.55+1.55*(i+.4)/count,a=i*2.39996+phase+(random()-.5)*.32;
      const radial=Math.sqrt(1-up*up)*(.87+random()*.14);
      const size=(kind==='glossy'?.39:.29)*(.80+.52*random());
      const [px,pz]=at(t+w*radial*Math.cos(a),n+d*radial*Math.sin(a));
      const heading=Math.atan2(px-x,pz-z),tilt=-Math.asin(up)*.90+(random()-.5)*.85;
      branches.push({x:px,z:pz,y:y+h*(.49+.51*up),size,heading,tilt,roll:(random()-.5)*2.55,
        tint:colours[Math.floor(random()*colours.length)]});
    }
  }
  // Round shoulders above a substantial, densely leafed base. Offset the two
  // rows so the lab-side gaps look into the garden rather than through a seam.
  const [x0,z0]=at(0,0),[x1,z1]=at(1,0),dx=x1-x0,dz=z1-z0;
  for(let t=-18.65;t< -2.90;t+=.71+.22*random()) {
    const n=4.25+.12*Math.sin(t*.65);
    bush(t,n,.38,.69+.23*random(),.61+.30*random(),.63+.07*random(),'glossy');
    if(random()>.29) bush(t+.28,n-.72,.15,.68,.78+.36*random(),.59,'glossy');
  }
  bush(-2.62,3.72,.17,.54,.90,.60,'glossy'); bush(-2.64,2.89,.08,.55,.78,.51,'glossy');
  // Shade planting in the rear L and scattered low plants on the inner bank.
  for(let t=-14.03;t< -2.5;t+=.8+.44*random()) bush(t,-3.55,.10,.51+.18*random(),.30+.43*random(),.36,'shade');
  for(const [t,n] of [[-2.35,-4.0],[-2.1,-4.87],[-2.1,-5.54],[-15.4,-1.1],[-13.6,1.45],[-5.3,.42],[-3.3,.85]])
    bush(t,n,.08,.41+.16*random(),.34+.32*random(),.38,'shade');
  for(const [i,[t,n,w,d]] of beds.entries()) {
    const rows=i%2?2:3;
    for(let j=0;j<rows;j++) {
      for(let k=0;k<Math.floor(w/.27);k++) {
        const u=t-w/2+.19+k*.28,v=n-d*.33+j*d*.65/(rows-1)+(random()-.5)*.09;
        const [x,z]=at(u,v);spray(u,v,terrain.height(x,z)+.16,.07+.08*random(),.62+.43*random(),.36,colours[(i+j+k)%6]);
      }
    }
  }
  const forms=crownGeometries(false),shape=forms[0];for(const spare of forms.slice(1)) spare.dispose();
  const solid=new THREE.InstancedMesh(shape,glossyCoreMaterial(),clumps.length);
  solid.name='Science garden shrub crowns';
  const pose=new THREE.Object3D(),colour=new THREE.Color();
  clumps.forEach((b,i)=>{
    pose.position.set(b.x,b.y,b.z);pose.rotation.set(0,b.angle,0);pose.scale.set(b.w,b.h,b.d);pose.updateMatrix();
    solid.setMatrixAt(i,pose.matrix);solid.setColorAt(i,colour.set(b.tint).multiplyScalar(1.13));
  });
  const foliage=new THREE.InstancedMesh(sprayGeometry(high),new THREE.MeshPhongMaterial({
    side:THREE.DoubleSide,vertexColors:true,specular:'#4a5745',shininess:25}),sprays.length);
  foliage.name='Science garden raised-bed plants';
  sprays.forEach((b,i)=>{
    pose.position.set(b.x,b.y,b.z);pose.rotation.order='YXZ';pose.rotation.set(b.tilt,b.angle,.19*Math.sin(i));
    pose.scale.set(b.r,b.r,b.r*b.width);pose.updateMatrix();foliage.setMatrixAt(i,pose.matrix);foliage.setColorAt(i,colour.set(b.tint));
  });
  const face=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),branchCardMaterial(),branches.length);
  face.name='Science garden pointed evergreen leaf branches';
  branches.forEach((b,i)=>{
    pose.position.set(b.x,b.y,b.z);pose.rotation.order='YXZ';pose.rotation.set(b.tilt,b.heading,b.roll);
    pose.scale.set(b.size,b.size*1.06,1);pose.updateMatrix();face.setMatrixAt(i,pose.matrix);
    face.setColorAt(i,colour.set(b.tint).multiplyScalar(1.28));
  });
  for(const m of [solid,foliage,face]) {m.computeBoundingSphere();m.castShadow=high && m!==face;m.receiveShadow=true;group.add(m);}
  const tones={winter:'#c1c7b0',spring:'#f5ffce',summer:'#ffffff',autumn:'#efe2c2'};
  function setSeason(name) {
    for(const m of [solid,foliage,face]) m.material.color.set(tones[name]??tones.summer);
  }
  setSeason(season);return {setSeason};
}
