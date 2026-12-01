import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(s,c,next){return next(aliases[s]?new URL(aliases[s],page).href:s,c);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {SCHOOL_HOUSE_ID,drawSchoolHouse}=await import('../web/src/world-buildings.js');
const record=JSON.parse(readFileSync(new URL('data/world.json',page),'utf8')).buildings.find(b=>b.id===SCHOOL_HOUSE_ID);
function model(r) {
  const group=new THREE.Group(),art=makeArt(group);
  assert.equal(drawSchoolHouse(art,r),true);art.finish();group.updateMatrixWorld(true);return group;
}
const pos=(u,y,v)=>new THREE.Vector3(-24.6+u*.72083289+v*.69310890,y,1.7+u*.69310890-v*.72083289);
const group=model(record),ray=new THREE.Raycaster();
function roof(u,v,g=group) {
  ray.set(pos(u,30,v),new THREE.Vector3(0,-1,0));return ray.intersectObject(g)[0]?.point.y??0;
}

test('the ridge crossings, clock and low sheltered roofs reflect the 2020 Oxford surface survey',()=>{
  // EA 1 m last returns, heights from median DTM foundation, not ODN.
  for(const [u,v,surveyed] of [[7,4,12.47],[16,14,13.32],[26,6,12.78],[34,13,11.93],[10,29.5,12.83],[21,14,4.04]]) {
    assert.ok(Math.abs(roof(u,v)-surveyed)<.85,'roof at '+[u,v]+' reports '+roof(u,v));
  }
  assert.equal(roof(26.5,14),0);
  assert.ok(roof(16.07,6.19)>17.35 && roof(16.07,6.19)<18);
  for(const [u,v] of [[29.17,6.21],[13.67,29.45],[20.63,19.98]])assert.ok(roof(u,v)>15.2 && roof(u,v)<15.65);
  assert.ok(new THREE.Box3().setFromObject(group).max.y<18);
});

test('the White Bridges elevation has five glazed dormers, a three-storey gable and a faceted stair turret',()=>{
  const glass=group.children.filter(o=>o.name.includes('glass'));
  const toward=new THREE.Vector3(.72083289,0,.69310890);
  for(const v of [8.83,12.66,16.49,20.32,24.15]) {
    ray.set(pos(8.96,10.10,v),toward);
    assert.ok(ray.intersectObjects(glass)[0]?.distance<1.65);
  }
  for(const y of [2.25,6,9.58]) {
    ray.set(pos(-2.5,y,3.31),toward);
    assert.ok(ray.intersectObjects(glass)[0]?.distance<2.8);
  }
  assert.ok(roof(6.25,8.9)>10 && roof(6.25,8.9)<10.65);
  assert.equal(drawSchoolHouse({},{}),false);
});

test('rotated and reversed OSM ring order preserves the measured roof sections',()=>{
  const flat=record.r[0],points=Array.from({length:flat.length/2},(_,i)=>flat.slice(2*i,2*i+2)).reverse();
  points.push(points.shift());
  const other=model({...record,r:[points.flat()]});
  for(const [u,v] of [[7.3,4.21],[11.3,16],[16,14],[4,27.5],[26.5,14],[33.4,15]]) {
    assert.ok(Math.abs(roof(u,v)-roof(u,v,other))<.006);
  }
  assert.ok(group.children.length<=12);
});
