import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {FlatBuilder,rgb,ringOf}=await import('../web/src/geom.js');
const {groundMaterial}=await import('../web/src/ground-material.js');
const {addInnerSchoolyard}=await import('../web/src/inner-schoolyard.js');
const {parkingApron,parkingLayout,schoolParkingId}=await import('../web/src/parking-layout.js');
const {addSchoolCarParkFinishes}=await import('../web/src/school-car-park-finishes.js');
const {drawSchoolCarPark}=await import('../web/src/school-car-park.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json')),bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const area=data.areas.find(a=>a.id===schoolParkingId),down=new THREE.Vector3(0,-1,0);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

// The normal entry point shares these two batches with the older Kingball quad.
function build(ground) {
  const builder=()=>new FlatBuilder(ground.bounds?ground:null,1.5);
  const surface=builder(),details=builder();
  addInnerSchoolyard(surface,details,builder());
  const oldSurface=surface.p.length/3,oldDetails=details.p.length/3;
  const finishes=addSchoolCarParkFinishes(surface,details);
  surface.poly(area.r.map(ringOf),.045,rgb('#787673'));
  surface.poly([parkingApron],.045,rgb('#787673'));
  const endOfMarkings=details.p.length/3;
  details.poly([[[30.85,147.12],[-.72,164.52],[-1.59,162.98],[29.95,145.54]]],.057,rgb('#b6afa1'));
  const asphalt=surface.mesh(groundMaterial('parking'),-80);
  const paint=details.mesh(groundMaterial('path'),-78);
  finishes.applyTo(asphalt,surface);
  finishes.applyTo(paint,details);
  return {asphalt,paint,oldSurface,oldDetails,endOfMarkings};
}
function hits(mesh,ground,[x,z]) {
  const y=ground.height(x,z);
  return new THREE.Raycaster(new THREE.Vector3(x,y+1,z),down,0,2).intersectObject(mesh);
}

test('the playable car park, paving batch and Kingball paint share one aggregate texture',()=>{
  const scene=new THREE.Scene();
  drawSchoolCarPark(scene,data,terrain);
  const shaders=['School car park asphalt','Entrance quad paving and bay markings','Main quad Kingball paint']
    .map(name=>{
      const mesh=scene.getObjectByName(name);
      const shader={...THREE.ShaderLib.lambert,uniforms:{}};
      mesh.material.onBeforeCompile(shader);
      assert.ok(shader.uniforms.carParkGrain?.value?.isDataTexture,name);
      return shader;
    });
  assert.equal(new Set(shaders.map(s=>s.uniforms.carParkGrain.value)).size,1);
  assert.match(shaders[1].vertexShader,/attribute float quadFinish/);
  assert.match(shaders[1].vertexShader,/attribute vec2 carParkFinish/);
});

for(const [label,ground] of [['measured terrain',terrain],['flat fallback',flatTerrain]]) {
  test('all existing bay dividers, the accessible hatch and aisle arrows remain on '+label,()=>{
    const {asphalt,paint}=build(ground);
    function hasPaint(point) {
      const h=ground.height(...point);
      const role=paint.geometry.getAttribute('carParkFinish');
      return hits(paint,ground,point).some(hit=>role.getX(hit.face.a)===1 && Math.abs(hit.point.y-h-.063)<.025);
    }
    for(const [a,b] of parkingLayout.lines) {
      assert.ok(hasPaint(mix(a,b,.17)) && hasPaint(mix(a,b,.78)),'divider from '+a+' to '+b);
    }
    const [a,b,c,d]=parkingLayout.accessibleAisle;
    for(let stripe=0;stripe<8;stripe++) {
      const low=stripe/8,high=(stripe+1)/8;
      assert.ok(hasPaint(mix(mix(a,d,low),mix(b,c,high),.25)));
      assert.ok(hasPaint(mix(mix(b,c,low),mix(a,d,high),.25)));
    }
    for(const point of [[10.6,127.4],[11.2,146]]) assert.ok(hasPaint(point),'original aisle arrow');
    for(const {x,z} of parkingLayout.spaces.flat()) {
      assert.ok(hits(asphalt,ground,[x,z]).some(h=>Math.abs(h.point.y-ground.height(x,z)-.045)<.02));
    }
  });
}

test('finish attributes isolate the car park within the shared quad batches',()=>{
  const {asphalt,paint,oldSurface,oldDetails,endOfMarkings}=build(terrain);
  const finishes=mesh=>mesh.geometry.getAttribute('carParkFinish');
  const textures=[];
  for(const [mesh,prefixCount,surface] of [[asphalt,oldSurface,'parking'],[paint,oldDetails,'path']]) {
    const role=finishes(mesh);
    assert.equal(role.count,mesh.geometry.getAttribute('position').count);
    assert.equal(role.itemSize,2);
    assert.equal(role.normalized,true);
    assert.ok(role.array instanceof Int8Array);
    assert.ok(role.array.subarray(0,2*prefixCount).every(v=>v===0),'Adjacent quad retains its own shading');
    assert.equal(mesh.geometry.groups.length,0,'Shared batch draws once');
    assert.notEqual(mesh.material.customProgramCacheKey(),groundMaterial(surface).customProgramCacheKey());
    const {vertexShader,fragmentShader}=THREE.ShaderLib.lambert;
    const shader={vertexShader,fragmentShader,uniforms:{}};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/attribute\s+vec2\s+carParkFinish\b/);
    assert.match(shader.fragmentShader,/float\s+patchNoise\(/,'Retains original world-space ground shader');
    textures.push(shader.uniforms.carParkGrain.value);
  }
  const [aggregate,paintGrain]=textures;
  assert.equal(aggregate,paintGrain,'Both finishes reuse the same grain texture');
  assert.ok(aggregate.image.data.byteLength<=256*256 && aggregate.generateMipmaps);
  assert.equal(aggregate.wrapS,THREE.RepeatWrapping);
  assert.equal(aggregate.wrapT,THREE.RepeatWrapping);
  assert.ok(finishes(paint).array.subarray(2*endOfMarkings).every(v=>v===0),'Footway after the bay paint remains neutral');
  assert.ok(hits(asphalt,terrain,[10,130]).some(h=>finishes(asphalt).getX(h.face.a)===1),'Parking aisle gets asphalt finish');
  const court=hits(asphalt,terrain,[40.5,94]);
  assert.ok(court.length && court.every(h=>finishes(asphalt).getX(h.face.a)===0),'Open court has no parking finish');
  const strip=finishes(paint),sides=new Set();
  for(let i=oldDetails;i<endOfMarkings;i++) sides.add(strip.getY(i));
  assert.ok(sides.has(-1) && sides.has(1),'Paint wear reaches both edges of the strips');
});

