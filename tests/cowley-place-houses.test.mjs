import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {drawCowleyPlaceHouses,COWLEY_PLACE_HOUSES_ID}=await import('../web/src/cowley-place-houses.js');
const world=JSON.parse(readFileSync(new URL('data/world.json',page)));
const record=world.buildings.find(b=>b.id===COWLEY_PLACE_HOUSES_ID);
const group=new THREE.Group(), art=makeArt(group);
drawCowleyPlaceHouses(art,record); art.finish(); group.updateMatrixWorld(true);

const [x,z,,,,,x1,z1]=record.r[0];
const width=Math.hypot(x1-x,z1-z);
const u=new THREE.Vector3((x1-x)/width,0,(z1-z)/width);
const v=new THREE.Vector3(u.z,0,-u.x);
const at=(a,b,h)=>new THREE.Vector3(x,h,z).addScaledVector(u,a).addScaledVector(v,b);
const first=(eye,dir)=>new THREE.Raycaster(eye,dir).intersectObject(group,true)[0];
const street=(a,h)=>first(at(a,-2,h),v);

test('the Cowley Place pair presents recessed sashes over its two panelled doorcases',()=>{
  for (const [a,h] of [[width*.255,4.54],[width*.255,7.28],[width*.744,1.43],[width*.744,4.54],[width*.744,7.28]]) {
    const hit=street(a-.13,h);
    assert.equal(hit?.object.name,'Campus box-glass');
    assert.ok(hit.distance>2.08 && hit.distance<2.12,'sash sits behind the painted reveal');
  }
  for (const a of [.197,.432]) {
    assert.equal(street(width*a+.1,1.17)?.object.name,'Campus box-timber');
    assert.equal(street(width*a+.15,2.55)?.object.name,'Campus box-glass');
  }
});

test('hipped front ranges and stacks break the silhouette above the lower rear range',()=>{
  const down=new THREE.Vector3(0,-1,0);
  const roof=(u,v)=>first(at(u,v,17),down)?.point.y;
  assert.ok(roof(2,3)>9.9 && roof(7,3)>10.1);
  assert.ok(roof(.41,2.69)>11.5 && roof(width*.491+.16,2.46)>11.1);
  assert.ok(roof(4,8)>3.25 && roof(4,8)<3.8);
});
