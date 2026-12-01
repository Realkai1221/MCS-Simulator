import * as THREE from 'three';
import {ringOf} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {schoolFootwayFinish} from './iffley-footway-detail.js';

// Two public approaches take the pavement from The Plain into the long
// two-way section beside the school. Positive offsets follow the way's left.
const main='w30450344', inbound='w8125169', outbound='w90494077';
const footways=new Set(['w1154991959','w1393886709','w1393886710']);
// These three short crossing links already lie entirely on the new footways
// and refuge. Their old round line caps projected into the carriageways.
const crossingLinks=new Set(['w1408451709','w1408451710','w1419987148']);
const kerb=.17;
const asphalt=new THREE.Color('#807d78'), aggregate=new THREE.Color('#85817b');
const oldPatch=new THREE.Color('#777775'), freshPatch=new THREE.Color('#6e6e6a');
const joints=new THREE.Color('#797673');
const kerbReturn=new THREE.Color('#aaa79d');
const stops=[{sign:1,s:94.4},{sign:-1,s:113.4}];
const ochre=new THREE.Color('#dcc16c').toArray();
const smooth=THREE.MathUtils.smoothstep;

function schoolWay(id) { return id===main || id===inbound || id===outbound; }

// Street edges of the hall plinth, the raised Science bed and the laboratory
// grass bank. The OSM sidewalk is a centreline and its setback varies here.
const gardenBoundary={
  line:[[41.31,23.37],[51.25,41.18],[51.25,42.40],[59.49,56.64],[63.46,63.07],
    [87.95,103.77],[90.57,107.24]],allowance:.055,limit:7,
};
function measuredWidth(route,s,sign,paths) {
  const [x,z]=route.at(s), edge=route.at(s,sign);
  const nx=edge[0]-x,nz=edge[1]-z;
  let back=2.25;
  // The school pavement splays out beside the mouth of the one-way arm.
  // Its mapped centre remains continuous as the road narrows at the fork.
  const maxSetback=route.road.id===inbound && s<route.stations[1] ? 5.5 : 3.5;
  for(const {line,allowance,limit=maxSetback} of paths) {
    for(let i=1;i<line.length;i++) {
      const [ax,az]=line[i-1],[bx,bz]=line[i],dx=bx-ax,dz=bz-az;
      const det=nx*dz-nz*dx;
      if(Math.abs(det)<.001) continue;
      const t=((ax-x)*nz-(az-z)*nx)/det;
      const dist=((ax-x)*dz-(az-z)*dx)/det;
      if(t>=0 && t<=1 && dist>route.half-.6 && dist<route.half+limit)
        back=Math.max(back,dist-route.half+allowance);
    }
  }
  return back;
}

// Preserve the continuation of the same mapped public footway beyond each
// end of the replacement. The intermediate points stay in the street data.
export function iffleyPathRemainder(road,points,mainRoad) {
  if(!mainRoad) return points;
  if(crossingLinks.has(road.id)) return [];
  if(!footways.has(road.id)) return points;
  if(road.id==='w1154991959') return points.filter(p=>p[1]<=18.1);
  if(road.id==='w1393886710') return [];
  const end=mainRoad.p.at(-1), n=mainRoad.normals.at(-1);
  const dist=([x,z])=>(x-end[0])*(-n[1])+(z-end[1])*n[0];
  const tail=[];
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],da=dist(a),db=dist(b);
    if(da<=0 && db>0) {
      const t=da/(da-db);
      tail.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
    if(db>0) tail.push(b);
  }
  return tail;
}

