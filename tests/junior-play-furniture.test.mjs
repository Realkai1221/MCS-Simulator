import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const {Group,Raycaster,Vector3}=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const {drawJuniorPlayFort}=await import('../web/src/junior-play-furniture.js');

test('the fort steps rise to the deck and each hanging tread supports the avatar',()=>{
  const scene=new Group(), art=makeArt(scene);
  const terrain={height:(x,z)=>1+.055*(x+94)-.035*(z+95)};
  const fort=drawJuniorPlayFort(art,terrain);
  art.finish(); scene.updateMatrixWorld(true);
  const walls=new Footprints(fort.obstacles);
  const at=(u,v=0)=>[-94+.96*u+.28*v,-95-.28*u+.96*v];
  function floor(u) {
    const [x,z]=at(u);
    const y=fort.heightAt(x,z);
    const ray=new Raycaster(new Vector3(x,y+.22,z),new Vector3(0,-1,0));
    assert.ok(Math.abs(ray.intersectObject(scene,true)[0].point.y-y)<.003,'tread mesh at '+u);
    assert.equal(walls.contains(x,z),false);
    return y;
  }
  let previous=terrain.height(...at(-5.4));
  for(let i=0;i<6;i++) {
    const y=floor(-5.28+(i+.5)*.31);
    assert.ok(y>previous && y-previous<.29);
    previous=y;
  }
  assert.ok(Math.abs(floor(-2.5)-previous)<.002);
  const bridge=Array.from({length:8},(_,i)=>floor(-1.5+(i+.5)*.375));
  assert.ok(bridge[0]-bridge[3]>.15,'the middle of the suspended deck dips');
  assert.ok(Math.abs(bridge[7]-bridge[0])<.002);
  assert.ok(Math.abs(floor(2.5)-floor(-2.5))<.002);
  for(const [u,v] of [[0,.675],[0,-.675],[-2.5,.75],[2.5,-.75],[3.42,0]]) {
    assert.ok(walls.contains(...at(u,v)),'the sides bound the raised floor');
  }
  assert.equal(fort.heightAt(...at(0,1)),undefined,'ground beside the bridge');
  assert.equal(fort.heightAt(...at(-5.55,0)),undefined,'ground below the first step');
});
