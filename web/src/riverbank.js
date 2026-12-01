import * as THREE from 'three';
import { rgb, ringArea, ringOf } from './geom.js';
import { seededRandom } from './world-art.js';
import { Footprints, getCrossingAt } from './world-data.js';
import { buildShorelinePlants } from './shoreline-plants.js';

const radius = 22;

function distanceToSegment(x,z,ax,az,bx,bz) {
  const dx=bx-ax, dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
  return Math.hypot(x-ax-t*dx,z-az-t*dz);
}

// The island has its own bank inside the Cherwell polygon. Sample both sides
// of each outline and keep only the dry side of an actual water/land boundary.
function selectClumps(data,bridges,water,river,terrain,walls,random) {
  const near = (ax,az,bx,bz,margin=0) => bridges.some(b=>
    distanceToSegment(b.x,b.z,ax,az,bx,bz)<=radius+margin);
  const paths=[];
  for (const road of data.roads) {
    const p=road.p, clearance=road.w/2+(road.s ? 3 : 0)+.9;
    for (let i=2;i<p.length;i+=2) {
      const segment=[p[i-2],p[i-1],p[i],p[i+1]];
      if (near(...segment,clearance)) paths.push({segment,clearance});
    }
  }
  const pitches=new Footprints(data.areas.filter(a=>a.k===3).map(a=>a.r.map(ringOf)));
  const candidates=[];
  for (const rings of water) for (const ring of rings) {
    for (let i=0;i<ring.length;i++) {
      const [ax,az]=ring[i], [bx,bz]=ring[(i+1)%ring.length];
      if (!near(ax,az,bx,bz)) continue;
      const dx=bx-ax, dz=bz-az, length=Math.hypot(dx,dz);
      const nx=-dz/length, nz=dx/length;
      for (let along=1+random()*1.5;along<length;along+=2.6) {
        const ex=ax+dx*along/length, ez=az+dz*along/length;
        const side=river.contains(ex+.7*nx,ez+.7*nz) ? -1 : 1;
        const offset=side*(.55+random()*.5), x=ex+nx*offset, z=ez+nz*offset;
        if (river.contains(x,z) || !river.contains(ex-side*.7*nx,ez-side*.7*nz)) continue;
        if (pitches.contains(x,z) || walls.contains(x,z) || getCrossingAt(bridges,x,z)) continue;
        if (terrain.height(x,z)<terrain.waterLevel-.12) continue;
        if (paths.some(p=>distanceToSegment(x,z,...p.segment)<p.clearance)) continue;
        const bridge=bridges.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z) ? a : b);
        if (Math.hypot(x-bridge.x,z-bridge.z)>radius) continue;
        const bank=(x-bridge.x)*bridge.c+(z-bridge.z)*bridge.s>0 ? 1 : -1;
        candidates.push({x,z,tx:dx/length,tz:dz/length,bank:bridge.id+'/'+bank,order:random()});
      }
    }
  }
  const clumps=[], count=new Map();
  for (const c of candidates.sort((a,b)=>a.order-b.order)) {
    if ((count.get(c.bank) || 0)>=5 || clumps.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<2.9)) continue;
    clumps.push(c);
    count.set(c.bank,(count.get(c.bank) || 0)+1);
  }
  return clumps;
}

