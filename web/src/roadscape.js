// Road widths and marking sources are recorded in data/oxford-streets.md.
import * as THREE from 'three';
import {rgb, ringOf} from './geom.js';
import {buildCowleyPlacePaving} from './cowley-place-paving.js';
import {buildIffleyPaving, iffleyPathRemainder, iffleyBusCage, iffleyBusPaint, iffleyRefugeFlags} from './iffley-road-paving.js';

const surfaces=['#535559','#626266','#717174','#d4cdbf','#e1dacc','#c8c1b3','#8e9095','#d8c9a4','#d3cabc'].map(c=>rgb(c));
const pavement=rgb('#beb9ae'), island=rgb('#c8c3b5'), white=rgb('#eeeae0'), yellow=rgb('#dbbe60');
const key=([x,z])=>x+','+z;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

function miter(a,b) {
  const dot=a[0]*b[0]+a[1]*b[1], divisor=Math.max(.5,1+dot);
  return [(a[0]+b[0])/divisor,(a[1]+b[1])/divisor];
}

// Offset the whole polyline together. Consecutive sections share the very
// same edge vertices, including markings which cross a bend in mid-dash.
export function streetRoute(points) {
  const p=[], stations=[0], normals=[];
  for(const v of points) {
    const prev=p.at(-1);
    if(prev) {
      const dx=v[0]-prev[0], dz=v[1]-prev[1], len=Math.hypot(dx,dz);
      if(len<.001) continue;
      stations.push(stations.at(-1)+len);
      normals.push([dz/len,-dx/len]); // driver's left along the OSM way
    }
    p.push(v);
  }
  if(p.length<2) return null;
  const edges=p.map((_,i)=>i===0?normals[0]:i===p.length-1?normals.at(-1):miter(normals[i-1],normals[i]));
  const length=stations.at(-1);
  function at(s,offset=0) {
    s=clamp(s,0,length);
    let i=0;
    while(i<p.length-2&&s>stations[i+1]) i++;
    const t=(s-stations[i])/(stations[i+1]-stations[i]);
    return [0,1].map(j=>(p[i][j]+edges[i][j]*offset)*(1-t)+(p[i+1][j]+edges[i+1][j]*offset)*t);
  }
  return {p,stations,normals,edges,length,at};
}

function ribbon(layer,r,start,end,left,right,y,colour) {
  start=Math.max(0,start); end=Math.min(r.length,end);
  if(start>=end) return;
  let a=r.at(start,left), b=r.at(start,right);
  for(const s of [...r.stations.filter(v=>v>start&&v<end),end]) {
    const c=r.at(s,left), d=r.at(s,right);
    layer.t(...a,...b,...c,y,colour);
    layer.t(...b,...d,...c,y,colour);
    a=c; b=d;
  }
}

function projectedDistance(x,z,a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], px=x-a[0], pz=z-a[1];
  const t=clamp((px*dx+pz*dz)/(dx*dx+dz*dz || 1),0,1);
  return (px-t*dx)**2+(pz-t*dz)**2;
}

function streetNetwork(data) {
  const roads=[], nodes=new Map(), sections=[];
  for(const road of data.roads) {
    if(road.bridge || road.k>2) continue;
    const line=streetRoute(ringOf(road.p));
    if(!line) continue;
    const r=Object.assign(line,{road,name:data.names[road.n],half:road.w/2});
    roads.push(r);
    for(let i=0;i<r.p.length;i++) {
      const k=key(r.p[i]);
      if(!nodes.has(k)) nodes.set(k,[]);
      nodes.get(k).push({r,i});
      if(i) {
        const a=r.p[i-1], b=r.p[i];
        sections.push({r,a,b,x0:Math.min(a[0],b[0])-r.half,x1:Math.max(a[0],b[0])+r.half,
          z0:Math.min(a[1],b[1])-r.half,z1:Math.max(a[1],b[1])+r.half});
      }
    }
  }
  for(const r of roads.filter(r=>r.road.street)) {
    r.junctions=[];
    for(let i=0;i<r.p.length;i++) {
      const links=nodes.get(key(r.p[i]));
      const degree=links.reduce((sum,l)=>sum+(l.i>0?1:0)+(l.i<l.r.p.length-1?1:0),0);
      if(degree>2) r.junctions.push({s:r.stations[i],radius:Math.max(...links.map(l=>l.r.half))+1});
      if(i!==0 && i!==r.p.length-1) continue;
      const first=i===0, n=first?r.normals[0]:r.normals.at(-1);
      let best=.55, neighbour;
      for(const {r:other,i:j} of links) {
        if(other===r || other.name!==r.name || other.road.street?.roundabout!==r.road.street.roundabout) continue;
        if(j!==0 && j!==other.p.length-1) continue;
        const q=j===0?other.normals[0]:other.normals.at(-1);
        const sameDirection=first!==(j===0);
        const aligned=sameDirection?q:[-q[0],-q[1]], score=n[0]*aligned[0]+n[1]*aligned[1];
        if(score>best){best=score;neighbour=aligned;}
      }
      if(neighbour) r.edges[i]=miter(n,neighbour);
    }
  }
  function otherCarriageway(x,z,r) {
    return sections.some(s=>s.r!==r && x>=s.x0 && x<=s.x1 && z>=s.z0 && z<=s.z1 &&
      projectedDistance(x,z,s.a,s.b)<(s.r.half+.08)**2);
  }
  return {roads,nodes,otherCarriageway};
}