export function buildIffleyPaving(detailed,data,terrain,indexPaving) {
  const routes=detailed.filter(r=>schoolWay(r.road.id));
  const mainRoad=routes.find(r=>r.road.id===main);
  const paths=data.roads.filter(r=>footways.has(r.id)).map(r=>({line:ringOf(r.p),allowance:1.1}));
  const schoolPaths=[...paths,gardenBoundary];
  const surface=new Map(),positions=[],colours=[];
  const joins=new Map(),pads=[],schoolFinish=schoolFootwayFinish();
  const repairs=[{a:35,b:40,sign:-1},{a:72,b:82,sign:1},{a:123,b:128,sign:-1},
    {a:142,b:147,sign:1},{a:164,b:177,sign:-1}];
  function face(a,b,c,colour) {
    // Faces wind upwards in world space. Both the avatar's feet and the
    // rendered ground use the same triangle on the measured crossfall.
    if((b[2]-a[2])*(c[0]-a[0])<(b[0]-a[0])*(c[2]-a[2])) [b,c]=[c,b];
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++) colours.push(colour.r,colour.g,colour.b);
    indexPaving?.(a,b,c);
  }
  function span(a,b,colour) { face(a[0],b[0],a[1],colour);face(a[1],b[0],b[1],colour); }
  for(const r of routes) {
    const isMain=r.road.id===main;
    const widths=(s,sign)=>measuredWidth(r,s,sign,
      (r.road.id===inbound && sign===1) || (isMain && sign===-1) ? schoolPaths : paths);
    const crossings=(r.road.street.crossings||[]).map(c=>r.stations[c.i]).filter(Number.isFinite);
    const kerbTop=s=>crossings.reduce((y,c)=>Math.min(y,.073+.103*smooth(Math.abs(s-c),1.8,3.1)),.176);
    surface.set(r,{kerbTop});
    for(const crossing of r.road.street.crossings||[]) {
      const s=r.stations[crossing.i];
      if(!crossing.tactile || !Number.isFinite(s)) continue;
      const tint=crossing.kind==='unmarked' ? '#c1ab84' : '#b18576';
      for(const sign of [-1,1]) {
        const point=(u,d)=>{
          const t=s+u,[x,z]=r.at(t,sign*(r.half+d));
          const sidewalk=r.road.street.pavements.includes(sign>0?'left':'right');
          const width=sidewalk ? widths(t,sign) : 1.1;
          const h=sidewalk ? THREE.MathUtils.lerp(kerbTop(t),.066,(d-kerb)/(width-kerb)) : .058;
          return [x,terrain.height(x,z)+h+.004,z];
        };
        pads.push({corners:[point(-.8,kerb),point(.8,kerb),point(.8,kerb+.8),point(-.8,kerb+.8)],tint});
      }
    }
    const cuts=new Set([0,r.length,...r.stations]);
    for(let s=1.2;s<r.length;s+=1.2) cuts.add(s);
    for(const s of crossings) for(const delta of [-3.1,-1.8,1.8,3.1])
      if(s+delta>0 && s+delta<r.length) cuts.add(s+delta);
    if(isMain) for(const {a,b} of repairs) for(const s of [a,b]) if(s<r.length) cuts.add(s);
    const stations=[...cuts].sort((a,b)=>a-b);
    for(const side of r.road.street.pavements) {
      const sign=side==='left'?1:-1;
      if(r.road.id===inbound || (isMain && sign===-1)) {
        const arm=r.road.id===inbound;
        const point=(s,offset)=>{
          const width=widths(s,sign);
          const d=offset<0 ? width+offset : offset;
          const [x,z]=r.at(s,sign*(r.half+d));
          const rise=THREE.MathUtils.lerp(kerbTop(s),.066,(d-kerb)/(width-kerb));
          return [x,terrain.height(x,z)+rise+.002,z];
        };
        // The fittings are flush in their asphalt patches. The small negative
        // offsets in the detail builder are measured inwards from the garden.
        const fixtures=arm ? [[6.7,1.35,.78,.54,true],[14.1,.85,1.3,.52,false]] :
          [[8.1,1.56,.93,.52,true],[20.5,1.29,1.63,.63,false],[33.7,.78,.60,.54,true],[48.5,1.4,.72,.48,false]];
        schoolFinish.draw(point,arm?0:1,arm?r.length:Math.min(52,r.length),
          fixtures.filter(([s])=>s+1<r.length),arm?19413:72428);
      }
      const rows=stations.map(s=>{
        const width=widths(s,sign);
        return [kerb,kerb+.13,width*.48,width*.82,width].map(d=>{
          const [x,z]=r.at(s,sign*(r.half+d)),across=(d-kerb)/(width-kerb);
          const rise=THREE.MathUtils.lerp(kerbTop(s),.066,across);
          return [x,terrain.height(x,z)+rise,z];
        });
      });
      for(let i=1;i<rows.length;i++) {
        const s=(stations[i-1]+stations[i])/2, a=rows[i-1], b=rows[i];
        if(r.road.id===inbound && s<3.1 && sign===1) {
          // The main-road ribbon clips the first two individual kerbstones.
          // Close the exposed edge under the asphalt at the join.
          const p=a[0],q=b[0],lowP=[p[0],p[1]-.22,p[2]],lowQ=[q[0],q[1]-.22,q[2]];
          positions.push(...p,...lowP,...q,...lowP,...lowQ,...q);
          for(let j=0;j<6;j++) colours.push(kerbReturn.r,kerbReturn.g,kerbReturn.b);
        }
        const repair=isMain && repairs.find(r=>r.sign===sign && r.a<s && s<r.b);
        for(let j=1;j<a.length;j++) {
          const colour=j===1 ? joints : repair && (j===3 || (j===2 && repair.a%2)) ?
            (repair.a%2 ? freshPatch : oldPatch) : j===4 ? aggregate : asphalt;
          span(a.slice(j-1,j+1),b.slice(j-1,j+1),colour);
        }
      }
      // The split arms have different widths and bearings. Bridge their two
      // back edges to the two-way section without filling the split roadway.
      const joinSign=isMain?sign:r.road.id===inbound?-1:1;
      const row=r.road.id===outbound?rows.at(-1):rows[0];
      if(!joins.has(joinSign)) joins.set(joinSign,[]);
      joins.get(joinSign).push([row[0],row.at(-1)]);
    }
  }
  for(const pair of joins.values()) if(pair.length===2) span(pair[0],pair[1],asphalt);
  if(!positions.length) return {surface};
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,groundMaterial('road'));
  mesh.name='Iffley Road asphalt footways';mesh.renderOrder=-93.5;mesh.receiveShadow=true;
  const meshes=[mesh];
  const schoolDetails=schoolFinish.mesh();
  if(schoolDetails) meshes.push(schoolDetails);
  if(pads.length) meshes.push(tactileSurface(pads));
  return {surface,meshes,mainRoad:routes.length===3 ? mainRoad : undefined};
}

