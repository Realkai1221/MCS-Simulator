// Public boundary details registered to the two listed features on Cowley Place.
// The 2021 site plan and contemporary street photographs are cited in data/st-hildas-frontage.md.
import * as THREE from 'three';
import {FlatBuilder, rgb} from './geom.js';
import {groundMaterial} from './ground-material.js';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const northWall=[[-3.15,39.0],[-10.35,55.1],[-11.72,60.6]];
const stones=['#bdaf91','#c6b99a','#b8ac91','#c8bda4','#bfb195'];
const brick=['#9d5746','#a85d47','#9c503b','#ad634d'];
const iron='#333c38', trim='#b5a68b';
const V=(p,h)=>[p[0],h,p[1]];

function frame(origin,direction) {
  const n=Math.hypot(...direction),tx=direction[0]/n,tz=direction[1]/n;
  return {at:(u,v)=>[origin[0]+tz*u+tx*v,origin[1]-tx*u+tz*v],
    local:(x,z)=>[(x-origin[0])*tz-(z-origin[1])*tx,(x-origin[0])*tx+(z-origin[1])*tz]};
}
const hall=frame([-22.25,73.65],[-.124,.992]);
const south=frame([-57.4,159.7],[.481,.877]);
const around=(f,u,v,w,l)=>[f.at(u-w/2,v-l/2),f.at(u+w/2,v-l/2),f.at(u+w/2,v+l/2),f.at(u-w/2,v+l/2)];

// Height of the small Hall forecourt above the DTM. Both outer ramp landings
// turn back along the facade; the middle four treads lead directly to the door.
function forecourtHeight(u,v) {
  const av=Math.abs(v);
  if(u<0 || u>=8.12 || av>=8.52) return 0;
  const turn=clamp((av-1.18)/6.08);
  const inner=.56-.28*turn, outer=.28*turn;
  const ramp=lerp(inner,outer,clamp((u-2.0)/4.68));
  let h=ramp;
  if(av<1.18) h=.14*clamp(Math.ceil((5.78-u)/.80),0,4);
  return h*clamp((8.12-u)/1.37)*clamp((8.52-av)/.82);
}
function rise(x,z) {
  if(x<-25 || x>-11 || z<63 || z>84) return 0;
  return forecourtHeight(...hall.local(x,z));
}

function surfaces() {
  const pos=[],colors=[];
  function triangle(a,b,c,color) {
    pos.push(...a,...b,...c);
    const col=rgb(color);
    colors.push(...col,...col,...col);
  }
  function quad(a,b,c,d,color) { triangle(a,b,c,color);triangle(a,c,d,color); }
  function slab(ring,bottom,top,color) {
    const low=ring.map((p,i)=>V(p,typeof bottom==='number'?bottom:bottom[i]));
    const high=ring.map((p,i)=>V(p,typeof top==='number'?top:top[i]));
    for(let i=0;i<ring.length;i++) {
      const j=(i+1)%ring.length;
      quad(low[i],low[j],high[j],high[i],color);
      if(i>0&&j>i) triangle(high[0],high[i],high[j],color);
    }
  }
  function rod(from,to,radius,color,sides=5) {
    const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to),dir=b.clone().sub(a).normalize();
    const ref=Math.abs(dir.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);
    const side=dir.clone().cross(ref).normalize().multiplyScalar(radius);
    const up=dir.clone().cross(side).normalize().multiplyScalar(radius);
    const point=(p,i)=>p.clone().addScaledVector(side,Math.cos(2*Math.PI*i/sides)).addScaledVector(up,Math.sin(2*Math.PI*i/sides)).toArray();
    for(let i=0;i<sides;i++) quad(point(a,i),point(a,i+1),point(b,i+1),point(b,i),color);
  }
  function add(scene,name) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  }
  return {quad,slab,rod,add};
}

