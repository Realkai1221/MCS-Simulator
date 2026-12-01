import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(s,c,next){return next(imports[s]?new URL(imports[s],page).href:s,c);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {drawIffleyBusStopTerrace,fitsIffleyBusStopTerrace,IFFLEY_BUS_STOP_TERRACE_ID}=await import('../web/src/iffley-bus-stop-terrace.js');
const record=JSON.parse(readFileSync(new URL('data/world.json',page))).buildings.find(b=>b.id===IFFLEY_BUS_STOP_TERRACE_ID);
const origin=new THREE.Vector3(111.3,0,112.5),along=new THREE.Vector3(19.1,0,33.9).normalize();
const inward=new THREE.Vector3(along.z,0,-along.x),down=new THREE.Vector3(0,-1,0);
const at=(u,v,h)=>origin.clone().addScaledVector(along,u).addScaledVector(inward,v).setY(h);
function model(b) {
  const group=new THREE.Group(),art=makeArt(group);
  drawIffleyBusStopTerrace(art,b);art.finish();group.updateMatrixWorld(true);return group;
}
const main=model(record), ray=new THREE.Raycaster();
const hit=(group,u,v,h,dir)=>{ray.set(at(u,v,h),dir);return ray.intersectObject(group,true)[0];};

test('the bus-stop terrace has four tall red-and-buff houses, a lower brick roof and the taller rendered pair',()=>{
  const pairs=record.r[0].reduce((r,n,i)=>i%2?r:[...r,[n,record.r[0][i+1]]],[]).reverse();
  const reordered={...record,r:[pairs.slice(3).concat(pairs.slice(0,3)).flat()]};
  assert.ok(fitsIffleyBusStopTerrace(record) && fitsIffleyBusStopTerrace(reordered));
  for(const g of [main,model(reordered)]) {
    const roof=(u,v)=>hit(g,u,v,18,down)?.point.y;
    for(const [u,h] of [[3,11.1],[8,11.1],[14,11.1],[19,11.1],[25,8.5],[31,11.2],[36,11.2]])
      assert.ok(Math.abs(roof(u,5.1)-h)<.21);
    assert.ok(roof(13.1,15)>2.8 && roof(13.1,15)<4.7,'low return inside mapped outline');
    assert.equal(roof(9,13.3),undefined,'open recess between two rear wings');
    assert.ok(roof(11.2,5.07)>12.7);
  }
  assert.equal(fitsIffleyBusStopTerrace({...record,r:[[0,0,1,1,1,0]]}),false);
});

test('walking past reveals ground-floor bay cheeks and the forward upper oriel',()=>{
  for(const [u,vGuess] of [[3.7,0],[7.72,0],[25.9,.56]]) {
    const result=hit(main,u,-2,1.10,inward);
    assert.equal(result?.object.name,'Campus box-glass','street-facing bay sash');
    assert.ok(Math.abs(result.distance-2-vGuess)<.22);
  }
  const upper=hit(main,30.21,-2,4.82,inward), recessed=hit(main,1.70,-2,4.76,inward);
  assert.ok(upper && recessed);
  assert.equal(upper.object.name,'Campus box-glass');
  assert.equal(recessed.object.name,'Campus box-glass');
  assert.ok(recessed.distance-upper.distance>.70,'oriel projects over the street-level bay');
});
