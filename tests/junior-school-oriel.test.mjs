import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(s,c,next){return next(imports[s]?new URL(imports[s],page).href:s,c);}});
const THREE=await import('three');
const {drawSchoolHouse,SCHOOL_HOUSE_ID}=await import('../web/src/school-house.js');
const {makeArt}=await import('../web/src/world-art.js');
const record=JSON.parse(readFileSync(new URL('data/world.json',page))).buildings.find(b=>b.id===SCHOOL_HOUSE_ID);

test('the bridge-facing oriel has exposed canted lights beneath its surveyed north cross-gables',()=>{
  const house=new THREE.Group(),art=makeArt(house);
  drawSchoolHouse(art,record);
  art.finish();
  house.updateMatrixWorld(true);
  const start=new THREE.Vector3(1,0,-19.1);
  const along=new THREE.Vector3(14.9,0,15.4).normalize();
  const out=new THREE.Vector3(along.z,0,-along.x);
  function ray(s,y,n,direction) {
    const eye=start.clone().addScaledVector(along,s).addScaledVector(out,n);
    eye.y=y;
    return new THREE.Raycaster(eye,direction).intersectObjects(house.children)[0];
  }
  const inward=out.clone().negate();
  for(const y of [4.75,8.35]) {
    // Both canted flank lights must be exposed, set behind the two central lights.
    const front=ray(12.42,y,1.5,inward);
    assert.equal(front?.object.name,'Campus box-glass');
    assert.ok(front.distance<.75);
    for(const s of [11.50,14.10]) {
      const side=ray(s,y,1.5,inward);
      assert.equal(side?.object.name,'Campus box-glass');
      assert.ok(side.distance>front.distance+.22 && side.distance<front.distance+.58);
    }
  }
  const down=new THREE.Vector3(0,-1,0);
  for(const [s,survey] of [[5.7,13.6],[12.8,13.8],[19.8,13.2]]) {
    const top=ray(s,18,-.36,down)?.point.y;
    assert.ok(Math.abs(top-survey)<.3,'Cross-gable ridge at '+s+' m');
  }
  for(const s of [8.9,16.3])assert.ok(ray(s,18,-.36,down)?.point.y<11.65,'Valley at '+s+' m');
});
