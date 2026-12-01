import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(s,c,next) {return next(aliases[s]?new URL(aliases[s],page).href:s,c);}});
const THREE=await import('three');
const {HILDAS_PAVILION_ID,drawHildasPavilion}=await import('../web/src/hildas-pavilion.js');
const {decodeTerrain,flatTerrain}=await import('../web/src/terrain.js');
const source=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(source('world.json')),info=JSON.parse(source('oxford-terrain.json'));
const bytes=source(info.file), terrain=decodeTerrain(info,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const scene=new THREE.Scene(),group=drawHildasPavilion(scene,data,terrain);
scene.updateMatrixWorld(true);
const down=new THREE.Vector3(0,-1,0),ray=new THREE.Raycaster();
function height(x,z) {
  ray.set(new THREE.Vector3(x,30,z),down);
  return ray.intersectObject(group)[0]?.point.y;
}

test('the pentagonal roof rises to the off-centre lantern recorded in the EA surface survey',()=>{
  // March 2020 last returns at world X/Z, relative to 55 m ODN. Single metre
  // cells smooth the edge of the cap and do not resolve the shallow standing seams.
  for(const [x,z,expected] of [[-63,110,12.093],[-69,110,9.152],[-65,116,9.899],[-70,116,9.260],[-63,119,9.538]]) {
    assert.ok(Math.abs(height(x,z)-expected)<.56,'Roof surface at '+[x,z]+' is '+height(x,z));
  }
  assert.ok(Math.abs(group.position.y-3.28)<.005);
  assert.ok(height(-63.8,109.6)>12.05);
  assert.ok(height(-65,114)<11.05);
  // Reversing the ring and changing the starting vertex preserves both elevations.
  const record=data.buildings.find(b=>b.id===HILDAS_PAVILION_ID);
  const r=record.r[0],points=Array.from({length:5},(_,i)=>r.slice(2*i,2*i+2)).reverse();
  points.push(points.shift());
  const other=drawHildasPavilion(new THREE.Scene(),{buildings:[{...record,r:[points.flat()]}]},flatTerrain);
  assert.equal(other.getObjectByName('Pavilion glazing').geometry.attributes.position.count,
    group.getObjectByName('Pavilion glazing').geometry.attributes.position.count);
  const original=new THREE.Box3().setFromObject(group),rotated=new THREE.Box3().setFromObject(other);
  for(const axis of ['x','z']) {
    assert.equal(original.min[axis],rotated.min[axis]);assert.equal(original.max[axis],rotated.max[axis]);
  }
  assert.equal(drawHildasPavilion(scene,{buildings:[]},terrain),null);
});

test('the river elevation has clear lower glazing, bronze upper screens and a solid retaining face',()=>{
  const glass=group.getObjectByName('Pavilion glazing'),screen=group.getObjectByName('Pavilion oak-leaf bronze screens');
  assert.ok(glass.material.transparent && glass.material.opacity<.7);
  const pixel=screen.material.map.image.data;
  assert.ok(pixel.some((n,i)=>i%4===3 && n===0));
  assert.ok(pixel.some((n,i)=>i%4===3 && n===255));
  const fromWest=(z,y,target)=>{
    ray.set(new THREE.Vector3(-90,y,z),new THREE.Vector3(1,0,0));
    return ray.intersectObject(target).length>0;
  };
  assert.ok(fromWest(109,4.6,glass));
  assert.ok([115.6,116,116.4].some(z=>fromWest(z,6.8,screen)));
  assert.equal(fromWest(116,4.6,screen),false);
  assert.ok(fromWest(116,1.5,group));
});

test('garden approach returns the visible grade and releases walking to the measured terrain at its edges',()=>{
  const query=group.userData.groundHeightAt;
  for(const [x,z] of [[-56.9,106.5],[-55.25,114.0],[-66.8,123.35]]) {
    const y=query(x,z);
    assert.ok(Number.isFinite(y),'Approach at '+[x,z]);
    assert.ok(Math.abs(height(x,z)-y)<.003);
  }
  for(const [x,z] of [[-80,111],[-45,115],[-65,95],[-66,113]]) assert.equal(query(x,z),undefined);
});
