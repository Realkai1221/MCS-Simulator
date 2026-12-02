import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const imports=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(source,context,next) {
  return next(imports[source]?new URL(imports[source],page).href:source,context);
}});
const THREE=await import('three');
const {drawQuadCycleShelter}=await import('../web/src/quad-cycle-shelter.js');
const {Footprints}=await import('../web/src/world-data.js');
const {pointInRing,ringOf}=await import('../web/src/geom.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));

test('Science cycle stands sit on the quad with room between them and clear Kingball courts',()=>{
  const terrain={height:(x,z)=>x*.025-z*.015};
  const scene=new THREE.Scene(), members=[];
  const obstacles=drawQuadCycleShelter(scene,{beam(a,b){members.push([a,b]);}},data,terrain);
  const rack=new Footprints(obstacles);
  const roof=scene.getObjectByName('Science quad translucent cycle canopy');
  const positions=roof.geometry.getAttribute('position');
  const footprint=ringOf(data.buildings.find(b=>b.id==='w130878463').r[0]);
  for(let i=0;i<positions.count;i++) {
    assert.equal(pointInRing(positions.getX(i),positions.getZ(i),footprint),false,'canopy outside Science');
  }
  const feet=members.flat().filter(([x,y,z])=>Math.abs(y-terrain.height(x,z)-.045)<.001);
  assert.equal(feet.length,21,'five canopy posts and sixteen stand feet');
  for(const [x,,z] of feet) assert.ok(rack.contains(x,z),'the visible metal footing has collision');
  const bikes=scene.getObjectByName('Parked cycles beside Science'), matrix=new THREE.Matrix4();
  for(let i=0;i<bikes.count;i++){
    bikes.getMatrixAt(i,matrix);
    for(const axle of [-.52,.52]){
      const wheel=new THREE.Vector3(0,.36,axle).applyMatrix4(matrix);
      assert.ok(Math.abs(wheel.y-.375-terrain.height(wheel.x,wheel.z)-.045)<.012,'tyre at tarmac height');
    }
  }
  for(const [x,z] of [[40,99],[31.4,74.7],[40.5,94],[54.1,110.1],[34,120.4],[74,112]]) {
    assert.equal(rack.contains(x,z),false,'spawn, courts and centre of forecourt clear');
  }
});
