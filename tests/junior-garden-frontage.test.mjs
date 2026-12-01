import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(s,ctx,next) {
  return next(aliases[s]?new URL(aliases[s],page).href:s,ctx);
}});
const {Scene,Vector3,Raycaster}=await import('three');
const {drawJuniorGardenFrontage}=await import('../web/src/junior-garden-frontage.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const {ringOf,pointInRing}=await import('../web/src/geom.js');
const read=file=>readFileSync(new URL('data/'+file,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json'));
const bytes=read(meta.file),terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

test('the garden board faces the pavement and the ornamental edging stays behind its walking surface',()=>{
  const scene=new Scene();
  assert.equal(drawJuniorGardenFrontage(scene,{},terrain),null);
  const {group,setSeason}=drawJuniorGardenFrontage(scene,data,terrain,{quality:'low',season:'spring'});
  assert.equal(group.name,'Junior School garden frontage');
  const sign=group.getObjectByName('Magdalen College School / Junior School');
  const hardware=group.getObjectByName('Junior School nameboard frame and garden edging');
  const wood=group.getObjectByName('Junior School garden trunks and boughs');
  assert.equal(group.children.length,4);
  scene.updateMatrixWorld(true);
  sign.geometry.computeBoundingBox();
  const centre=sign.localToWorld(sign.geometry.boundingBox.getCenter(new Vector3()));
  const eye=new Vector3(10.4,terrain.height(10.4,-36.2)+2,-36.2);
  const ray=new Raycaster(eye,centre.clone().sub(eye).normalize());
  assert.equal(ray.intersectObjects([sign,hardware,wood])[0].object,sign,'the painted face is visible across the pavement');

  const walk=data.roads.find(r=>r.id==='w362658699'), line=ringOf(walk.p);
  const gardens=data.areas.filter(r=>['w904311977','w904311964'].includes(r.id));
  function clearance(x,z) {
    return Math.min(...line.slice(1).map(([bx,bz],i)=>{
      const [ax,az]=line[i], dx=bx-ax, dz=bz-az;
      const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(x-ax-u*dx,z-az-u*dz);
    }));
  }
  let onLawn=false;
  for(const mesh of [hardware,wood]) {
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i);
      if(p.getY(i)>terrain.height(x,z)+2.1) continue;
      assert.ok(clearance(x,z)>walk.w/2,'low visual geometry clears the mapped public pavement');
      if(mesh===wood && gardens.some(a=>pointInRing(x,z,ringOf(a.r[0])))) onLawn=true;
    }
  }
  assert.ok(onLawn,'a spreading trunk rises inside the mapped garden');
  const canopy=group.getObjectByName('Junior School garden leaf clusters');
  setSeason('winter');
  assert.ok(!canopy.visible && sign.visible && hardware.visible && wood.visible);
  setSeason('summer'); assert.ok(canopy.visible);
});
