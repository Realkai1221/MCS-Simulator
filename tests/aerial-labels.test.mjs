import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const imports=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(id,context,next) {
  return next(imports[id] ? new URL(imports[id],page).href : id,context);
}});
const {aerialLabelAnchors}=await import('../web/src/aerial-labels.js');
const {campusDestinations}=await import('../web/src/sports-destinations.js');

test('Junior School has its own wing label above the shared School House outline',()=>{
  const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
  const anchors=aerialLabelAnchors({data,landmarks:campusDestinations(data),heightAt:()=>0});
  const house=anchors.find(a=>a.name==='School House');
  const junior=anchors.find(a=>a.name==='Junior School');
  const feature=data.mapFeatures.find(f=>f.id==='junior-school');
  assert.deepEqual([junior.point.x,junior.point.z],[feature.x,feature.z]);
  assert.ok(Math.hypot(junior.point.x-house.point.x,junior.point.z-house.point.z)>8);
  assert.equal(junior.point.y,house.point.y);
});

test('Christ Church Sports Pavilion has a building label above its mapped roof even without a name tag',()=>{
  const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
  const pavilion=data.buildings.find(b=>b.id==='w130879257');
  delete pavilion.n;
  const heightAt=()=>.7;
  const anchors=aerialLabelAnchors({data,landmarks:data.landmarks,heightAt});
  const matches=anchors.filter(a=>a.name==='Christ Church Sports Pavilion');
  assert.equal(matches.length,1);
  const {point,priority}=matches[0];
  assert.equal(priority,2);
  assert.ok(Math.abs(point.x+50.95)<.1 && Math.abs(point.z-302.2)<.1);
  assert.ok(point.y>heightAt()+pavilion.h && point.y<heightAt()+pavilion.h+3);
});
