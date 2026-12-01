import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {drawJuniorPlayground}=await import('../web/src/junior-playground.js');
const {Footprints}=await import('../web/src/world-data.js');
const {pointInRing,ringOf}=await import('../web/src/geom.js');
const read=name=>JSON.parse(readFileSync(new URL('data/'+name,page)));
const data=read('world.json'),meta=read('oxford-terrain.json');
const bytes=readFileSync(new URL('data/'+meta.file,page));
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

test('the fort stands inside the shaded riverside playground and the mapped trees are clear',()=>{
  const scene=new THREE.Group();
  const fort=drawJuniorPlayground(scene,null,data,terrain);
  scene.updateMatrixWorld(true);
  const clearing=scene.getObjectByName('The Spit tree-shaded clearing');
  assert.ok(clearing?.isMesh);
  const positions=clearing.geometry.getAttribute('position');
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),z=positions.getZ(i);
    assert.ok(Math.abs(positions.getY(i)-terrain.height(x,z)-.03)<.002);
  }
  const ring=ringOf(data.areas.find(area=>area.id==='w904311981').r[0]);
  const river=new Footprints(data.areas.filter(area=>area.k===4).map(area=>area.r.map(ringOf)));
  for(const [outline] of fort.obstacles) {
    for(const [x,z] of outline) {
      assert.ok(pointInRing(x,z,ring) && !river.contains(x,z));
      for(let i=0;i<data.trees.length;i+=4) {
        assert.ok(Math.hypot(x-data.trees[i],z-data.trees[i+1])>.65);
      }
    }
  }
  assert.equal(fort.heightAt(-94,-95)>terrain.height(-94,-95)+.55,true);
  for(const [x,z] of [[-91,-90],[-98,-114],[-16,-27],[40,94]]) {
    assert.equal(fort.heightAt(x,z),undefined,'surrounding terrain owns the walking height');
  }
});

test('the fort also renders on the fallback terrain and skips worlds without the Spit',()=>{
  const scene=new THREE.Group();
  const absent=drawJuniorPlayground(scene,null,{areas:[]},flatTerrain);
  assert.equal(scene.children.length,0);
  assert.deepEqual(absent.obstacles,[]);
  assert.equal(absent.heightAt(-94,-95),undefined);
  const fort=drawJuniorPlayground(scene,null,data,flatTerrain);
  assert.ok(scene.getObjectByName('The Spit timber playground'));
  assert.ok(fort.heightAt(-94,-95)>.5 && fort.heightAt(-94,-95)<1.2);
});