// Split arms enclose a pedestrian refuge. The carriageway overdraws the fill
// between their mapped centrelines, leaving the island in the narrow gap.
function refuges(layer,nodes) {
  const paired=new Set();
  function branch(r,i) {
    const points=[], used=new Set();
    while(r && !used.has(r)) {
      used.add(r);
      const path=i===0?r.p:[...r.p].reverse();
      points.push(...(points.length?path.slice(1):path));
      const links=nodes.get(key(points.at(-1)));
      if(links.some(l=>l.r.road.street?.roundabout)) return {points,used};
      const next=links.find(l=>l.r.name===r.name && l.r.road.street?.oneway && !used.has(l.r));
      if(!next) return null;
      r=next.r; i=next.i;
    }
    return null;
  }
  for(const links of nodes.values()) {
    const forks=links.filter(l=>l.r.road.street?.oneway && !l.r.road.street.roundabout);
    if(forks.length!==2 || forks[0].r.name!==forks[1].r.name || !links.some(l=>!l.r.road.street?.oneway)) continue;
    const a=branch(forks[0].r,forks[0].i), b=branch(forks[1].r,forks[1].i);
    if(!a || !b) continue;
    layer.poly([[...a.points,...b.points.slice(1).reverse()]],.055,island);
    for(const r of [...a.used,...b.used]) paired.add(r);
  }
  return paired;
}

function cycleSymbol(mark,r,s,offset,dir) {
  // The DfT cycle marking elongates the wheels along the direction of travel
  // so a rider sees a bicycle in perspective. The two axles sit side by side.
  const stroke=points=>mark.ribbon(points.map(([a,f])=>r.at(s+dir*f,offset-dir*a)),.044,.085,white,false);
  for(const a of [-.225,.225]) {
    const rim=[];
    for(let i=0;i<=12;i++) rim.push([a+.13*Math.cos(i*Math.PI/6),-.21+.33*Math.sin(i*Math.PI/6)]);
    stroke(rim);
  }
  stroke([[-.225,-.21],[-.105,.31],[.018,-.21],[-.225,-.21]]);
  stroke([[.018,-.21],[.14,.32],[-.105,.31],[-.13,.53],[-.20,.53]]);
  stroke([[.225,-.21],[.14,.49],[.22,.56]]);
}

