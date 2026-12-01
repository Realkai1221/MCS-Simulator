import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,ctx,next) {
  return next(aliases[specifier]?new URL(aliases[specifier],page).href:specifier,ctx);
}});
const {Scene}=await import('three');
const {drawJuniorGardenTrees}=await import('../web/src/junior-garden-trees.js');

test('three garden trunks keep their full bare architecture through season and quality changes',()=>{
  const trees=[{x:0,z:0,height:15,radius:5},{x:30,z:5,height:14,radius:4,yaw:.65},{x:55,z:-2,height:12,radius:4}];
  const terrain={height:(x,z)=>.032*x+.012*z};
  let mobileCanopy;
  for(const quality of ['low','high']) {
    const scene=new Scene(), model=drawJuniorGardenTrees(scene,trees,terrain,quality,'winter');
    const [wood,leaves]=scene.children;
    assert.equal(scene.children.length,2);
    assert.ok(wood.visible && !leaves.visible && leaves.isInstancedMesh);
    const pos=wood.geometry.getAttribute('position');
    for(const tree of trees) {
      let foot=0, shaft=0, upperReach=0, highest=0;
      for(let i=0;i<pos.count;i++) {
        const distance=Math.hypot(pos.getX(i)-tree.x,pos.getZ(i)-tree.z);
        if(distance>tree.radius*1.4) continue;
        const agl=pos.getY(i)-terrain.height(tree.x,tree.z);
        if(agl<tree.height*.025) foot=Math.max(foot,distance);
        if(agl>tree.height*.055 && agl<tree.height*.075) shaft=Math.max(shaft,distance);
        if(agl>tree.height*.42) upperReach=Math.max(upperReach,distance);
        highest=Math.max(highest,agl);
      }
      assert.ok(foot>1.3*shaft && shaft>.20,'the base flares below a substantial shaft');
      assert.ok(upperReach>tree.radius*.80 && highest>tree.height*.95 && highest<tree.height*1.01,'bare limbs define the silhouette');
    }
    model.setSeason('summer');
    const summer=leaves.instanceMatrix.array.slice(), green=leaves.instanceColor.array.slice();
    if(mobileCanopy) assert.deepEqual(summer,mobileCanopy,'the same boughs carry the leaf masses at either quality');
    else mobileCanopy=summer;
    for(const name of ['spring','autumn']) {
      model.setSeason(name);
      assert.ok(leaves.visible);
      assert.notDeepEqual(leaves.instanceMatrix.array,summer);
      assert.notDeepEqual(leaves.instanceColor.array,green);
    }
    model.setSeason('winter');
    assert.ok(!leaves.visible && wood.visible);
    model.setSeason('summer');
    assert.deepEqual(leaves.instanceMatrix.array,summer);
    const triangles=(wood.geometry.index.count+leaves.count*leaves.geometry.index.count)/3;
    assert.ok(triangles<(quality==='low'?11000:18000));
  }
});
