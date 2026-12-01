import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {drawSchoolHouse}=await import('../web/src/school-house.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const record=data.buildings.find(b=>b.id==='w130878031');
const group=new THREE.Group(),art=makeArt(group);
drawSchoolHouse(art,record);
art.finish();
group.updateMatrixWorld(true);

// Sight lines start two metres out from the mapped pavement elevation.
const along=new THREE.Vector3(1,0,-1).normalize(), inward=new THREE.Vector3(-1,0,-1).normalize();
function view(s,y) {
  const eye=new THREE.Vector3(3.3,y,23.8).addScaledVector(along,s).addScaledVector(inward,-2);
  return new THREE.Raycaster(eye,inward).intersectObject(group,true)[0];
}

test('Cowley Place has recessed stone-mullioned lights and an asymmetric lower storey',()=>{
  for(const [s,y] of [[3.52,8.64],[8.93,8.64],[14.72,8.64],[3.52,5.32],[8.93,5.32],[14.72,5.32],
    [8.95,2.04],[14.5,2.04],[17.23,2.04]]) {
    const hit=view(s,y);
    assert.equal(hit?.object.name,'Campus box-glass','glass visible through the façade at '+[s,y]);
    assert.ok(hit.distance>2.12 && hit.distance<2.18,'glazing setback at '+[s,y]);
  }
  assert.equal(view(16.12,2.04)?.object.name,'Campus rubble surfaces','pier between three-light group and single light');
  assert.equal(view(4.35,1.4)?.object.name,'Campus box-timber');
  for(const s of [3.15,8.55,14.34])assert.equal(view(s,10.7)?.object.name,'Campus box-plain','blind gable panel');
});

test('both Cowley Place chimney caps rise above the street roof at their surveyed heights',()=>{
  const down=new THREE.Vector3(0,-1,0);
  for(const [u,v,height] of [[32.87,21.92,15.16],[25.29,26.03,14.43]]) {
    const eye=new THREE.Vector3(-24.6+.72083289*u+.69310890*v,22,1.7+.69310890*u-.72083289*v);
    const roof=new THREE.Raycaster(eye,down).intersectObject(group,true)[0];
    assert.ok(Math.abs(roof?.point.y-height)<.16,'shaft at '+[u,v]);
  }
});
