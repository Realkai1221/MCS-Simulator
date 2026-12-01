import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,context,next){
  return next(aliases[specifier]?new URL(aliases[specifier],page).href:specifier,context);
}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {CAPE_ID,drawCapeOfGoodHope}=await import('../web/src/cape-of-good-hope.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page),'utf8')),record=data.buildings.find(b=>b.id===CAPE_ID);
function model(record) {
  const group=new THREE.Group(),art=makeArt(group);
  assert.equal(drawCapeOfGoodHope(art,record),true);art.finish();group.updateMatrixWorld(true);
  return group;
}
const group=model(record),ray=new THREE.Raycaster(),dir=new THREE.Vector3(.66303525,0,.74858818);
function at(u,y,v) {return new THREE.Vector3(63.75+u*dir.x-v*dir.z,y,27.55+u*dir.z+v*dir.x);}
function roof(u,v) {
  ray.set(at(u,25,v),new THREE.Vector3(0,-1,0));
  return ray.intersectObject(group)[0]?.point.y;
}

test('the front ridge, central roof valley and rear cross ridge follow the Oxford surface survey',()=>{
  // EA SP50nw, 2020. Last returns in metres above the median mapped foundation.
  for(const [u,v,h] of [[5,0,10.37],[10.6,0,7.04],[15,0,11.98],[15,-4,11.88],[2,2,8.28]]) {
    assert.ok(Math.abs(roof(u,v)-h)<.78,'roof at '+[u,v]+' returned '+roof(u,v));
  }
  assert.ok(roof(15,0)>roof(10.6,0)+4.2);
  assert.ok(roof(6.35,-1.45)>13);
});
test('the prominent ridge stack is open between its piers and the Plain frontage has leaded glazing',()=>{
  const probe=(u,y,v)=>{ray.set(at(u,y,v),dir);return ray.intersectObject(group)[0];};
  const open=probe(4.2,12.38,-.35),pier=probe(4.2,12.38,-1.15);
  assert.ok(!open || open.distance>3.6);assert.ok(pier.distance>1.3 && pier.distance<2.6);
  const glass=group.children.filter(o=>o.name.includes('glass'));
  ray.set(at(-4,2.52,-.30),dir);assert.ok(ray.intersectObjects(glass)[0].distance<4.2);
  assert.ok(group.children.length<=10);
});
test('rotated and reversed OSM rings produce the same corner footprint and ridge',()=>{
  const f=record.r[0],pts=Array.from({length:f.length/2},(_,i)=>f.slice(2*i,2*i+2)).reverse();
  pts.push(pts.shift());
  const previous=new THREE.Box3().setFromObject(group);
  const alternate=new THREE.Box3().setFromObject(model({...record,r:[pts.flat()]}));
  assert.ok(previous.min.distanceTo(alternate.min)<.0001);assert.ok(previous.max.distanceTo(alternate.max)<.0001);
  assert.equal(drawCapeOfGoodHope({}, {id:'elsewhere'}),false);
});
