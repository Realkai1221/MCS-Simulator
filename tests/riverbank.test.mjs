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
const {drawRiverbank}=await import('../web/src/riverbank.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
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
