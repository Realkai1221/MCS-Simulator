import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(specifier,context,next) {
  return next(imports[specifier] ? new URL(imports[specifier],page).href : specifier,context);
}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {ringOf,pointInRing}=await import('../web/src/geom.js');
const {drawStHildasSouth}=await import('../web/src/st-hildas-south.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const record=data.buildings.find(b=>b.id==='r12604937');
const plane=(u,v)=>[-100.4+(u+v)*Math.SQRT1_2,207.4+(v-u)*Math.SQRT1_2];

function build(record) {
  const group=new THREE.Group(), art=makeArt(group);
  assert.equal(drawStHildasSouth(art,record),true);
  art.finish();group.updateMatrixWorld(true);
  return group;
}
function roofAt(group,x,z) {
  const probe=new THREE.Raycaster(new THREE.Vector3(x,30,z),new THREE.Vector3(0,-1,0));
  return probe.intersectObjects(group.children,false)[0]?.point.y;
}

test('South Building retains the measured flat service roof, villa ridges and separate dining wing',()=>{
  const group=build(record);
  // Independent 1 m last-return survey samples relative to the median ground elevation.
  for(const [u,v,height] of [[45,0,4.0],[49,7,13.4],[25,6,11.6],[37,24,11.3],[43,23,9.1],[9,12,13.3]]) {
    const observed=roofAt(group,...plane(u,v));
    assert.ok(Math.abs(observed-height)<.8,'Survey sample '+[u,v]+': '+observed+' versus '+height);
  }
  const ring=ringOf(record.r[0]);
  for(const [u,v] of [[27,-2],[8,19],[23,21],[43,12],[30,28]]) {
    const [x,z]=plane(u,v);
    assert.equal(pointInRing(x,z,ring),false);
    assert.equal(roofAt(group,x,z),undefined,'Mapped recess '+[u,v]);
  }
});

test('the arcaded lawn veranda stays open, and OSM node order leaves the model intact',()=>{
  const group=build(record), [x,z]=plane(3.2,14.4);
  const direction=new THREE.Vector3(-Math.SQRT1_2,0,-Math.SQRT1_2);
  const hit=new THREE.Raycaster(new THREE.Vector3(x,1.5,z),direction).intersectObjects(group.children,false)[0];
  assert.ok(hit.distance>1.6 && hit.distance<2.5,'Open veranda before the recessed wall: '+hit.distance);
  const ring=ringOf(record.r[0]).reverse();
  const reordered=build({...record,r:[ring.slice(5).concat(ring.slice(0,5)).flat()]});
  for(const [index,mesh] of group.children.entries()) {
    const other=reordered.children[index];
    assert.equal(mesh.name,other.name);
    assert.deepEqual(mesh.isInstancedMesh?mesh.instanceMatrix.array:mesh.geometry.attributes.position.array,
      other.isInstancedMesh?other.instanceMatrix.array:other.geometry.attributes.position.array);
  }
});
