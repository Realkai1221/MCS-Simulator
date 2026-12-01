import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {drawJuniorGarden}=await import('../web/src/junior-garden.js');
const {ringOf,centroidOf}=await import('../web/src/geom.js');
const {Footprints}=await import('../web/src/world-data.js');
const read=name=>JSON.parse(readFileSync(new URL('data/'+name,page)));
const data=read('world.json'),meta=read('oxford-terrain.json'),bytes=readFileSync(new URL('data/'+meta.file,page));
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const group=drawJuniorGarden(new THREE.Scene(),data,terrain,'high','spring');
group.updateMatrixWorld(true);
const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
function ground(mesh,x,z) {
  ray.set(new THREE.Vector3(x,20,z),down);
  return ray.intersectObject(mesh)[0]?.point.y;
}

test('the two lawns and four mapped beds frame the curved walks on the measured grade',()=>{
  const lawn=group.getObjectByName('Tended lawns'),beds=group.getObjectByName('Perennial beds');
  const walks=group.getObjectByName('Curved gravel walks');
  for(const [id,mesh,offset] of [['w904311964',lawn,.034],['w904311977',lawn,.034],
    ...['w904311973','w904311974','w904311975','w904311976'].map(id=>[id,beds,.043])]) {
    const [x,z]=centroidOf(ringOf(data.areas.find(a=>a.id===id).r[0]));
    assert.ok(Math.abs(ground(mesh,x,z)-terrain.height(x,z)-offset)<.045,id);
  }
  // Sample the uninterrupted pale walk between the planted borders, then
  // around the street lawn's rounded tip and down the side facing School House.
  for(const [x,z] of [[-44,-23.12],[-34,-20.05],[-24,-17.11],[-14,-14.82],[-6.69,-19.59],[-18.48,-7.28]]) {
    assert.ok(Math.abs(ground(walks,x,z)-terrain.height(x,z)-.028)<.045,'gravel at '+[x,z]);
    assert.equal(ground(lawn,x,z),undefined,'lawn ends at gravel');
    assert.equal(ground(beds,x,z),undefined,'beds stay clear of walk');
  }
  // The April street view brings turf forward behind the two large trees,
  // with a pale skirt in front and clear space at the school sign and pavement.
  for(const [x,z] of [[0,-30],[-5,-28]])assert.ok(Number.isFinite(ground(lawn,x,z)));
  assert.ok(Number.isFinite(ground(walks,.15,-32.63)));
  assert.equal(ground(lawn,.15,-32.63),undefined);
  for(const [x,z] of [[7.3,-26.9],[3,-32.5],[3,-34.3],[-1.8,-39.2],[13,13],[-91.4,-89.9]]) {
    for(const mesh of [walks,lawn,beds])assert.equal(ground(mesh,x,z),undefined);
  }
  const solids=new Footprints([...data.buildings.map(b=>b.r.map(ringOf)),...data.areas.filter(a=>a.k===4).map(a=>a.r.map(ringOf))]);
  for(const mesh of [walks,lawn,beds]) {
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++)assert.ok(!solids.contains(p.getX(i),p.getZ(i)),'garden stays on open land');
  }
});

test('spring brings back the same planted clumps without rebuilding the foliage or terrain',()=>{
  const leaf=group.getObjectByName('Border foliage'), heads=group.getObjectByName('Spring bulbs');
  assert.equal(group.name,'Junior School Garden');
  assert.equal(heads.children.length,1);assert.equal(leaf.children.length,1);
  const petals=heads.children[0].geometry;
  group.userData.setSeason('winter');assert.equal(heads.visible,false);assert.equal(leaf.visible,true);
  group.userData.setSeason('spring');assert.equal(heads.visible,true);assert.equal(heads.children[0].geometry,petals);
  const light=drawJuniorGarden(new THREE.Scene(),data,flatTerrain,'low','winter');
  assert.equal(light.getObjectByName('Spring bulbs').visible,false);
  assert.ok(light.getObjectByName('Border foliage').children[0].geometry.attributes.position.count<leaf.children[0].geometry.attributes.position.count);
  const empty=new THREE.Scene();
  assert.equal(drawJuniorGarden(empty,{areas:[]},flatTerrain),null);
  assert.equal(empty.children.length,0);
});