function libraryWall(mesh,terrain,obstacles) {
  for(let k=1;k<northWall.length;k++) {
    const a=northWall[k-1],b=northWall[k],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const f=frame(a,[dx,dz]),width=.41;
    obstacles.push([around(f,0,len/2,width,len)]);
    const grade=s=>terrain.height(...f.at(0,s)), at=(u,s,y)=>V(f.at(u,s),grade(s)+y);
    const sections=Math.ceil(len/2.1);
    for(let i=0;i<sections;i++) {
      const s0=len*i/sections,s1=len*(i+1)/sections;
      const ring=around(f,0,(s0+s1)/2,width,s1-s0);
      mesh.slab(ring,ring.map(p=>terrain.height(...p)-.05),ring.map(p=>terrain.height(...p)+1.53),'#a39880');
    }
    // The recorded east face is dressed limestone, with red brick to the west.
    for(const [face,height,courses,palette,stoneWidth] of [[1,1.49,7,stones,.83],[-1,1.49,15,brick,.46]]) {
      for(let row=0;row<courses;row++) {
        for(let s=-stoneWidth*(row%2)/2,index=0;s<len;s+=stoneWidth,index++) {
          const l=Math.max(0,s)+.009,r=Math.min(len,s+stoneWidth)-.009;
          if(r<=l) continue;
          const off=face*(width/2+.003),y0=.025+row*height/courses+.009,y1=.025+(row+1)*height/courses-.009;
          mesh.quad(at(off,l,y0),at(off,r,y0),at(off,r,y1),at(off,l,y1),palette[(7*row+3*index)%palette.length]);
        }
      }
    }
    for(let s=0;s<len;s+=.91) {
      const end=Math.min(len,s+.91),ring=around(f,0,(s+end)/2,.49,end-s-.009);
      mesh.slab(ring,ring.map(p=>terrain.height(...p)+1.51),ring.map(p=>terrain.height(...p)+1.62),'#c0b39b');
    }
  }
  for(const [x,z] of [northWall[0],[-6.31,46.05],[-9.31,52.77],northWall[2]]) {
    const f=frame([x,z],[-.4,.92]),base=terrain.height(x,z);
    obstacles.push([around(f,0,0,.63,.67)]);
    mesh.slab(around(f,0,0,.60,.63),base-.03,base+1.80,'#bba98b');
    for(const [lo,hi,w] of [[.10,.20,.69],[1.59,1.69,.65],[1.73,1.82,.71],[1.82,1.9,.78],[1.90,1.97,.69]]) {
      mesh.slab(around(f,0,0,w,w),base+lo,base+hi,'#c8bba2');
    }
  }
}

