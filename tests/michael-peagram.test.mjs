import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const imports=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(name,ctx,next){return next(imports[name]?new URL(imports[name],page).href:name,ctx);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const {ringOf}=await import('../web/src/geom.js');
const {PEAGRAM_ID,drawMichaelPeagram,peagramGroundPolygons}=await import('../web/src/michael-peagram.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const record=data.buildings.find(b=>b.id===PEAGRAM_ID);
const run=Math.hypot(18.8,32.6),c=18.8/run,s=32.6/run;
const at=(u,v)=>[-25.3+c*u-s*v,149.9+s*u+c*v];
const scene=new THREE.Group(),art=makeArt(scene);
assert.ok(drawMichaelPeagram(art,record));art.finish();scene.updateMatrixWorld(true);
const down=new THREE.Vector3(0,-1,0);
function roof(u,v){
  const [x,z]=at(u,v);
  return new THREE.Raycaster(new THREE.Vector3(x,18,z),down).intersectObjects(scene.children)[0]?.point.y;
}

test('the two rows of Peagram rooflights rise above the valley and the stepped returns',()=>{
  for(const ridge of [3.45,8.89,14.32,19.75,25.18,30.61]) {
    for(const v of [5.2,18.2]) {
      assert.ok(Math.abs(roof(ridge+.24,v)-14.24)<.12);
      assert.ok(roof(ridge+1.5,v)>roof(ridge+2.9,v));
      assert.ok(roof(ridge-.6,v)<13.2);
    }
  }
  assert.ok(Math.abs(roof(12.31,12.45)-12.15)<.10);
  assert.ok(Math.abs(roof(37.23,10.3)-10.83)<.1);
  assert.ok(Math.abs(roof(38,17.4)-7.89)<.1);
  for(const [name,id] of [['Michael Peagram Building',PEAGRAM_ID],['Studio','w940696210'],['Sports Hall','w823903897']])
    assert.deepEqual(data.mapFeatures.find(f=>f.name===name).osmIds,[id]);
});

test('the glazed dining wall and seven freestanding piers leave a walkable colonnade',()=>{
  const footprints=peagramGroundPolygons(record), walls=new Footprints(footprints);
  for(const u of [1.2,6.7,12.2,17.7,23.2,28.7,34.2]) assert.ok(walls.contains(...at(u,.52)));
  for(let u=2;u<=33;u+=.25) {
    assert.equal(walls.contains(...at(u,1.44)),false);
    assert.equal(walls.contains(...at(u,2.64)),true);
  }
  const ring=ringOf(record.r[0]).reverse(),reordered={...record,r:[[...ring.slice(3),...ring.slice(0,3)].flat()]};
  assert.deepEqual(peagramGroundPolygons(reordered),footprints);
});
