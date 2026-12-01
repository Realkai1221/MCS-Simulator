import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const imports=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(id,context,next) {
  return next(imports[id]?new URL(imports[id],page).href:id,context);
}});
const THREE=await import('three');
const {Footprints}=await import('../web/src/world-data.js');
const {drawStHildasFrontage}=await import('../web/src/st-hildas-frontage.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page),'utf8'));
const terrain={height:(x,z)=>2+.005*x+.01*z};
const scene=new THREE.Scene();
const result=drawStHildasFrontage(scene,data,terrain);
const blocks=new Footprints(result.obstacles);
scene.updateMatrixWorld(true);

test('both listed boundaries have solid piers, while Cowley Place and the South approach stay walkable',()=>{
  assert.ok(blocks.contains(-6.31,46.05));
  assert.ok(blocks.contains(-11.72,60.6));
  for(const sign of [-1,1]) assert.ok(blocks.contains(-57.4+sign*2.16*.481,159.7+sign*2.16*.877));
  for(const pt of [[3,35.5],[-3.9,50],[-6.8,59],[-8.5,75],[-13,112],[-57.4,159.7],[-60.2,161.3],[-17.5,147]]) {
    assert.equal(blocks.contains(...pt),false,'street or drive '+pt);
    assert.equal(result.rise(...pt),0);
  }
  assert.equal(scene.children.length,3);
  const total=scene.children.reduce((sum,m)=>sum+m.geometry.getAttribute('position').count/3,0);
  assert.ok(total<10500,'static triangle count '+total);
  for(const m of scene.children) assert.ok(m.geometry.getAttribute('position').array.every(Number.isFinite));
});

test('the central stair in the Hall forecourt has four visible treads matching the walking height',()=>{
  const f=(u,v)=>[-22.25+(.992*u-.124*v)/Math.hypot(.992,.124),73.65+(.124*u+.992*v)/Math.hypot(.992,.124)];
  const mesh=scene.getObjectByName('St Hilda’s library wall and Hall forecourt');
  const ray=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0));
  for(const [u,y] of [[3.0,.56],[3.77,.42],[4.57,.28],[5.37,.14],[6.08,0]]) {
    const [x,z]=f(u,.65);
    assert.ok(Math.abs(result.rise(x,z)-y)<.0001);
    ray.ray.origin.set(x,10,z);
    assert.ok(ray.intersectObject(mesh).some(hit=>Math.abs(hit.point.y-(terrain.height(x,z)+y+.039))<.002));
    assert.equal(blocks.contains(x,z),false);
  }
  for(const side of [-1,1]) {
    assert.ok(blocks.contains(...f(4.4,side*5)));
    assert.ok(!blocks.contains(...f(2.4,side*5)));
    assert.ok(result.rise(...f(2.4,side*5))<result.rise(...f(2.4,side*3)));
  }
});

test('a district extract without the college has no boundary obstacles, visible geometry or terrain offsets',()=>{
  const empty=new THREE.Scene();
  const details=drawStHildasFrontage(empty,{buildings:[]},terrain);
  assert.deepEqual(details.obstacles,[]);
  assert.equal(details.rise(-18,74),0);
  assert.equal(empty.children.length,0);
});
