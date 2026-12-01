import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html',import.meta.url);
const {imports} = JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next) {
  return next(imports[id] ? new URL(imports[id],page).href : id,ctx);
}});
const {Group,Raycaster,Vector3} = await import('three');
const {makeArt} = await import('../web/src/world-art.js');
const {Footprints} = await import('../web/src/world-data.js');
const {drawJuniorPlayFurniture} = await import('../web/src/junior-play-furniture.js');

test('pod height follows each rendered timber top and the bench collider follows its slats',()=>{
  const group=new Group(),art=makeArt(group);
  const grade=(x,z)=>3.5+.12*x-.075*z;
  const angle=Math.PI/3, benches=[[0,0,angle]], pods=[[2,2],[3,2.3],[4,2],[5,2.3],[6,2]];
  const {heightAt,obstacles}=drawJuniorPlayFurniture(art,grade,{benches,pods});
  art.finish();
  group.updateMatrixWorld(true);
  const obstaclesAt=new Footprints(obstacles), down=new Vector3(0,-1,0);
  function visibleTop(x,z) {
    return new Raycaster(new Vector3(x,12,z),down).intersectObject(group,true)[0]?.point.y;
  }
  for(const [x,z] of pods) {
    assert.equal(obstaclesAt.contains(x,z),false);
    for(const [dx,dz] of [[0,0],[.17,.08],[-.19,.07]]) {
      const h=heightAt(x+dx,z+dz);
      assert.ok(h>grade(x+dx,z+dz)+.09 && h<grade(x+dx,z+dz)+.32);
      assert.ok(Math.abs(visibleTop(x+dx,z+dz)-h)<.003);
    }
    assert.equal(heightAt(x+.28,z+.28),undefined,'the cap query excludes corners outside its polygon');
  }
  const at=(u,v)=>[u*Math.cos(angle)-v*Math.sin(angle),u*Math.sin(angle)+v*Math.cos(angle)];
  const inside=at(.86,.162), outside=at(.86,.27);
  assert.ok(obstaclesAt.contains(...inside));
  assert.ok(visibleTop(...inside)>grade(...inside)+.3);
  assert.equal(heightAt(...inside),undefined);
  assert.equal(obstaclesAt.contains(...outside),false);
  assert.equal(visibleTop(...outside),undefined);
  assert.equal(obstacles.length,1);
});
