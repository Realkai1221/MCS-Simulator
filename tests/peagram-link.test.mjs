import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(name,ctx,next){return next(imports[name]?new URL(imports[name],page).href:name,ctx);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {pointInRing}=await import('../web/src/geom.js');
const {drawPeagramLink,peagramLinkGroundRing}=await import('../web/src/peagram-link.js');

const ox=-25.3,oz=149.9,len=Math.hypot(18.8,32.6),c=18.8/len,s=32.6/len;
const plan=(u,v)=>[ox+c*u-s*v,oz+s*u+c*v];
const point=(u,y,v)=>{const [x,z]=plan(u,v);return [x,y,z];};
const group=new THREE.Group(), art=makeArt(group);
drawPeagramLink(art,point,-Math.atan2(s,c));art.finish();group.updateMatrixWorld(true);
function first(u,y,v,direction) {
  return new THREE.Raycaster(new THREE.Vector3(...point(u,y,v)),direction).intersectObjects(group.children)[0];
}
const vertical=new THREE.Vector3(0,-1,0), towardsFront=new THREE.Vector3(s,0,-c);

test('the stepped Peagram insert leaves the old roof clear and its ground follows the same footprint',()=>{
  const ring=peagramLinkGroundRing(plan);
  for(const [u,v,inside] of [[36.2,16,false],[40,15,true],[35.7,19.4,true],[42.8,23.7,true],[47,21,false],[40,25.2,false]]) {
    assert.equal(pointInRing(...plan(u,v),ring),inside);
    assert.equal(Boolean(first(u,18,v,vertical)),inside);
  }
  assert.ok(group.children.length<=5,'surface and instancing batches are shared across the facade');
});

test('the southwest front has three upper lights and the rooflight is set back behind the cladding',()=>{
  for(const index of [20,41,61]) {
    const u=35.45+(index+.5)*8.35/72;
    const hit=first(u,8.85,26,towardsFront);
    assert.match(hit.object.name,/glass/);
    const upright=first(u,10.85,26,towardsFront);
    assert.doesNotMatch(upright.object.name,/glass/);
    assert.ok(upright.distance<hit.distance);
  }
  for(const y of [2.0,5.2]) assert.match(first(38.3,y,26,towardsFront).object.name,/glass/);
  const kerb=first(41.81,16,20.10,vertical), roof=first(41.81,16,22.4,vertical);
  assert.match(kerb.object.name,/glass/);
  assert.ok(kerb.point.y-roof.point.y>.44 && kerb.point.y-roof.point.y<.47);
});
