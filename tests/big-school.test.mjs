import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,context,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,context);
}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {drawAssemblyHall}=await import('../web/src/world-buildings.js');
const {drawBigSchoolFestivalBanner}=await import('../web/src/big-school.js');
const {ringOf}=await import('../web/src/geom.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page),'utf8'));
const hall=data.buildings.find(b=>b.id==='w130878465');
const group=new THREE.Group(), art=makeArt(group);
drawAssemblyHall(art,ringOf(hall.r[0])); art.finish();
group.updateMatrixWorld(true);

const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
function roofAt(x,z) {
  ray.set(new THREE.Vector3(x,20,z),down);
  return ray.intersectObjects(group.children)[0]?.point.y;
}

test('Big School reproduces the raised hexagonal lead roof, two transverse ridges and lower aisles',()=>{
  // Independent 2020 last-return LiDAR samples, in metres above the median
  // bare-earth foundation. A 1 m raster smooths the narrow cap and hip crests.
  for(const [x,z,height] of [[26.8,47.6,11.61],[35.4,35.5,9.03],[17.3,59.3,9.15],[18.05,41.95,5.86],[34.65,54.4,5.86]]) {
    assert.ok(Math.abs(roofAt(x,z)-height)<.55,`roof survey checkpoint ${x}, ${z}`);
  }
  const roof=new THREE.Box3().setFromObject(group);
  assert.ok(roof.max.y>11.5 && roof.max.y<12.1);
});

test('the Plain-facing end has high stained glazing, and the 1928 end has six low punched lights',()=>{
  // Cast against each real elevation. Both are approximately perpendicular
  // to the SW–NE ridge axis. The side facing Iffley has a solid brick base.
  const axis=new THREE.Vector3(.6,0,-.8), across=new THREE.Vector3(.8,0,.6);
  function scan(u,y,towards,lo,hi) {
    const direction=axis.clone().multiplyScalar(towards), result=[];
    for(let v=lo;v<=hi;v+=.04) {
      const origin=new THREE.Vector3(25.25,y,47.35).addScaledVector(axis,u).addScaledVector(across,v);
      ray.set(origin,direction);
      const hit=ray.intersectObjects(group.children)[0];
      result.push(!!hit && hit.distance<5 && hit.object.name.includes('glass'));
    }
    return result;
  }
  const stained=scan(21,7.2,-1,-3.7,4.2), solid=scan(21,2.5,-1,-3.7,4.2);
  assert.ok(stained.filter(Boolean).length/stained.length>.6);
  assert.equal(solid.filter(Boolean).length,0);
  const lights=scan(-20,1.40,1,-4.5,4.8);
  const runs=lights.filter((visible,i)=>visible && !lights[i-1]);
  assert.equal(runs.length,6);
});

test('the summer festival cloth faces The Plain and hangs below the clerestory',()=>{
  const scene=new THREE.Scene(), building=new THREE.Group();
  assert.equal(drawBigSchoolFestivalBanner(scene,data,'summer'),null);
  building.name='w130878465 big-school';
  building.position.y=4.8; scene.add(building);
  const controller=drawBigSchoolFestivalBanner(scene,data,'spring');
  const cloth=building.children[0];
  for(const key of ['spring','summer','autumn','winter','summer']) {
    controller.setSeason(key);
    assert.equal(cloth.visible,key==='summer',key);
  }
  scene.updateMatrixWorld(true);
  const towardWall=new THREE.Vector3(-.6,0,.8);
  const streetRay=new THREE.Raycaster(new THREE.Vector3(36.28+12,4.8+4.6,32.97-16),towardWall);
  assert.ok(streetRay.intersectObject(cloth).length,'printed face visible from The Plain');
  streetRay.ray.origin.y=4.8+6.02;
  assert.equal(streetRay.intersectObject(cloth).length,0,'cloth leaves the sill clear');
});
