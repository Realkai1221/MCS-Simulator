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
const {drawMilhamFord,drawTennisCourts}=await import('../web/src/courts.js');
const {pointInRing,ringOf}=await import('../web/src/geom.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints,frameOf}=await import('../web/src/world-data.js');
const read=name=>readFileSync(new URL('../web/data/'+name,import.meta.url));
const data=JSON.parse(read('world.json')), meta=JSON.parse(read('oxford-terrain.json')), bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const venue=data.mapFeatures.find(f=>f.id==='milham-ford');
const apron=ringOf(venue.r[0]), courts=data.areas.filter(a=>venue.courtIds.includes(a.id));

test('six grounded ball stops leave the marked run-offs and passages open',()=>{
  const scene=new Scene(), art=makeArt(scene);
  const walls=new Footprints(drawMilhamFord(scene,art,data,terrain.height));
  const plain=new Scene(), grass=makeArt(plain);
  const netsOnly=new Footprints(drawTennisCourts(plain,grass,courts,terrain.height,'Summer grass',true));
  const mesh=scene.getObjectByName('Milham Ford tennis nets');
  const positions=mesh.geometry.getAttribute('position'), uv=mesh.geometry.getAttribute('uv');
  assert.equal(courts.length,6);
  // Both kinds of net share the same see-through mesh and material.
  assert.equal(positions.count-plain.children[0].geometry.getAttribute('position').count,6*2*6);
  assert.equal(scene.children.length,1);
  for(const [i,court] of courts.entries()) {
    const f=frameOf(ringOf(court.r[0])), c=Math.cos(f.angle), s=Math.sin(f.angle);
    const at=(distance,side)=>{
      const u=(f.length/2+distance)*Math.sign(s);
      return [f.x+u*c-side*s,f.z+u*s+side*c];
    };
    assert.ok(walls.contains(...at(5.7,0)));
    assert.ok(!netsOnly.contains(...at(5.7,0)),'summer grass courts only have centre nets');
    assert.ok(!walls.contains(...at(4.9,0)),'clear run-off from baseline');
    assert.ok(!walls.contains(...at(6.5,0)),'clear route behind screen');
    for(const side of [-4.8,4.8]) assert.ok(!walls.contains(...at(5.7,side)),'walkable gap beside frame');
    for(const side of [-4,4]) assert.ok(walls.contains(...at(5.45,side)),'stabilising foot');
    const begin=i*60+48; // eight centre-net sections followed by two backstop sections
    assert.notEqual(uv.getY(begin),uv.getY(begin+1),'diamond weave on backstop');
    assert.equal(uv.getY(i*60),uv.getY(i*60+1),'square weave on centre net');
    for(let j=begin;j<begin+12;j++) {
      const x=positions.getX(j), z=positions.getZ(j), agl=positions.getY(j)-terrain.height(x,z);
      assert.ok(pointInRing(x,z,apron));
      assert.ok(Math.min(Math.abs(agl-.15),Math.abs(agl-2.65))<.001);
    }
  }
});
