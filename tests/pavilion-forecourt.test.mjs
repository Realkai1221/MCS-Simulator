import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(specifier,context,next) {
  return next(imports[specifier]?new URL(imports[specifier],page).href:specifier,context);
}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const {drawPavilionForecourt}=await import('../web/src/pavilion-forecourt.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json'));
const bytes=read(meta.file), terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

test('wicket covers sit above the surveyed pavilion flags and occupy only their summer parking area',()=>{
  const apron=new THREE.Group(), gear=new THREE.Group();
  const ground=makeArt(apron),summer=makeArt(gear);
  const covers=drawPavilionForecourt(ground,summer,data,terrain);
  assert.equal(covers.length,4);
  ground.finish();summer.finish();
  apron.updateMatrixWorld(true);gear.updateMatrixWorld(true);
  const solid=new Footprints(covers);
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
  function surface(group,x,z) {
    ray.set(new THREE.Vector3(x,10,z),down);
    return ray.intersectObjects(group.children)[0]?.point.y;
  }
  // Independent line along the mapped front wall, from scoreboard to clock.
  const len=Math.hypot(5.5,26.8),pt=(u,v)=>[-41.9+(26.8*v-5.5*u)/len,290.1+(26.8*u+5.5*v)/len];
  for(const u of [3,10,17,24]) {
    const [x,z]=pt(u,3.22),[lipX,lipZ]=pt(u,4.62);
    const flag=surface(apron,x,z),canvas=surface(gear,x,z);
    assert.ok(Math.abs(flag-terrain.height(x,z)-.057)<.02);
    assert.ok(canvas-flag>.83&&canvas-flag<1.13);
    assert.ok(canvas-surface(gear,lipX,lipZ)>.35);
    assert.equal(solid.contains(x,z),true);
    for(const v of [1.2,4.94]) {
      const lane=pt(u,v);
      assert.ok(Number.isFinite(surface(apron,...lane)));
      assert.equal(solid.contains(...lane),false);
      assert.equal(surface(gear,...lane),undefined);
    }
  }
  assert.equal(surface(apron,...pt(12,5.2)),undefined);
  assert.deepEqual(drawPavilionForecourt(ground,summer,{buildings:[]},terrain),[]);
});
