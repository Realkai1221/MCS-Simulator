import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(name,ctx,next){return next(imports[name]?new URL(imports[name],page).href:name,ctx);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {ringOf,pointInRing}=await import('../web/src/geom.js');
const {foundation,decodeTerrain}=await import('../web/src/terrain.js');
const {QUINN_ID,drawQuincentenary}=await import('../web/src/quincentenary.js');
const world=JSON.parse(readFileSync(new URL('data/world.json',page)));
const info=JSON.parse(readFileSync(new URL('data/oxford-terrain.json',page)));
const bytes=readFileSync(new URL('data/'+info.file,page));
const dtm=decodeTerrain(info,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const record=world.buildings.find(b=>b.id===QUINN_ID),ring=ringOf(record.r[0]);
const base=foundation(dtm,ring)+info.datumODN;
function model(r) {
  const g=new THREE.Group(),art=makeArt(g); assert.ok(drawQuincentenary(art,r));art.finish();g.updateMatrixWorld(true);return g;
}
const m=model(record);
const len=Math.hypot(12.7,22.5),dx=12.7/len,dz=22.5/len;
const pt=(u,v)=>[92.2+u*dx-v*dz,121.8+u*dz+v*dx];
const down=new THREE.Vector3(0,-1,0);
function roof(u,v) {
  const [x,z]=pt(u,v);
  return new THREE.Raycaster(new THREE.Vector3(x,20,z),down)
    .intersectObject(m.getObjectByName('Campus slate surfaces'))[0]?.point.y;
}
test('the Quinn roof follows both published ridges and retains its mapped indentations',()=>{
  for(const u of [8,15,21]) {
    assert.ok(Math.abs(roof(u,6.92)+base-68.260)<.015);
    assert.ok(Math.abs(roof(u,13.0)+base-68.565)<.015);
    assert.ok(roof(u,9.85)>5.9 && roof(u,9.85)<6.3);
  }
  for(let u=.4;u<25.4;u+=.8) for(let v=.4;v<16.8;v+=.8) {
    assert.equal(Number.isFinite(roof(u,v)),pointInRing(...pt(u,v),ring));
  }
  const g=m.getObjectByName('Campus glass surfaces').geometry;
  assert.ok(g.attributes.position.count>6*11,'rooflights and façade glazing share one glass draw');
});

test('the inset casements and brick reveals follow the northwest gable after an OSM ring reorder',()=>{
  const [x,z]=pt(-2,6.35), dir=new THREE.Vector3(dx,0,dz);
  const within=new THREE.Raycaster(new THREE.Vector3(x,4.8,z),dir);
  const hits=within.intersectObjects(m.children,true);
  assert.ok(hits[0].object.name.includes('glass'));
  const [wx,wz]=pt(-2,4.72);
  const wall=new THREE.Raycaster(new THREE.Vector3(wx,4.8,wz),dir).intersectObjects(m.children,true)[0];
  assert.ok(wall.object.name.includes('brick'));
  assert.ok(hits[0].distance-wall.distance>.085 && hits[0].distance-wall.distance<.13);
  const back=[...ring].reverse(), reordered=model({...record,r:[[...back.slice(2),...back.slice(0,2)].flat()]});
  for(const mesh of m.children) {
    const second=reordered.getObjectByName(mesh.name);
    assert.deepEqual(mesh.isInstancedMesh?mesh.instanceMatrix.array:mesh.geometry.attributes.position.array,
      second.isInstancedMesh?second.instanceMatrix.array:second.geometry.attributes.position.array);
  }
});
