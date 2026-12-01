import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,ctx,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,ctx);
}});
const {Scene}=await import('three');
const {drawCourtsideBench}=await import('../web/src/courtside-bench.js');
const {ringOf}=await import('../web/src/geom.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const read=name=>readFileSync(new URL('../web/data/'+name,import.meta.url));
const data=JSON.parse(read('world.json')), meta=JSON.parse(read('oxford-terrain.json')), bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

test('welded mesh follows the court sidelines and leaves the seat and playing approaches open',()=>{
  const scene=new Scene(), art=makeArt(scene);
  const shapes=drawCourtsideBench(scene,art,data,terrain);
  art.finish();
  const walls=new Footprints(shapes);
  const mesh=scene.getObjectByName('Milham Ford courtside weldmesh');
  const p=mesh.geometry.getAttribute('position'), uv=mesh.geometry.getAttribute('uv');
  const spectatorPanels=8, sidelineBays=10;
  assert.equal(p.count,(spectatorPanels+2*sidelineBays)*6);
  assert.equal(mesh.material.forceSinglePass,true);
  assert.equal(scene.children.length,3,'all rigid parts join two standard scene batches');
  for(let i=0;i<p.count;i+=6) {
    assert.equal(uv.getY(i),uv.getY(i+1),'square weldmesh');
    const top=i<spectatorPanels*6 ? 1.62 : 3.12;
    for(const [j,height] of [[0,.14],[1,.14],[2,top],[5,top]]) {
      const x=p.getX(i+j), z=p.getZ(i+j);
      assert.ok(Math.abs(p.getY(i+j)-terrain.height(x,z)-height)<.001);
    }
    const x=(p.getX(i)+p.getX(i+1))/2, z=(p.getZ(i)+p.getZ(i+1))/2;
    assert.ok(walls.contains(x,z),'collision matches the midpoint of every visible panel');
  }

  // Recover the local axes from the visible inner posts of the two wings.
  const dx=p.getX(24)-p.getX(0), dz=p.getZ(24)-p.getZ(0), gap=Math.hypot(dx,dz);
  const c=dx/gap,s=dz/gap, x0=(p.getX(24)+p.getX(0))/2,z0=(p.getZ(24)+p.getZ(0))/2;
  const at=(u,v)=>[x0+u*c-v*s,z0+u*s+v*c];
  assert.ok(walls.contains(...at(0,.47)),'seat');
  for(const u of [-11,-2.29,2.29,11]) {
    for(let v=-1;v<=2;v+=.20) for(const edge of [-.32,.32]) {
      assert.equal(walls.contains(...at(u+edge,v)),false,'avatar width fits gaps and both ends');
    }
  }
  for(let u=-11;u<=11;u+=.25) {
    assert.equal(walls.contains(...at(u,-1)),false,'continuous path behind the wings');
    assert.equal(walls.contains(...at(u,1.7)),false,'continuous path in front');
  }
  const buildings=new Footprints(data.buildings.map(b=>b.r.map(ringOf)));
  const venue=data.mapFeatures.find(f=>f.id==='milham-ford');
  const markedCourts=data.areas.filter(a=>venue.courtIds.includes(a.id));
  assert.equal(markedCourts.length,6);
  const uOf=([x,z])=>(x-x0)*c+(z-z0)*s, vOf=([x,z])=>-(x-x0)*s+(z-z0)*c;
  const doubles=markedCourts.flatMap(row=>ringOf(row.r[0]));
  const baseline=Math.min(...doubles.map(vOf)), sidelines=doubles.map(uOf);
  const minU=Math.min(...sidelines),maxU=Math.max(...sidelines);
  for(const [footprint] of shapes) for(const point of footprint) {
    assert.equal(buildings.contains(...point),false);
    if(uOf(point)>minU && uOf(point)<maxU)
      assert.ok(baseline-vOf(point)>7.4,'the spectator bay leaves a clear baseline run-off');
    else assert.ok(uOf(point)<minU-2 || uOf(point)>maxU+2,'outer doubles sidelines have a clear run-off');
  }
  for(const wing of [0,1]) {
    const first=(spectatorPanels+wing*sidelineBays)*6, last=first+(sidelineBays-1)*6+1;
    const start=[p.getX(first),p.getZ(first)], end=[p.getX(last),p.getZ(last)];
    assert.ok(Math.hypot(end[0]-start[0],end[1]-start[1])>28,'a substantial courtside screen');
    assert.ok(Math.abs(uOf(start)-uOf(end))<.001,'runs parallel to play');
    for(const v of [vOf(start)-1.5,vOf(end)+1.5]) for(const offset of [-1,0,1])
      assert.equal(walls.contains(...at(uOf(start)+offset,v)),false,'open walking approach at each end');
  }
});