// A repeating 400 mm slab, six rows of blisters and a shallow edge shadow.
// Mipmaps let the relief fade smoothly to the slab colour farther down the road.
function tactileSurface(pads) {
  const size=96,pixels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const dx=(x%16)-7.5,dy=(y%16)-7.5,r=Math.hypot(dx,dy);
    const edge=x===0 || y===0;
    const value=edge ? 191 : r<3.4 ? 248 : r<4.6 ? (dx+dy>0 ? 193 : 254) : 227;
    pixels.set([value,value,value,255],(y*size+x)*4);
  }
  const map=new THREE.DataTexture(pixels,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.generateMipmaps=true;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true;
  const xyz=[],rgb=[],uv=[];
  const coords=[[0,0],[4,0],[4,2],[0,2]];
  for(const {corners,tint} of pads) {
    const c=new THREE.Color(tint);
    for(const i of [0,1,2,0,2,3]) {xyz.push(...corners[i]);rgb.push(c.r,c.g,c.b);uv.push(...coords[i]);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const mat=new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide,depthWrite:false,depthTest:false});
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.name='Iffley Road blister paving';mesh.renderOrder=-90.8;mesh.receiveShadow=true;
  return mesh;
}

export function iffleyBusCage(s,sign) {
  return stops.some(stop=>stop.sign===sign && Math.abs(s-stop.s)<12.5);
}