export function drawRiverbank(scene,data,crossings,water,river,terrain,walls) {
  const bridges=crossings.filter(b=>b.white);
  if (!bridges.length) return;
  const random=seededRandom(0x43484552);
  const clumps=selectClumps(data,bridges,water,river,terrain,walls,random);
  if (!clumps.length) return;
  const positions=[], colors=[], indices=[];
  const leafPalette=['#758046','#8a9256','#afb16c','#8f824e'].map(c=>rgb(c));
  for (const {x,z,tx,tz} of clumps) {
    const height=.36+random()*.42, spread=.42+random()*.36;
    // Several crowns follow the shore, each with leaves fanning from one root.
    for (let tuft=0;tuft<5;tuft++) {
      const along=(random()*2-1)*spread, across=(random()*2-1)*.22;
      const bx=x+along*tx-across*tz, bz=z+along*tz+across*tx;
      if (river.contains(bx,bz) || walls.contains(bx,bz)) continue;
      const by=terrain.height(bx,bz)-.035;
      for (let leaf=0;leaf<9;leaf++) {
        const angle=random()*Math.PI*2, c=Math.cos(angle), s=Math.sin(angle);
        const h=height*(.5+random()*.6), bend=h*(.16+random()*.55);
        const width=.013+random()*.018, mx=bx+c*bend*.32, mz=bz+s*bend*.32;
        const color=leafPalette[Math.floor(random()*leafPalette.length)];
        const start=positions.length/3;
        positions.push(bx-s*width,by,bz+c*width, bx+s*width,by,bz-c*width,
          mx-s*width*.72,by+h*.62,mz+c*width*.72, mx+s*width*.72,by+h*.62,mz-c*width*.72,
          bx+c*bend,by+h,bz+s*bend);
        for (const shade of [.61,.61,.9,.9,1.1]) colors.push(color[0]*shade,color[1]*shade,color[2]*shade);
        indices.push(start,start+1,start+2,start+1,start+3,start+2,start+2,start+3,start+4);
      }
    }
  }
  if (!indices.length) return;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name='White Bridges bank sedges';
  mesh.receiveShadow=true;
  scene.add(mesh);
}

// Index the same centre lines and pavement widths used to draw the paths.
// Rounded ends also protect the joints between consecutive road segments.
function pathClearance(roads) {
  const cells = new Map(), size = 24;
  const key = (i,j) => i*8192+j;
  for (const {p,w,s} of roads) {
    const half = w/2+(s ? 3 : 0);
    for (let i=2; i<p.length; i+=2) {
      const ax=p[i-2], az=p[i-1], bx=p[i], bz=p[i+1], pad=half+1;
      const segment={ax,az,bx,bz,half};
      for (let col=Math.floor((Math.min(ax,bx)-pad)/size); col<=Math.floor((Math.max(ax,bx)+pad)/size); col++) {
        for (let row=Math.floor((Math.min(az,bz)-pad)/size); row<=Math.floor((Math.max(az,bz)+pad)/size); row++) {
          const id=key(col,row);
          if (!cells.has(id)) cells.set(id,[]);
          cells.get(id).push(segment);
        }
      }
    }
  }
  return (x,z,pad) => cells.get(key(Math.floor(x/size),Math.floor(z/size)))?.some(
    ({ax,az,bx,bz,half}) => distanceToSegment(x,z,ax,az,bx,bz)<half+pad);
}

