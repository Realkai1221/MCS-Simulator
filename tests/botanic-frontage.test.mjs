import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(name,ctx,next) {
  return next(imports[name] ? new URL(imports[name],page).href : name,ctx);
}});
const THREE=await import('three');
const {BOTANIC_GATEWAY_ID,drawBotanicFrontage}=await import('../web/src/botanic-frontage.js');
const {Footprints,getCrossings,bridgePoint,crossingHeight}=await import('../web/src/world-data.js');
const {decodeTerrain,flatTerrain,foundation}=await import('../web/src/terrain.js');
const {ringOf}=await import('../web/src/geom.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const terrain=decodeTerrain(JSON.parse(readFileSync(new URL('data/oxford-terrain.json',page))),
  new Uint8Array(readFileSync(new URL('data/oxford-terrain.i16',page))).buffer);
const scene=new THREE.Group(), {obstacles,heightAt}=drawBotanicFrontage(scene,data,terrain);
scene.updateMatrixWorld(true);
const footprints=new Footprints(obstacles);
const path=id=>ringOf(data.roads.find(r=>r.id===id).p);

function blocked(x,z,r=.32) {
  return [[0,0],[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dz])=>footprints.contains(x+dx,z+dz));
}
function clearWalk(points) {
  for(let j=1;j<points.length;j++) {
    const [a,b]=points.slice(j-1,j+1), count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])*10);
    for(let i=0;i<=count;i++) {
      const x=a[0]+(b[0]-a[0])*i/count, z=a[1]+(b[1]-a[1])*i/count;
      assert.ok(!blocked(x,z),`Blocked game path at ${x}, ${z}`);
    }
  }
}
const top=[-158.6,-175.8], length=Math.hypot(2.3,4.2), ux=-2.3/length, uz=4.2/length;
const stairPoint=(s,side)=>[top[0]+s*ux+side*uz, top[1]+s*uz-side*ux];
function rayHeight(x,z) {
  const ray=new THREE.Raycaster(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
  return ray.intersectObjects(scene.children,true)[0]?.point.y;
}

test('the High Street pavement and both garden paths remain continuously walkable',()=>{
  clearWalk(path('w983375994'));
  clearWalk(path('w1211636333'));
  clearWalk(path('w1301572396')); // Rose Garden
  clearWalk(path('w992042275')); // public route through the side postern
  clearWalk(path('w27895997')); // Rose Lane to the forecourt
  for(const side of [-.9,.9]) {
    clearWalk([[-157.5,-177.7],stairPoint(0,side),stairPoint(length,side),[-165.4,-162.6]]);
  }
});

test('ironwork, masonry and the centre handrail have corresponding ground footprints',()=>{
  assert.equal(BOTANIC_GATEWAY_ID,'w112185735');
  for(const p of [[-192.1,-208.42],[-150.0,-165.34],stairPoint(length/2,0)]) {
    assert.ok(blocked(...p),`Missing barrier at ${p}`);
    assert.ok(rayHeight(...p)>terrain.height(...p)+.52,`Missing raised geometry at ${p}`);
  }
  for(const p of [[-172.6,-155.4],[-166.5,-152.4],[-168.68,-156.66]]) assert.ok(blocked(...p));
  // The low ornamental leaves close the north mouth. Their open volume
  // behind the leaves preserves the view along the seventeenth-century axis.
  assert.ok(!blocked(-170.3,-153.9));
});

test('the screen meets Magdalen Bridge at the outer parapet above the low bank',()=>{
  const bridge=getCrossings(data,terrain).find(b=>b.id==='w1154991954');
  for(const u of [-bridge.length/2,bridge.length/2]) {
    for(const v of [-bridge.width/2+.07,bridge.width/2-.07]) {
      const p=bridgePoint(bridge,u,v);
      if(Math.hypot(p[0]+117.46,p[1]+135.04)>.1) continue;
      const y=rayHeight(...p), deck=crossingHeight(bridge,u,v,terrain);
      assert.ok(Math.abs(y-deck-1.68)<.07);
      assert.ok(blocked(...p));
      assert.ok(deck-terrain.height(...p)>2);
      return;
    }
  }
  assert.fail('Missing garden-side terminal pier');
});

test('six descending treads use the same top elevations for the mesh and movement',()=>{
  for(const side of [-1.2,1.2]) {
    const heights=[];
    for(let i=0;i<6;i++) {
      const [x,z]=stairPoint((i+.45)*length/6,side), y=heightAt(x,z);
      assert.ok(Math.abs(rayHeight(x,z)-y)<.001);
      if(i) assert.ok(heights.at(-1)-y>.08 && heights.at(-1)-y<.18);
      heights.push(y);
    }
    assert.ok(heights[0]-heights.at(-1)>.53);
  }
  for(const s of [-.87,length+.6]) for(const w of [-1.25,1.25]) {
    const p=stairPoint(s,w);
    assert.ok(Math.abs(rayHeight(...p)-heightAt(...p))<.001);
  }
  assert.equal(heightAt(...stairPoint(-1.5,0)),undefined);
  assert.equal(heightAt(...stairPoint(length+1,0)),undefined);
  assert.equal(heightAt(...stairPoint(1,2.5)),undefined);
});

test('the batched gateway reaches the surveyed ridge and remains available with flat fallback terrain',()=>{
  const box=new THREE.Box3().setFromObject(scene);
  const record=data.buildings.find(b=>b.id===BOTANIC_GATEWAY_ID);
  const h=box.max.y-foundation(terrain,ringOf(record.r[0]));
  assert.ok(h>8.6 && h<9.5);
  const flatScene=new THREE.Group();
  const flat=drawBotanicFrontage(flatScene,data,flatTerrain);
  assert.deepEqual(flat.obstacles,obstacles);
  assert.ok(Number.isFinite(flat.heightAt(...stairPoint(2,.8))));
  const group=scene.children[0];
  const triangles=group.children.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1),0);
  assert.ok(group.children.length<=12,`${group.children.length} draws`);
  assert.ok(triangles<40000,`${triangles} triangles`);
});

test('a world extract without the landmark adds no geometry, movement overrides or barriers',()=>{
  const other=new THREE.Group(), district={...data,buildings:data.buildings.filter(b=>b.id!==BOTANIC_GATEWAY_ID)};
  const result=drawBotanicFrontage(other,district,flatTerrain);
  assert.equal(other.children.length,0);
  assert.equal(result.heightAt(...top),undefined);
  assert.deepEqual(result.obstacles,[]);
});
