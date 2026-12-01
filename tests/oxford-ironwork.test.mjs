import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,ctx,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,ctx);
}});
const {Scene,Box3}=await import('three');
const {drawGardenGate,drawGardenRailing}=await import('../web/src/oxford-ironwork.js');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const terrain={height:(x,z)=>1.5+.035*x+.037*z};

test('open leaves and piers have distinct footprints and a clear centre after rotation or reflection',()=>{
  for(const [angle,swing] of [[0,1],[.76,-1],[-1.29,1]]) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,v=0)=>[-8+u*c-v*s,15+u*s+v*c];
    const scene=new Scene(), art=makeArt(scene);
    const gate=drawGardenGate(art,terrain,at(-2),at(2),{swing});
    const left=drawGardenRailing(art,terrain,at(-7.2),at(-2.32));
    const right=drawGardenRailing(art,terrain,at(2.32),at(7.2));
    assert.deepEqual([gate.length,left.length,right.length],[4,1,1]);
    const collision=new Footprints([...gate,...left,...right]);
    for(const u of [-6,-4,-2,2,4,6]) assert.ok(collision.contains(...at(u)));
    for(const side of [-1,1]) {
      const u=side*(2-.29-.83*Math.cos(65*Math.PI/180));
      const v=swing*.83*Math.sin(65*Math.PI/180);
      assert.ok(collision.contains(...at(u,v)),'iron leaf');
      assert.equal(collision.contains(...at(u,-v)),false,'unused sweep is walkable');
    }
    for(let v=-1.9;v<1.9;v+=.15) for(const u of [-.47,0,.47])
      assert.equal(collision.contains(...at(u,v)),false,'walk through the open centre');

    art.finish();
    assert.ok(scene.children.length<=5,'posts, stone blocks, finials and scrolls join shared art batches');
    for(const mesh of scene.children) {
      for(const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
      if(mesh.isInstancedMesh) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    }
    const tallest=new Box3().setFromObject(scene.getObjectByName('Campus crown-masonry')).max.y;
    const maxGrade=Math.max(terrain.height(...at(-2)),terrain.height(...at(2)));
    assert.ok(tallest>maxGrade+2.23 && tallest<maxGrade+2.28,'each stone pier has a raised ball finial');
    const iron=scene.getObjectByName('Campus plain surfaces').geometry.attributes.position;
    let friezeVertices=0;
    for(let i=0;i<iron.count;i++) {
      const x=iron.getX(i), y=iron.getY(i), z=iron.getZ(i);
      const v=-(x+8)*s+(z-15)*c;
      if(v*swing>.32 && v*swing<1.25 && y>terrain.height(x,z)+1 && y<terrain.height(x,z)+1.5) friezeVertices++;
    }
    assert.ok(friezeVertices>200,'curled ribbon friezes on both opened leaves');
  }
});

test('coincident rail ends and a gate narrower than its two piers produce no geometry',()=>{
  const scene=new Scene(), art=makeArt(scene);
  assert.deepEqual(drawGardenRailing(art,terrain,[0,0],[0,0]),[]);
  assert.deepEqual(drawGardenGate(art,terrain,[0,0],[.38,0]),[]);
  art.finish();
  assert.equal(scene.children.length,0);
});