// Road letters are elongated along the vehicle travel direction. These
// strokes share the existing road-paint mesh with the yellow cage and cycles.
const letters={
  B:[[[0,0],[0,1],[.66,1],[1,.86],[1,.66],[.66,.52],[0,.52]],[[.66,.52],[1,.40],[1,.16],[.66,0],[0,0]]],
  U:[[[0,1],[0,.17],[.24,0],[.76,0],[1,.17],[1,1]]],
  S:[[[1,.91],[.77,1],[.24,1],[0,.86],[0,.65],[.25,.55],[.76,.46],[1,.35],[1,.15],[.77,0],[.20,0],[0,.09]]],
  T:[[[0,1],[1,1]],[[.5,1],[.5,0]]],
  O:[[[.25,0],[0,.17],[0,.83],[.25,1],[.75,1],[1,.83],[1,.17],[.75,0],[.25,0]]],
  P:[[[0,0],[0,1],[.72,1],[1,.84],[1,.64],[.72,.47],[0,.47]]],
};
export function iffleyBusPaint(mark,r) {
  if(r.road.id!==main) return;
  for(const {sign,s} of stops) {
    if(s+13>r.length) continue;
    const line=(s1,s2,d1,d2,w)=>mark.ribbon([r.at(s1,sign*(r.half-d1)),r.at(s2,sign*(r.half-d2))],w,.084,ochre,false);
    line(s-12,s+12,.16,.16,.21);
    for(let t=s-12;t<s+12;t+=2.7) line(t,Math.min(t+1.35,s+12),2.38,2.38,.095);
    for(const t of [s-12,s+12]) for(const d of [.17,1.61]) line(t,t,d,d+.75,.10);
    for(const [word,offset] of [['BUS',-1.80],['STOP',.45]]) {
      const letterWidth=.32,pitch=.47,mid=(word.length-1)*pitch/2;
      for(const [i,ch] of [...word].entries()) for(const path of letters[ch]) {
        const points=path.map(([x,y])=>r.at(s+sign*(offset+y*1.55),
          sign*(r.half-1.23-i*pitch+mid-(x-.5)*letterWidth)));
        mark.ribbon(points,.062,.086,ochre,false);
      }
    }
  }
}

// The two arms enclose a paved pedestrian refuge at the roundabout. Cut the
// flag courses against both inner kerbs as they converge towards the south.
export function iffleyRefugeFlags(layer,routes) {
  const approaches=[inbound,outbound].map(id=>routes.find(r=>r.road.id===id));
  if(approaches.some(r=>!r)) return;
  const edges=approaches.map(r=>r.stations.map(s=>r.at(s,-r.half-.17)).sort((a,b)=>a[1]-b[1]));
  function edgeX(line,z) {
    const i=line.findIndex(p=>p[1]>=z);
    if(i<=0) return null;
    const [x0,z0]=line[i-1],[x1,z1]=line[i];
    return THREE.MathUtils.lerp(x0,x1,(z-z0)/(z1-z0));
  }
  const tones=['#b7b1a6','#c6c1b8','#bbb8af','#c2bcb2'].map(c=>new THREE.Color(c).toArray());
  const from=Math.max(...edges.map(e=>e[0][1]))+.03;
  const to=Math.min(...edges.map(e=>e.at(-1)[1]));
  for(let a=from,row=0;a+.66<to;a+=.67,row++) {
    const b=a+.655, la=edgeX(edges[0],a),ra=edgeX(edges[1],a),lb=edgeX(edges[0],b),rb=edgeX(edges[1],b);
    if(la===null || ra===null || lb===null || rb===null || Math.min(ra-la,rb-lb)<.24) continue;
    const w=1.03,origin=la-w*((row%2)*.5);
    for(let x=origin,i=0;x<Math.max(ra,rb);x+=w,i++) {
      const e=x+w-.014, leftA=THREE.MathUtils.clamp(x,la,ra), rightA=THREE.MathUtils.clamp(e,la,ra);
      const leftB=THREE.MathUtils.clamp(x,lb,rb),rightB=THREE.MathUtils.clamp(e,lb,rb);
      const tint=tones[(row+2*i)%tones.length];
      if(rightA>leftA) layer.t(leftA,a,rightA,a,leftB,b,.058,tint);
      if(rightB>leftB) layer.t(rightA,a,rightB,b,leftB,b,.058,tint);
    }
  }
}
