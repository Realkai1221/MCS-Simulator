import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,context,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,context);
}});
const {Scene}=await import('three');
const {ringOf}=await import('../web/src/geom.js');
const {Footprints,getCrossings,getCrossingAt,propObstacles}=await import('../web/src/world-data.js');
const {drawRiverbank,drawCherwellShoreline}=await import('../web/src/riverbank.js');
const {decodeTerrain,flatTerrain}=await import('../web/src/terrain.js');
const read=name=>readFileSync(new URL('../web/data/'+name,import.meta.url));
const data=JSON.parse(read('world.json')), metadata=JSON.parse(read('oxford-terrain.json'));
const bytes=read(metadata.file);
const terrain=decodeTerrain(metadata,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const water=data.areas.filter(a=>a.k===4).map(a=>a.r.map(ringOf)), river=new Footprints(water);
const walls=new Footprints([...data.buildings.map(b=>b.r.map(ringOf)),...propObstacles(data)]);
const pitches=new Footprints(data.areas.filter(a=>a.k===3).map(a=>a.r.map(ringOf)));
const bridges=getCrossings(data,terrain);

function render(crossings) {
  const scene=new Scene();
  drawRiverbank(scene,data,crossings,water,river,terrain,walls);
  return scene.children;
}

test('seeded sedges grow from the measured banks on both sides of each White Bridge and keep the paths clear',()=>{
  assert.equal(render(bridges.filter(b=>!b.white)).length,0);
  const meshes=render(bridges);
  assert.equal(meshes.length,1);
  assert.equal(meshes[0].castShadow,false);
  const geometry=meshes[0].geometry;
  assert.ok(geometry.index.count/3<3000,'a single small static batch');
  const positions=geometry.attributes.position;
  assert.deepEqual(positions.array,render(bridges)[0].geometry.attributes.position.array);
  const banks=new Set(), nearby=bridges.filter(b=>b.white);
  const rootPoints=new Set();
  for (let i=0;i<positions.count;i+=5) {
    const x=(positions.getX(i)+positions.getX(i+1))/2;
    const z=(positions.getZ(i)+positions.getZ(i+1))/2;
    const key=x.toFixed(3)+','+z.toFixed(3);
    if (rootPoints.has(key)) continue;
    rootPoints.add(key);
    assert.ok(Math.abs(positions.getY(i)+.035-terrain.height(x,z))<.001);
    assert.ok(!river.contains(x,z) && !walls.contains(x,z) && !pitches.contains(x,z));
    assert.equal(getCrossingAt(bridges,x,z),null);
    const b=nearby.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z) ? a : b);
    assert.ok(Math.hypot(b.x-x,b.z-z)<23);
    banks.add(b.id+'/'+Math.sign((x-b.x)*b.c+(z-b.z)*b.s));
    assert.ok(Array.from({length:16},(_,n)=>n*Math.PI/8).some(a=>
      river.contains(x+2*Math.cos(a),z+2*Math.sin(a))),'root lies within two metres of water');
    for (const road of data.roads) {
      for (let j=2;j<road.p.length;j+=2) {
        const [ax,az,bx,bz]=road.p.slice(j-2,j+2), dx=bx-ax, dz=bz-az;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
        assert.ok(Math.hypot(x-ax-t*dx,z-az-t*dz)>=road.w/2,road.id);
      }
    }
  }
  assert.equal(banks.size,4);
});

function nearLine(x,z,points,width) {
  for (let i=1;i<points.length;i++) {
    const [ax,az]=points[i-1], [bx,bz]=points[i], dx=bx-ax, dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
    if (Math.hypot(x-ax-t*dx,z-az-t*dz)<width) return true;
  }
  return false;
}

test('the measured Cherwell has dry mainland and island banks with grounded, unobstructed planting',()=>{
  const rings=data.areas.find(a=>a.id==='r1046961').r.map(ringOf);
  const channel=new Footprints([rings]), outer=new Footprints([[rings[0]]]);
  const decks=new Footprints(data.bridges.map(bridge=>bridge.r.map(ringOf)));
  const island=new Footprints([data.areas.find(a=>a.n==='School Field').r.map(ringOf)]);
  const edges=rings.map(r=>[...r,r[0]]);
  const paths=data.roads.map(r=>({points:ringOf(r.p), width:r.w/2+(r.s ? 3 : 0)}));
  for (const quality of ['high','low']) {
    const scene=new Scene();
    drawCherwellShoreline(scene,data,bridges,water,river,terrain,walls,quality);
    const shore=scene.getObjectByName('Cherwell shoreline'), plants=scene.getObjectByName('Cherwell bankside tussocks');
    assert.ok(shore && plants && scene.getObjectByName('White Bridges bank sedges'));
    assert.equal(scene.children.length,3,'one soil ribbon, one planting batch and the original sedges');
    const p=shore.geometry.attributes.position, index=shore.geometry.index.array;
    assert.ok(index.length/3<(quality==='low' ? 10000 : 20000));
    let mainland=false, schoolField=false;
    for (let i=0;i<index.length;i+=3) {
      const a=index[i], b=index[i+1], c=index[i+2];
      const x=(p.getX(a)+p.getX(b)+p.getX(c))/3, z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
      assert.ok(!channel.contains(x,z),'soil must stay on the dry side of the mapped waterline');
      assert.ok(!decks.contains(x,z),'bridge-pier holes cannot grow a riverbank');
      const ux=p.getX(b)-p.getX(a), uz=p.getZ(b)-p.getZ(a);
      const vx=p.getX(c)-p.getX(a), vz=p.getZ(c)-p.getZ(a);
      assert.ok(uz*vx-ux*vz>0,'the bank strip must not fold over at a bend');
      if (i%(3*41)===0) assert.ok(edges.some(e=>nearLine(x,z,e,4)),'samples follow the connected river');
      mainland ||= !outer.contains(x,z);
      schoolField ||= island.contains(x,z);
    }
    assert.ok(mainland && schoolField,'cover both the exterior ring and the School Field island');
    assert.ok(plants.geometry.index.count/3<(quality==='low' ? 3000 : 6000));
    const blades=plants.geometry.attributes.position;
    for (let i=0;i<blades.count;i+=5) {
      const x=(blades.getX(i)+blades.getX(i+1))/2, z=(blades.getZ(i)+blades.getZ(i+1))/2;
      assert.ok(Math.abs(blades.getY(i)-terrain.height(x,z))<.001);
      assert.ok(!river.contains(x,z) && !walls.contains(x,z) && !pitches.contains(x,z));
      assert.equal(getCrossingAt(bridges,x,z),null);
      assert.ok(!bridges.some(b=>b.white && Math.hypot(x-b.x,z-b.z)<22),'leave the original sedge patches clear');
      assert.ok(!paths.some(p=>nearLine(x,z,p.points,p.width)),'roots keep the full paved width clear');
    }
  }
});

test('the flat terrain fallback retains the mapped bank and White Bridges sedges',()=>{
  const scene=new Scene();
  drawCherwellShoreline(scene,data,getCrossings(data,flatTerrain),water,river,flatTerrain,walls,'low');
  assert.ok(scene.getObjectByName('Cherwell shoreline'));
  assert.ok(scene.getObjectByName('White Bridges bank sedges'));
  assert.equal(scene.getObjectByName('Cherwell bankside tussocks'),undefined);
});
