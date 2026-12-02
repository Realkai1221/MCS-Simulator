import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(name,ctx,next){return next(imports[name]?new URL(imports[name],page).href:name,ctx);}});
const THREE=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {ringOf,pointInRing}=await import('../web/src/geom.js');
const {foundation,decodeTerrain}=await import('../web/src/terrain.js');
const {QUINN_ID,drawQuincentenary}=await import('../web/src/quincentenary.js');
const world=JSON.parse(readFileSync(new URL('data/world.json',page)));
const info=JSON.parse(readFileSync(new URL('data/oxford-terrain.json',page)));
const bytes=readFileSync(new URL('data/'+info.file,page));
const dtm=decodeTerrain(info,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const record=world.buildings.find(b=>b.id===QUINN_ID),ring=ringOf(record.r[0]);
const base=foundation(dtm,ring)+info.datumODN;
function model(r) {
  const g=new THREE.Group(),art=makeArt(g); assert.ok(drawQuincentenary(art,r));art.finish();g.updateMatrixWorld(true);return g;
}
const m=model(record);
const len=Math.hypot(12.7,22.5),dx=12.7/len,dz=22.5/len;
const pt=(u,v)=>[92.2+u*dx-v*dz,121.8+u*dz+v*dx];
const down=new THREE.Vector3(0,-1,0);
function roof(u,v) {
  const [x,z]=pt(u,v);
  return new THREE.Raycaster(new THREE.Vector3(x,20,z),down)
    .intersectObject(m.getObjectByName('Campus slate surfaces'))[0]?.point.y;
}
test('the Quinn roof follows both published ridges and retains its mapped indentations',()=>{
  for(const u of [8,15,21]) {
    assert.ok(Math.abs(roof(u,6.92)+base-68.260)<.015);
    assert.ok(Math.abs(roof(u,13.0)+base-68.565)<.015);
    assert.ok(roof(u,9.85)>5.9 && roof(u,9.85)<6.3);
  }
  for(let u=.4;u<25.4;u+=.8) for(let v=.4;v<16.8;v+=.8) {
    assert.equal(Number.isFinite(roof(u,v)),pointInRing(...pt(u,v),ring));
  }
  const g=m.getObjectByName('Campus glass surfaces').geometry;
  assert.ok(g.attributes.position.count>6*11,'rooflights and façade glazing share one glass draw');
});

test('the inset casements and brick reveals follow the northwest gable after an OSM ring reorder',()=>{
  const [x,z]=pt(-2,6.35), dir=new THREE.Vector3(dx,0,dz);
  const within=new THREE.Raycaster(new THREE.Vector3(x,4.8,z),dir);
  const hits=within.intersectObjects(m.children,true);
  assert.ok(hits[0].object.name.includes('glass'));
  const [wx,wz]=pt(-2,4.72);
  const wall=new THREE.Raycaster(new THREE.Vector3(wx,4.8,wz),dir).intersectObjects(m.children,true)[0];
  assert.ok(wall.object.name.includes('brick'));
  assert.ok(hits[0].distance-wall.distance>.085 && hits[0].distance-wall.distance<.13);
  const back=[...ring].reverse(), reordered=model({...record,r:[[...back.slice(2),...back.slice(0,2)].flat()]});
  for(const mesh of m.children) {
    const second=reordered.getObjectByName(mesh.name);
    assert.deepEqual(mesh.isInstancedMesh?mesh.instanceMatrix.array:mesh.geometry.attributes.position.array,
      second.isInstancedMesh?second.instanceMatrix.array:second.geometry.attributes.position.array);
  }
});

test('the forecourt sash has two recessed lights and a projecting brick sill, and the court eave shelters the wall',()=>{
  const glass=m.getObjectByName('Campus glass surfaces');
  function north(v,y) {
    const [x,z]=pt(-2,v);
    return new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(dx,0,dz))
      .intersectObjects(m.children,true)[0];
  }
  for(const v of [6.20,7.60])assert.equal(north(v,5.22).object,glass,'clear upper pane');
  assert.equal(north(6.92,5.22).object.name,'Campus plain surfaces','painted meeting stile');
  const jamb=north(4.75,4.045),sill=north(6.20,4.045);
  assert.equal(jamb.object.name,'Campus brick surfaces');
  assert.ok(jamb.distance-sill.distance>.06 && jamb.distance-sill.distance<.09,'sill stands forward of brick');
  function edge(v) {
    const [x,z]=pt(14,v);
    return new THREE.Raycaster(new THREE.Vector3(x,20,z),down).intersectObjects(m.children,true)[0];
  }
  assert.ok(edge(17.025).point.y>5.30 && edge(17.025).point.y<5.55,'court eave projects beyond footprint');
  assert.equal(edge(17.36),undefined,'court-side clearance beyond gutter');
});

test('the Iffley Road elevation has paired rooflights, a recessed upper casement and a single broad lower sash',()=>{
  const glass=m.getObjectByName('Campus glass surfaces');
  function roofGlass(u,v) {
    const [x,z]=pt(u,v);
    return new THREE.Raycaster(new THREE.Vector3(x,20,z),down).intersectObject(glass)[0]?.point.y;
  }
  for(const u of [1.36,2.50,4.81,5.95,9.48,15.61,18.64,19.83,22.52,23.75]) {
    const lift=roofGlass(u,3.34)-roof(u,3.34);
    assert.ok(lift>.10 && lift<.14,'glazing raised above the slate at '+u);
  }
  for(const u of [1.93,3.7,5.38,8,12.5,19.23,23.15]) assert.equal(roofGlass(u,3.34),undefined);
  function front(u,y) {
    const [x,z]=pt(u,-3),direction=new THREE.Vector3(-dz,0,dx);
    return new THREE.Raycaster(new THREE.Vector3(x,y,z),direction).intersectObjects(m.children,true)[0];
  }
  assert.equal(front(4.27,1.85).object,glass);
  assert.equal(front(8.52,1.85).object.name,'Campus brick surfaces');
  assert.equal(front(11.73,5.12).object,glass);
  assert.ok(front(11.73,5.12).distance>6.7,'upper window at the back of the 3.7 m notch');
});
