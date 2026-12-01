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
const {decodeTerrain}=await import('../web/src/terrain.js');
const {drawCowleyCottages,drawCowleyCottageFrontage,COWLEY_COTTAGES_ID}=await import('../web/src/cowley-cottages.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),info=JSON.parse(read('oxford-terrain.json')),buffer=read(info.file);
const terrain=decodeTerrain(info,buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));
const record=data.buildings.find(b=>b.id===COWLEY_COTTAGES_ID);
function model(r) {
  const group=new THREE.Group(),art=makeArt(group);
  assert.equal(drawCowleyCottages(art,r),true);art.finish();group.updateMatrixWorld(true);return group;
}
const sample=(u,y,v)=>new THREE.Vector3(165.3+u*.99471442-v*.10268020,y,70.3+u*.10268020+v*.99471442);
const ray=new THREE.Raycaster();
test('one mapped row carries the lower west wing and two raised, glazed stone-cottage dormers',()=>{
  const group=model(record),glass=group.children.filter(o=>o.name.includes('glass'));
  const roof=(u,v)=>{ray.set(sample(u,15,v),new THREE.Vector3(0,-1,0));return ray.intersectObject(group)[0].point.y;};
  assert.ok(roof(2,-2.46)>7 && roof(2,-2.46)<7.5);
  assert.ok(roof(10,-2.46)>8.7 && roof(10,-2.46)<9.1);
  for(const u of [6.14,15.27])assert.ok(roof(u,-2.46)>10);
  const inward=new THREE.Vector3(.10268020,0,-.99471442);
  for(const u of [7.30,14.13]) {
    assert.ok(roof(u,0)>7.4);
    for(const y of [1.19,3.72,6.25]) {
      ray.set(sample(u,y,2),inward);
      assert.ok(ray.intersectObjects(glass)[0].distance<2);
    }
  }
  const [ring]=record.r,pts=Array.from({length:ring.length/2},(_,i)=>ring.slice(i*2,i*2+2)).reverse();
  const one=new THREE.Box3().setFromObject(group),two=new THREE.Box3().setFromObject(model({...record,r:[pts.flat()]}));
  assert.ok(one.min.distanceTo(two.min)<.0001 && one.max.distanceTo(two.max)<.0001);
  assert.equal(drawCowleyCottages({},{}),false);
});
test('the two low wall stretches leave a garden opening and the full mapped public sidewalk clear',()=>{
  const group=new THREE.Group(),{obstacles}=drawCowleyCottageFrontage(group,data,terrain);
  const walls=new Footprints(obstacles),sidewalk=data.roads.find(r=>r.id==='w1317622807');
  assert.equal(obstacles.length,2);
  for(const [ring] of obstacles) {
    const x=ring.reduce((s,p)=>s+p[0],0)/4,z=ring.reduce((s,p)=>s+p[1],0)/4;
    assert.ok(walls.contains(x,z));
    ray.set(new THREE.Vector3(x,terrain.height(x,z)+2,z),new THREE.Vector3(0,-1,0));
    group.updateMatrixWorld(true);
    const hits=ray.intersectObject(group).map(h=>h.point.y-terrain.height(x,z));
    assert.ok(hits.some(y=>Math.abs(y-.33)<.09));
  }
  assert.ok(!walls.contains(174.9,74.83));
  const [x0,z0,x1,z1]=sidewalk.p,dx=x1-x0,dz=z1-z0,length=Math.hypot(dx,dz);
  for(let s=0;s<=length;s+=.15)for(const side of [-sidewalk.w/2,0,sidewalk.w/2]) {
    assert.equal(walls.contains(x0+(s*dx-side*dz)/length,z0+(s*dz+side*dx)/length),false);
  }
  assert.ok(group.children[0].children.length<=6);
  assert.deepEqual(drawCowleyCottageFrontage(group,{buildings:[]},terrain).obstacles,[]);
});