export function buildRoadscape(layer,data,terrain,material,indexPaving) {
  const {roads,nodes,otherCarriageway}=streetNetwork(data), detailed=roads.filter(r=>r.road.street);
  const mark=layer('mark'), kerb=[], kerbColours=[], crossingsDrawn=new Set();
  const refugeSides=refuges(layer('pave'),nodes);
  const kerbTones=['#afaaa0','#b5afa3','#a9a69e'].map(c=>rgb(c));
  const iffley=buildIffleyPaving(detailed,data,terrain,indexPaving);
  const frontageMeshes=iffley.meshes || [];
  iffleyRefugeFlags(layer('pave'),detailed);
  const gate={x:-17.5,z:147}; // survey plan: open apron at the school entrance
  const detailedWays=new Set(detailed.map(r=>r.road));
  for(const road of data.roads) {
    if(road.bridge || detailedWays.has(road)) continue;
    const pts=iffleyPathRemainder(road,ringOf(road.p),iffley.mainRoad);
    if(pts.length<2) continue;
    if(road.footway==='crossing' && pts.some(p=>nodes.get(key(p))?.some(l=>l.r.road.street))) continue;
    if(road.s) layer('pave').ribbon(pts,road.w+6,.05,pavement);
    if(road.k<=2 || road.k===8) layer('road').ribbon(pts,road.w,.06,surfaces[road.k]);
    else layer('path').ribbon(pts,road.w,.08,road.footway==='sidewalk'?pavement:road.footway==='traffic_island'?island:surfaces[road.k]);
    if(road.k<=1 && road.w>=7) mark.dashes(pts,.15,.07,white);
  }
  for(const r of detailed) {
    const {road,half,length}=r, info=road.street;
    const crossings=(info.crossings||[]).filter(c=>c.i<r.stations.length).map(c=>({...c,s:r.stations[c.i]}));
    const iffleyStreet=iffley.surface.get(r);
    const frontage=iffleyStreet || buildCowleyPlacePaving(r,data,terrain,crossings,indexPaving);
    if(frontage?.meshes) frontageMeshes.push(...frontage.meshes);
    if(info.pavements.length) for(const side of info.pavements) {
      const sign=side==='left'?1:-1;
      const width=frontage ? .17 : 2.25;
      ribbon(layer('pave'),r,0,length,sign*half,sign*(half+width),.052,pavement);
    }
    ribbon(layer('road'),r,0,length,half,-half,.06,surfaces[road.k]);
    for(let i=0;i<r.p.length;i++) {
      if((i===0 || i===r.p.length-1) && nodes.get(key(r.p[i])).length>1) {
        layer('road').disc(...r.p[i],half,.06,surfaces[road.k],12);
      }
    }
    const junction=s=>r.junctions.some(j=>Math.abs(j.s-s)<j.radius);
    const crossing=(s,buffer)=>crossings.some(c=>Math.abs(c.s-s)<buffer);
    const clear=s=>!junction(s)&&!crossing(s,5);
    function stripe(offset,width,dash,gap,colour=white,allowed=clear) {
      for(let s=0;s<length;s+=dash+gap) {
        const end=Math.min(length,s+dash);
        if(!allowed(s) || !allowed((s+end)/2) || !allowed(end)) continue;
        ribbon(mark,r,s,end,offset-width/2,offset+width/2,.08,colour);
      }
    }
    // The narrow two-way residential street has no centre divider.
    if(!info.oneway && r.name!=='Cowley Place' && !iffleyStreet) stripe(0,.10,2,4);
    iffleyBusPaint(mark,r);
    for(const [tag,sign] of [['left',1],['right',-1]]) {
      if(info[tag+'Cycle']) {
        const edge=sign*(half-info[tag+'Cycle']);
        const solid=info[tag+'Solid'];
        const cycleClear=s=>clear(s) && !(road.id==='w30450344' && iffleyBusCage(s,sign));
        stripe(edge,.10,solid?1.5:1,solid?0:4,white,cycleClear);
        if(r.name==='Iffley Road' && !info.oneway) for(let s=28;s<length-4;s+=62) {
          if(cycleClear(s) && !crossing(s,15)) cycleSymbol(mark,r,s,sign*(half-info[tag+'Cycle']/2),sign);
        }
      }
      if(iffleyStreet && info.pavements.includes(tag)) {
        const edgeClear=s=>!junction(s) && !crossing(s,12.3) &&
          !(road.id==='w30450344' && iffleyBusCage(s,sign));
        for(const inset of [.17,.32]) stripe(sign*(half-inset),.075,1,0,yellow,edgeClear);
      }
      // The planning survey records waiting restrictions at either end of
      // Cowley Place. Leave the central parking bays and zebra approaches clear.
      if(r.name==='Cowley Place' && !info.oneway) {
        const restricted=s=>clear(s) && !crossing(s,17) &&
          ((road.id==='w89477744' && s<35) || (road.id==='w386400419' && s>length-14));
        for(const inset of [.17,.32]) stripe(sign*(half-inset),.075,1,0,yellow,restricted);
      }
      // The two parking strips in transport photographs 4–5 run along the
      // straight section, outside the zebra approach and the southern bend.
      if(road.id==='w89477744') {
        const first=sign>0?43:39, last=sign>0?109:116;
        const offset=sign*(half-1.85);
        for(let s=first;s<last;s+=1.65) {
          ribbon(mark,r,s,Math.min(s+.55,last),offset-.035,offset+.035,.083,white);
        }
        for(const s of [first,last]) for(const inset of [.2,1.28]) {
          ribbon(mark,r,s,s+.07,sign*(half-inset),sign*(half-inset-.48),.083,white);
        }
      }
      if(!info.pavements.includes(tag) && !(sign===-1 && refugeSides.has(r))) continue;
      const block=1.35;
      for(let s=0;s<length-.12;s+=block) {
        const end=Math.min(length,s+block), mid=(s+end)/2;
        const edge=sign*half,[x,z]=r.at(mid,edge);
        if(otherCarriageway(x,z,r)) continue;
        if(r.name==='Cowley Place' && sign===1 && Math.hypot(x-gate.x,z-gate.z)<6.8) continue;
        const drop=crossings.reduce((h,c)=>Math.min(h,clamp((Math.abs(c.s-mid)-1.8)/1.3,0,1)),1);
        const lower=.055, top=.073+.103*drop;
        const joint=frontage ? .006 : .015;
        const u=s+joint, v=end-joint;
        const ha=frontage ? frontage.kerbTop(u) : top, hb=frontage ? frontage.kerbTop(v) : top;
        const a=r.at(u,edge), b=r.at(v,edge), c=r.at(u,edge+sign*.17), d=r.at(v,edge+sign*.17);
        const vertex=(p,h)=>[p[0],terrain.height(...p)+h,p[1]];
        const aa=vertex(a,lower),bb=vertex(b,lower),cc=vertex(c,ha),dd=vertex(d,hb);
        const au=vertex(a,ha-.015),bu=vertex(b,hb-.015);
        const col=kerbTones[Math.floor(s/block)%kerbTones.length];
        const ca=frontage ? vertex(r.at(u,edge+sign*.025),ha) : au;
        const cb=frontage ? vertex(r.at(v,edge+sign*.025),hb) : bu;
        const points=[aa,bb,bu,aa,bu,au,ca,cb,dd,ca,dd,cc];
        if(frontage) {
          points.push(au,bu,cb,au,cb,ca);
          // Walk across joints in the kerbstones on the continuous top profile.
          if(indexPaving) {
            const cap=(station,offset,height)=>vertex(r.at(station,edge+sign*offset),height);
            const first=frontage.kerbTop(s), last=frontage.kerbTop(end);
            for(const [inner,outer,bevel] of [[0,.025,.015],[.025,.17,0]]) {
              const a=cap(s,inner,first-bevel), b=cap(end,inner,last-bevel);
              const c=cap(end,outer,last), d=cap(s,outer,first);
              indexPaving(a,b,c); indexPaving(a,c,d);
            }
          }
        }
        for(const point of points) {
          kerb.push(...point); kerbColours.push(...col);
        }
      }
    }
    for(const c of crossings) {
      const s=c.s;
      // Zigzags follow each approach, even where OSM splits the road at the crossing.
      if(c.kind==='zebra' || c.kind==='signal') {
        for(const side of [-1,1]) for(const dir of [-1,1]) for(let i=0;i<4;i++) {
          const u=s+dir*(2.4+2.3*i), v=s+dir*(2.4+2.3*(i+1));
          if(Math.min(u,v)<0 || Math.max(u,v)>length || junction((u+v)/2)) continue;
          const off=side*(half-.25), bend=side*.42;
          mark.ribbon([r.at(u,off-(i%2?bend:0)),r.at(v,off-(i%2?0:bend))],.10,.085,white,false);
        }
      }
      const anchor=r.p[c.i], k=key(anchor);
      if(crossingsDrawn.has(k)) continue;
      crossingsDrawn.add(k);
      // A short tangent spans the entire crossing, including the far half
      // when the node is the first or last coordinate of a particular OSM way.
      const edge=r.edges[c.i], n=Math.hypot(...edge), ux=-edge[1]/n, uz=edge[0]/n;
      const local=streetRoute([-3,3].map(d=>[anchor[0]+ux*d,anchor[1]+uz*d]));
      if(c.kind==='zebra') {
        for(let off=-half+.20;off+.50<=half;off+=1) ribbon(mark,local,1.55,4.45,off,off+.50,.084,white);
      }
      if(c.kind==='signal') {
        for(let off=-half+.15;off<half;off+=.60) for(const d of [1.6,4.4])
          ribbon(mark,local,d-.06,d+.06,off-.06,off+.06,.085,white);
      }
      if(c.tactile && !iffleyStreet) for(const side of [-1,1]) {
        ribbon(mark,local,2.15,3.85,side*(half+.15),side*(half+.85),.09,
          rgb(c.kind==='unmarked'?'#b99b68':'#b48576'));
      }
    }
    // The OSM way direction identifies which split arm enters the circulatory carriageway.
    const ring=info.oneway && !info.roundabout && nodes.get(key(r.p.at(-1))).find(l=>l.r.road.street?.roundabout);
    if(ring && length>ring.r.half+1.5) {
      const stop=length-ring.r.half-.7;
      for(let off=-half+.2;off<half-.3;off+=.78) ribbon(mark,r,stop-.13,stop+.13,off,Math.min(half-.1,off+.48),.087,white);
    }
  }
  if(!kerb.length) return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(kerb,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(kerbColours,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const m=material.clone(); m.side=THREE.DoubleSide;
  const mesh=new THREE.Mesh(geometry,m);
  mesh.name='Oxford street kerbs'; mesh.receiveShadow=true;
  for(const surface of frontageMeshes) mesh.add(surface);
  return mesh;
}