function hallCourt(mesh,terrain,paving,obstacles) {
  const h=(u,v)=>terrain.height(...hall.at(u,v))+forecourtHeight(u,v);
  // Sample each edge at the mapped return landings, as well as the four risers.
  const along=[-8.52,-7.7,-7.26,-4.1,-1.18,1.18,4.1,7.26,7.7,8.52];
  const across=[0,2,3.38,4.18,4.98,5.78,6.68,8.12];
  for(let i=1;i<along.length;i++) for(let j=1;j<across.length;j++) {
    const v0=along[i-1],v1=along[i],u0=across[j-1],u1=across[j];
    const rect=[ [u0,v0],[u1,v0],[u1,v1],[u0,v1] ];
    const heights=rect.map(([u,v])=>terrain.height(...hall.at(u,v))+.039+
      (v0===-1.18&&v1===1.18?forecourtHeight((u0+u1)/2,0):forecourtHeight(u,v)));
    const vertices=rect.map(([u,v],n)=>V(hall.at(u,v),heights[n]));
    mesh.quad(...vertices,'#c8bba5');
    if(v0===-1.18 && v1===1.18 && u1>=3.38 && u1<=5.78)
      mesh.quad(vertices[1],vertices[2],V(hall.at(u1,v1),heights[2]-.14),V(hall.at(u1,v0),heights[1]-.14),'#ab9d85');
  }
  for(const side of [-1,1]) {
    // The plans show paired long beds with a rounded return, to either side
    // of the central stair. The College's elevation photograph shows clipped hedges.
    const near=1.5,far=6.42,mid=4.42,r=.72;
    const uv=[[mid-r,side*near],[mid+r,side*near],[mid+r,side*far]];
    for(let i=1;i<=10;i++) uv.push([mid+r*Math.cos(i*Math.PI/10),side*(far+r*Math.sin(i*Math.PI/10))]);
    const ring=uv.map(([u,v])=>hall.at(u,v)), base=uv.map(([u,v])=>h(u,v));
    mesh.slab(ring,base.map(y=>y+.035),base.map(y=>y+.33),'#b6a58b');
    const foliage=uv.map(([u,v])=>hall.at(mid+(u-mid)*.88,side*near+(v-side*near)*.97));
    mesh.slab(foliage,base.map(y=>y+.31),base.map((y,i)=>y+.59+.022*Math.cos(i*8)),'#53613d');
    obstacles.push([ring]);
    const str=(u,v,dy)=>V(hall.at(u,v),h(u,v)+dy);
    for(const v of [2,4.7,7.1]) mesh.rod(str(2.45,side*v,.04),str(2.45,side*v,.84),.025,'#7e7b70');
    for(const [a,b] of [[2,4.7],[4.7,7.1]]) mesh.rod(str(2.45,side*a,.84),str(2.45,side*b,.84),.032,'#8c877a');
  }
  for(const u of [2.4,5.8]) mesh.rod(V(hall.at(u,0),h(u,0)+.03),V(hall.at(u,0),h(u,0)+.86),.027,'#827e71');
  mesh.rod(V(hall.at(2.4,0),h(2.4,0)+.86),V(hall.at(5.8,0),h(5.8,0)+.86),.032,'#8c877a');
  // Pale hardstanding on the library side of the wall, inside the parcel.
  paving.poly([[northWall[0],[-12.15,33.86],[-15.75,54.30],[-13.8,57.8],northWall[2],northWall[1]]],.055,rgb('#bfb49e'));
}

