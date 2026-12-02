import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const {Raycaster,Vector3}=await import('three');
const {FlatBuilder,rgb}=await import('../web/src/geom.js');
const {groundMaterial}=await import('../web/src/ground-material.js');
const {addMainQuadPaving,finishMainQuadPaving}=await import('../web/src/main-quad-paving.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const meta=JSON.parse(read('oxford-terrain.json')),bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

const builder=new FlatBuilder(terrain,1.5);
// A shared batch can have other details on either side of the quad vertex ranges.
builder.ribbon([[30,100],[32,100]],.14,.06,rgb('#aaa99a'),false);
addMainQuadPaving(builder);
builder.disc(35,100,.25,.06,rgb('#e5e4d5'),12);
const mesh=builder.mesh(groundMaterial('path'),-78);
finishMainQuadPaving(builder,mesh);
const ray=new Raycaster(),down=new Vector3(0,-1,0);
function top(x,z) {
  ray.set(new Vector3(x,terrain.height(x,z)+2,z),down);
  return ray.intersectObject(mesh,false)[0];
}

test('the 1928 apron, detached pad and Science return fit their surveyed edges',()=>{
  for(const [x,z] of [[20.95,76.43],[20.43,79.10],[25.27,79.26],[51.47,95.40],[52.83,96.69]]) {
    assert.ok(top(x,z),'Expected paving at '+[x,z]);
  }
  // Tarmac separates the small pad from the wall apron. At Science the
  // ramp projects only from the short end of the larger paved recess.
  for(const [x,z] of [[21.26,76.46],[24.38,79.19],[26.13,79.33],[52.39,96.95],[51.12,95.60]]) {
    assert.equal(top(x,z),undefined,'Tarmac remains exposed at '+[x,z]);
  }
  assert.ok(top(20.8,66.8),'Paved infill at the north corner of the yard');
  assert.equal(top(20.8,65.95),undefined,'Infill stops at the existing Big School walk');
});

test('the long Colin Sanders flag course has continuous pointing up to its yard edge',()=>{
  // A two-metre transect crosses several slab joints on the measured slope.
  for(let i=0;i<=200;i++) {
    const x=41.6796+1.724*i/200, z=129.4205-1.014*i/200;
    const hit=top(x,z);
    assert.ok(hit,'Gap beneath flags or pointing at '+[x,z]);
    assert.ok(Math.abs(hit.point.y-terrain.height(x,z)-.052)<.025,'Flag course follows the grade');
  }
  assert.ok(top(41.173,128.558),'Outer edging');
  assert.equal(top(41.056,128.360),undefined,'Yard asphalt immediately beyond edging');
});

test('stone and concrete finishes leave neighbouring marks and the iron covers intact',()=>{
  const finish=mesh.geometry.getAttribute('quadFinish');
  assert.equal(finish.count,mesh.geometry.getAttribute('position').count);
  for(const [x,z,kind] of [[31,100,0],[35,100,0],[33.45,88.28,0],
    [41.68,129.42,1],[52.83,96.69,1],[51.47,95.40,2],[20.43,79.10,2],[25.27,79.26,2]]) {
    const hit=top(x,z);
    assert.ok(hit,'Expected surface at '+[x,z]);
    for(const index of [hit.face.a,hit.face.b,hit.face.c]) {
      assert.equal(finish.getX(index),kind,'Finish at '+[x,z]);
    }
  }
});