test('small numbered stencils sit at surveyed bay mouths and the accessible bay includes a wheelchair',()=>{
  const {paint,oldDetails,endOfMarkings}=build(terrain);
  const position=paint.geometry.getAttribute('position'),role=paint.geometry.getAttribute('carParkFinish');
  function bayPoint(row,slot,mouth,side=0) {
    const {x,z,yaw}=parkingLayout.spaces[row][slot],dx=Math.sin(yaw),dz=Math.cos(yaw);
    return [x-dx*mouth-dz*side,z-dz*mouth+dx*side];
  }
  function stencilVerticesNear([x,z]) {
    let count=0;
    for(let i=oldDetails;i<endOfMarkings;i++) {
      if(role.getX(i)===1 && Math.hypot(position.getX(i)-x,position.getZ(i)-z)<.3) count++;
    }
    return count;
  }
  for(const [row,slot,offset] of [[0,3,2.1],[1,0,2.7],[2,1,1.86],[3,1,1.54]]) {
    assert.ok(stencilVerticesNear(bayPoint(row,slot,offset))>12,'Painted number in row '+row);
  }
  assert.equal(stencilVerticesNear(bayPoint(4,2,1.6)),0,'Unlabelled return stays clear');
  function painted(point) { return hits(paint,terrain,point).some(h=>role.getX(h.face.a)===1); }
  assert.ok(painted(bayPoint(0,9,1.70-.435,-.14)),'Wheelchair head');
  assert.ok(painted(bayPoint(0,9,1.70+.45,-.105)),'Wheel rim');
  assert.equal(painted(bayPoint(0,9,1.70+.19,-.105)),false,'Wheel remains open');
});

test('diagonal hatching in bays 23 and 24 stops before the numbered mouths',()=>{
  const {paint}=build(flatTerrain),role=paint.geometry.getAttribute('carParkFinish');
  const left=parkingLayout.lines[6],right=parkingLayout.lines[8];
  function hasHatch(u,v) {
    const point=mix(mix(left[0],right[0],u),mix(left[1],right[1],u),v);
    return hits(paint,flatTerrain,point).some(h=>role.getX(h.face.a)===1);
  }
  for(const u of [.245,.465,.685,.905]) {
    assert.ok(hasHatch(u,.43),'Diagonal crosses the centre of the pair');
    assert.equal(hasHatch(u-.09,.43),false,'Space between stripes stays clear');
  }
  assert.equal(hasHatch(.32,.92),false,'Paint ends inside the bays');
});

test('both north row caps carry open diamonds beyond their end dividers',()=>{
  const {paint}=build(terrain),role=paint.geometry.getAttribute('carParkFinish');
  const marked=point=>hits(paint,terrain,point).some(h=>role.getX(h.face.a)===1);
  for(const [rising,falling,cell,outside] of [
    [[18.70,116.41],[18.99,117.53],[18.26,116.36],[17.72,115.29]], // Bay 30
    [[3.17,115.50],[3.05,116.99],[3.68,115.54],[5.03,114.34]],    // Bay 7
  ]) {
    assert.ok(marked(rising) && marked(falling),'Paint on both diagonals');
    assert.equal(marked(cell),false,'Open diamond centre');
    assert.equal(marked(outside),false,'Hatching stops at the far edge');
  }
});

test('the three minibus legend words have distinct letter strokes and spaces',()=>{
  const {paint}=build(terrain),role=paint.geometry.getAttribute('carParkFinish');
  const {x,z,yaw}=parkingLayout.spaces[1][3],dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  function letterAt(along) {
    const point=[x+3.53*dx-along*dz,z+3.53*dz+along*dx];
    return hits(paint,terrain,point).some(h=>role.getX(h.face.a)===1);
  }
  // At mid-height, read along the aisle from ONLY through MINIBUSES to MCS.
  assert.deepEqual([-4.38,-4.19,-4].map(letterAt),[true,false,true],'Open O in ONLY');
  assert.deepEqual([-.767,-.68,-.0935].map(letterAt),[true,false,true],'Two separate I strokes in MINIBUSES');
  assert.deepEqual([3.735,4.06].map(letterAt),[true,false],'C in MCS opens to the right');
  assert.deepEqual([-2,2.65].map(letterAt),[false,false],'Gaps between the words');
});
