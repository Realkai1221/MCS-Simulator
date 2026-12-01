import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(s,c,next){return next(aliases[s]?new URL(aliases[s],page).href:s,c);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const {MCS_SPORTS_HALL_ID,drawMcsSportsHall}=await import('../web/src/mcs-sports-hall.js');
const {MCS_STUDIO_ID,drawMcsStudio,studioGroundPolygons}=await import('../web/src/mcs-studio.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page),'utf8'));
const record=id=>data.buildings.find(b=>b.id===id);
function model(id,draw) {
  const group=new THREE.Group(),art=makeArt(group);
  assert.ok(draw(art,record(id)));art.finish();group.updateMatrixWorld(true);return group;
}
const hall=model(MCS_SPORTS_HALL_ID,drawMcsSportsHall),studio=model(MCS_STUDIO_ID,drawMcsStudio);
const hpt=(u,y,v)=>new THREE.Vector3(-22.9+u*.88450841+v*.46652425,y,216.5-u*.46652425+v*.88450841);
const spt=(u,y,v)=>new THREE.Vector3(.6+u*.47106758-v*.88209713,y,178.7+u*.88209713+v*.47106758);
const down=new THREE.Vector3(0,-1,0),ray=new THREE.Raycaster();
function roof(m,p) {ray.set(p,down);return ray.intersectObject(m)[0]?.point.y;}
test('the main Sports Hall roof follows the curved Oxford LiDAR cross-section and its actual plan',()=>{
  // 2020 SP50nw last returns, rounded median heights above the 59.21 m ODN foundation.
  for(const [v,h] of [[2.9,9.10],[5.5,9.89],[8.75,10.66],[12.65,11.17],[15.25,11.26],
    [18.5,11.10],[21.75,10.68],[25.65,9.73],[27.60,9.02]]) {
    assert.ok(Math.abs(roof(hall,hpt(16.0,20,v))-h)<.17);
  }
  assert.ok(Math.abs(roof(hall,hpt(1.1,20,15))-4.0)<.1);
  assert.ok(roof(hall,hpt(38.05,20,14))>11);
  assert.equal(roof(hall,hpt(38.05,20,6)),undefined);
  assert.ok(hall.children.length<8);
});
test('the distinct Studio cap, six rooflights and lower western return follow the survey and 2014 aerial',()=>{
  assert.equal(data.mapFeatures.find(f=>f.id==='studio').osmIds[0],MCS_STUDIO_ID);
  for(const u of [6,12,20]) {
    assert.ok(Math.abs(roof(studio,spt(u,20,5.45))-11.02)<.19);
    assert.ok(Math.abs(roof(studio,spt(u,20,12.85))-6.78)<.20);
    assert.ok(Math.abs(roof(studio,spt(u,20,15.50))-7.62)<.18);
  }
  const glass=studio.getObjectByName('Campus box-glass');
  for(const u of [3.90,7.38,9.58,13.03,15.24,18.72]) {
    ray.set(spt(u,20,6.52),down);assert.ok(ray.intersectObject(glass)[0]?.point.y>11);
  }
  assert.equal(drawMcsStudio({},record(MCS_SPORTS_HALL_ID)),false);
  assert.equal(drawMcsSportsHall({},record('w256325726')),false);
});
test('Studio arcade piers collide individually and the visible recessed walkway stays open',()=>{
  const footprints=new Footprints(studioGroundPolygons(record(MCS_STUDIO_ID)));
  const inside=(u,v)=>{const p=spt(u,0,v);return footprints.contains(p.x,p.z);};
  for(const u of [2.53,5.95,9.37,12.79,16.21,19.63]) {
    assert.equal(inside(u,.335),true);
    assert.equal(inside(u+.68,.335),false);
  }
  for(let u=3;u<21;u+=.3)assert.equal(inside(u,1.4),false);
  assert.equal(inside(10,3.2),true);
  assert.equal(inside(10,14.4),true);
  assert.deepEqual(studioGroundPolygons(record('w256325726')),[]);
});