function bankMaterial() {
  // Composite in the opaque ground sequence: above the river and grass, below
  // the paving, road paint and models. The outer row feathers onto their albedo.
  const material = new THREE.MeshLambertMaterial({
    vertexColors:true, side:THREE.DoubleSide, depthTest:false, depthWrite:false, blending:THREE.CustomBlending,
    blendSrc:THREE.SrcAlphaFactor, blendDst:THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
  });
  material.customProgramCacheKey = () => 'cherwell-bank-soil';
  material.onBeforeCompile = shader => {
    shader.uniforms.bankGrass = {value:new THREE.Color('#91b079')};
    shader.uniforms.bankBase = {value:new THREE.Color('#c9c2b5')};
    shader.vertexShader = 'attribute vec3 bankCover;\nvarying vec2 bankLand;\nvarying vec2 bankMetres;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        bankMetres=uv;
        vec3 toEye=normalize(cameraPosition-(modelMatrix*vec4(transformed,1.)).xyz);
        bankLand=vec2(smoothstep(.08,.78,dot(toEye.xz,bankCover.xy)),bankCover.z);`);
    shader.fragmentShader = `varying vec2 bankMetres;
      varying vec2 bankLand;
      uniform vec3 bankGrass, bankBase;
      float bankHash(vec2 p) {
        vec3 v=fract(vec3(p.xyx)*.1031);
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float bankNoise(vec2 p) {
        vec2 cell=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(bankHash(cell),bankHash(cell+vec2(1.,0.)),f.x),
                   mix(bankHash(cell+vec2(0.,1.)),bankHash(cell+1.),f.x),f.y);
      }\n` +shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float soilPatch=bankNoise(bankMetres*vec2(.75,1.9))-.5;
        float grit=(bankNoise(bankMetres*19.)-.5)*(1.-smoothstep(.02,.11,length(fwidth(bankMetres))));
        // Shade both sides of the sub-grid join continuously around bends.
        // Looking from land reveals more turf than looking at a cut face.
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(bankBase,bankGrass,bankLand.y),.34*bankLand.x);
        diffuseColor.rgb *= 1.+.36*soilPatch+.23*grit;
        diffuseColor.a=clamp(diffuseColor.a+.65*soilPatch*diffuseColor.a*(1.-diffuseColor.a),0.,1.);
      `).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal=normalize(mix(normal*faceDirection,mat3(viewMatrix)*vec3(0.,1.,0.),.22+.46*bankLand.x));`);
  };
  return material;
}

// Keep the mapped waterline as the toe. The colour and width of exposed soil
// between that line and the measured bank are inferred, in metres.
function drawShore(scene,data,crossings,river,terrain,walls,quality) {
  const channel = data.areas.find(a=>a.id==='r1046961');
  if (!channel) return;
  const [west,north,east,south]=data.bounds, high=quality!=='low';
  const measured=!!terrain.bounds, level=terrain.waterLevel;
  const onPath=pathClearance(data.roads);
  const green=new Footprints(data.areas.filter(a=>[0,1,2,7].includes(a.k)).map(a=>a.r.map(ringOf)));
  const occupied=new Footprints([
    ...data.areas.filter(a=>[3,5,6,8,9,10].includes(a.k)).map(a=>a.r.map(ringOf)),
    ...data.buildings.map(b=>b.r.map(ringOf)),
    ...crossings.flatMap(b=>b.rings ? [b.rings] : []),
  ]);
  const inside=(x,z) => x>west && x<east && z>north && z<south;
  function protectedAt(x,z,pad) {
    if (!inside(x,z) || onPath(x,z,pad) || occupied.contains(x,z) ||
        occupied.contains(x+pad,z) || occupied.contains(x-pad,z) ||
        occupied.contains(x,z+pad) || occupied.contains(x,z-pad)) return true;
    return crossings.some(b=>{
      const dx=x-b.x, dz=z-b.z;
      return Math.abs(dx*b.c+dz*b.s)<b.length/2+(b.approach ?? 1.2)+pad &&
        Math.abs(-dx*b.s+dz*b.c)<b.width/2+pad;
    });
  }
  const whiteBridges=crossings.filter(b=>b.white);
  function rootHeight(x,z) {
    if (whiteBridges.some(b=>Math.hypot(x-b.x,z-b.z)<23)) return null;
    if (protectedAt(x,z,.8) || walls.contains(x,z) || river.contains(x,z) || !green.contains(x,z)) return null;
    const y=terrain.height(x,z);
    return y>=level-.02 && y<=level+1.35 ? y : null;
  }
  const positions=[], colors=[], uvs=[], cover=[], lanes=[[],[],[]], sites=[];
  const earth = new THREE.Color('#927d60'), silt = new THREE.Color('#746751');
  const turf = new THREE.Color('#93ac77'), rush = new THREE.Color('#808953');
  const dry = new THREE.Color('#aba083'), tint=new THREE.Color();
  function station(x,z,tx,tz,side,plantSite) {
    if (!inside(x,z)) return null;
    const nx=-tz*side, nz=tx*side;
    if (!river.contains(x-.28*nx,z-.28*nz) || river.contains(x+.28*nx,z+.28*nz)) return null;
    if (protectedAt(x,z,.28) || protectedAt(x+.12*nx,z+.12*nz,.28)) return null;
    const isGreen=green.contains(x+1.2*nx,z+1.2*nz) || green.contains(x+2.6*nx,z+2.6*nz);
    const edge=terrain.height(x,z), rise=Math.max(0,edge-level);
    const patch=.5+.27*Math.sin(.071*x+.043*z)+.15*Math.sin(.18*z-.12*x)+.08*Math.cos(.42*x+.31*z);
    // Low grassy shelves often keep turf right down to the river. Taller
    // cut banks and irregular open patches show more of their soil profile.
    const scour=THREE.MathUtils.smoothstep(patch+Math.min(rise,1)*.36,.38,.98);
    let width=(isGreen ? 1.48 : .76)*(.63+.86*patch)+Math.min(rise,.9)*.45;
    if (!measured) width*=.66;
    function fits(d) {
      const px=x+d*nx, pz=z+d*nz;
      return !protectedAt(px,pz,.26) && !river.contains(px,pz);
    }
    let clear=0;
    for (const fraction of [.3,.65,1]) {
      let stop=width*fraction;
      if (fits(stop)) { clear=stop; continue; }
      // Approach the last clear point without jumping onto a parallel path.
      for (let n=0;n<5;n++) {
        const mid=(clear+stop)/2;
        if (fits(mid)) clear=mid;
        else stop=mid;
      }
      width=clear;
      break;
    }
    if (width<.28) return null;
    const reach=Math.min(1,width*.65), rx=x+nx*reach, rz=z+nz*reach;
    const localRise=terrain.height(rx,rz)-level;
    if (plantSite && measured && isGreen && localRise<1.35 && rootHeight(rx,rz)!==null) {
      sites.push({x:rx,z:rz,tx,tz,wetness:THREE.MathUtils.clamp(1-localRise/.8,0,1)});
    }
    const start=positions.length/3;
    const fade=THREE.MathUtils.clamp(Math.min(x-west,east-x,z-north,south-z)/4,0,1);
    // The survey fixes the upper face. Only the narrow join down to the
    // rendered water plane interpolates the unsurveyed sub-grid bank profile.
    const offsets=[0,(.16+.18*patch)*width,.66*width,width];
    const alpha=[1,1,.71,0];
    for (let row=0;row<offsets.length;row++) {
      const d=offsets[row], px=x+nx*d, pz=z+nz*d;
      const y=row===0 ? Math.min(level,edge)+.012 : terrain.height(px,pz)+.018;
      positions.push(px,y,pz);
      uvs.push(px+.39*pz, pz-.39*px+.8*y);
      cover.push(nx,nz,isGreen ? 1 : 0);
      const wet=THREE.MathUtils.clamp(1-(y-level)/.55,0,1);
      tint.copy(earth).lerp(silt,wet*(.65+.35*patch));
      if (isGreen) {
        const cover = row===0 ? .59*(1-scour) : row===1 ? .9-.72*scour : .94-.24*scour;
        tint.lerp(row===0 ? rush : turf,cover);
      } else {
        tint.lerp(dry, row===0 ? .23 : .53+.19*patch);
      }
      tint.multiplyScalar(.9+.17*patch);
      colors.push(tint.r,tint.g,tint.b,alpha[row]*fade);
    }
    return {start,nx,nz,x,z,width};
  }
  function link(a,b,side) {
    if (!a || !b || a.nx*b.nx+a.nz*b.nz<0) return;
    // Check the interior of the strip as well as its stations: a small
    // deck or a path may cut diagonally across two otherwise clear slices.
    for (const t of [.25,.5,.75]) {
      const x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t;
      const dx=(1-t)*a.nx*a.width+t*b.nx*b.width, dz=(1-t)*a.nz*a.width+t*b.nz*b.width;
      for (const f of [0,.5,1]) if (protectedAt(x+dx*f,z+dz*f,.25)) return;
      if (river.contains(x+.5*dx,z+.5*dz)) return;
    }
    function triangle(lane,i,j,k) {
      const ax=positions[3*j]-positions[3*i], az=positions[3*j+2]-positions[3*i+2];
      const bx=positions[3*k]-positions[3*i], bz=positions[3*k+2]-positions[3*i+2];
      // Tiny concave corners can fold the outside feather back onto itself.
      if (az*bx-ax*bz>1e-6) lane.push(i,j,k);
    }
    for (let j=0;j<3;j++) {
      const p=a.start+j, q=b.start+j;
      if (side>0) { triangle(lanes[j],p,p+1,q); triangle(lanes[j],q,p+1,q+1); }
      else { triangle(lanes[j],p,q,p+1); triangle(lanes[j],q,q+1,p+1); }
    }
  }
  for (const [index,flat] of channel.r.entries()) {
    const ring=ringOf(flat);
    if (ring.length<3) continue;
    const edges=ring.map(([x,z],i)=>{
      const [bx,bz]=ring[(i+1)%ring.length], dx=bx-x, dz=bz-z, len=Math.hypot(dx,dz);
      return {tx:dx/(len||1),tz:dz/(len||1),len};
    });
    // A positively wound exterior has its water to the left in x/z. An
    // interior ring contains land. Orient the dry normal for either winding.
    const side=(ringArea(ring)>0 ? -1 : 1)*(index===0 ? 1 : -1);
    let previous=null, first=null;
    for (let i=0;i<ring.length;i++) {
      const [x,z]=ring[i], [bx,bz]=ring[(i+1)%ring.length], ed=edges[i];
      if (!ed.len) continue;
      if (Math.max(x,bx)<west || Math.min(x,bx)>east || Math.max(z,bz)<north || Math.min(z,bz)>south) {
        previous=null; continue;
      }
      // Both tiers use the same planting sites. Desktop also samples relief between them.
      const stride=high ? 2 : 1, parts=Math.ceil(ed.len/4.4)*stride;
      for (let j=0;j<parts;j++) {
        const d=j*ed.len/parts;
        let tx=ed.tx, tz=ed.tz;
        if (j===0) {
          const prev=edges[(i+edges.length-1)%edges.length];
          const sumX=tx+prev.tx, sumZ=tz+prev.tz, length=Math.hypot(sumX,sumZ);
          if (length>.01) { tx=sumX/length; tz=sumZ/length; }
        }
        const current=station(x+ed.tx*d,z+ed.tz*d,tx,tz,side,j%stride===0);
        if (i===0 && j===0) first=current;
        link(previous,current,side);
        previous=current;
      }
    }
    // Never connect the two ends of a chain clipped by the district boundary.
    link(previous,first,side);
  }
  // Complete the toe before feathering the turf, including at oblique views
  // where an elevated shoulder projects over the toe of the next segment.
  const indices=lanes.flat();
  if (indices.length) {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.setAttribute('bankCover',new THREE.Float32BufferAttribute(cover,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const bank=new THREE.Mesh(geometry,bankMaterial());
    bank.name='Cherwell shoreline';
    bank.renderOrder=-96.5;
    bank.receiveShadow=true;
    scene.add(bank);
  }
  const plants=buildShorelinePlants(sites,rootHeight,high);
  if (plants) scene.add(plants);
}

export function drawCherwellShoreline(scene,data,crossings,water,river,terrain,walls,quality) {
  drawRiverbank(scene,data,crossings,water,river,terrain,walls);
  drawShore(scene,data,crossings,river,terrain,walls,quality);
}