function southGate(mesh,terrain,obstacles) {
  const front=(u,v,y)=>V(south.at(u,v),terrain.height(...south.at(u,v))+y);
  function block(v,width,depth,base,top,color) {
    const ring=around(south,0,v,depth,width),ground=terrain.height(...south.at(0,v));
    mesh.slab(ring,ground+base,ground+top,color);
  }
  for(const side of [-1,1]) {
    // Victorian piers have light stone bands interrupting red brick shafts;
    // two inner piers carry the photographed obelisks, the outer pair low caps.
    for(const inner of [false,true]) {
      const v=side*(inner?2.16:5.48),size=inner?.79:.70,top=inner?2.52:2.41;
      block(v,size,size,0,top,'#a15a45');
      for(let row=0;row<24;row++) {
        const y0=.05+row*.1,y1=Math.min(top-.16,y0+.089);
        if(y1<=y0) continue;
        for(let col=-1;col<4;col++) {
          const start=-size/2+col*.25+(row%2)*.125;
          const a=Math.max(-size/2,start)+.007,b=Math.min(size/2,start+.25)-.007;
          if(b<=a) continue;
          const off=size/2+.004,ground=terrain.height(...south.at(0,v));
          const point=(s,y)=>V(south.at(off,v+s),ground+y);
          mesh.quad(point(a,y0),point(b,y0),point(b,y1),point(a,y1),brick[(row+col+5)%brick.length]);
        }
      }
      for(let z=.13;z<top-.15;z+=.36) block(v,size+.015,size+.015,z,z+.105,'#c6bba3');
      block(v,size+.10,size+.10,0,.15,'#a99e84');
      block(v,size+.14,size+.14,top-.16,top,'#b3a68f');
      obstacles.push([around(south,0,v,size,size)]);
      if(inner) {
        const plaque=around(south,size/2+.012,v,.035,.40),ground=terrain.height(...south.at(0,v));
        mesh.slab(plaque,ground+1.92,ground+2.18,'#baac93');
        block(v,.71,.71,top,top+.19,trim);block(v,.62,.62,top+.19,top+.27,'#a49a84');
        const base=around(south,0,v,.37,.37),tip=around(south,0,v,.095,.095),y=terrain.height(...south.at(0,v));
        for(let i=0;i<4;i++) mesh.quad(V(base[i],y+top+.27),V(base[(i+1)%4],y+top+.27),
          V(tip[(i+1)%4],y+top+.87),V(tip[i],y+top+.87),'#9e9581');
      }
    }
    const start=2.55,end=5.13;
    const crest=v=>.77+1.13*(1-Math.sqrt(Math.max(0,1-((2*v-start-end)/(end-start))**2)));
    for(let i=0;i<18;i++) {
      const a=start+(end-start)*i/18,b=start+(end-start)*(i+1)/18;
      const ring=around(south,0,side*(a+b)/2,.40,b-a);
      const hh=ring.map(p=>terrain.height(...p)+crest(Math.abs(south.local(...p)[1])));
      mesh.slab(ring,ring.map(p=>terrain.height(...p)-.04),hh,'#995440');
      mesh.slab(ring,hh,hh.map(y=>y+.10),trim);
    }
    for(let row=0;row<18;row++) for(let col=-1;col<8;col++) {
      const y=.04+.103*row,from=start+col*.365+(row%2)*.1825;
      const a=Math.max(start,from)+.006,b=Math.min(end,from+.365)-.006;
      if(a>=b || y+.03>=Math.min(crest(a),crest(b))) continue;
      const off=.205;
      mesh.quad(front(off,side*a,y),front(off,side*b,y),front(off,side*b,Math.min(y+.09,crest(b))),
        front(off,side*a,Math.min(y+.09,crest(a))),brick[(row+col+4)%brick.length]);
    }
    obstacles.push([around(south,0,side*(start+end)/2,.4,end-start)]);
    for(let v=start+.12;v<end;v+=.16) mesh.rod(front(.01,side*v,crest(v)+.08),front(.01,side*v,2.12),.019,iron);
    mesh.rod(front(0,side*start,2.03),front(0,side*end,2.03),.026,iron);
    // Leaves stand open into the drive. Their arched upper rails are visible
    // in the historical photo; the centre of the mapped route stays walkable.
    const leaf=(s,y)=>front(-.06-.96*s,side*(1.75-.23*s),y);
    const arch=s=>2.01+.42*Math.sin(s/1.75*Math.PI/2);
    const edge=[leaf(0,0),leaf(1.75,0)].map(([x,,z])=>[x,z]);
    const axis=[edge[1][0]-edge[0][0],edge[1][1]-edge[0][1]],len=Math.hypot(...axis);
    obstacles.push([around(frame(edge[0],axis),0,len/2,.065,len)]);
    for(let i=0;i<12;i++) {
      const a=i*1.75/12,b=(i+1)*1.75/12;
      mesh.rod(leaf(a,.12),leaf(a,arch(a)),.024,iron);
      mesh.rod(leaf(a,arch(a)),leaf(b,arch(b)),.031,iron);
    }
    for(const h of [.20,.66,1.49]) mesh.rod(leaf(0,h),leaf(1.75,h),.031,iron);
    mesh.rod(leaf(1.75,.12),leaf(1.75,arch(1.75)),.028,iron);
  }
}

export function drawStHildasFrontage(scene,data,terrain) {
  const obstacles=[];
  const ids=new Set(data.buildings.map(b=>b.id));
  const paving=new FlatBuilder(terrain.bounds?terrain:null);
  if(ids.has('r12605133')) {
    const mesh=surfaces();
    libraryWall(mesh,terrain,obstacles);
    hallCourt(mesh,terrain,paving,obstacles);
    mesh.add(scene,'St Hilda’s library wall and Hall forecourt');
    const ground=paving.mesh(groundMaterial('path'),-78);
    ground.name='St Hilda’s library forecourt paving';ground.frustumCulled=true;scene.add(ground);
  }
  if(ids.has('r12604937')) {
    const mesh=surfaces();
    southGate(mesh,terrain,obstacles);
    mesh.add(scene,'St Hilda’s South gate and piers');
  }
  return {obstacles,rise:ids.has('r12605133')?rise:()=>0};
}
