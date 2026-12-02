import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain, flatTerrain, foundation} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const files=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,context,next) {
  return next(files[specifier] ? new URL(files[specifier],page).href : specifier, context);
}});
const THREE=await import('three');
const {createWorld}=await import('../web/src/world.js');
const {bridgePoint,crossingHeight}=await import('../web/src/world-data.js');
const {IFFLEY_MODELS}=await import('../web/src/iffley-buildings.js');
const {drawBigSchoolForecourt}=await import('../web/src/big-school-forecourt.js');
const {ringOf}=await import('../web/src/geom.js');
const {christChurchPitches}=await import('../web/src/football-pitches.js');
const {parkingLayout,parkedVehicles}=await import('../web/src/parking-layout.js');
const {frameOf}=await import('../web/src/world-data.js');
const metadata=JSON.parse(readFileSync(new URL('data/oxford-terrain.json',page)));
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const bytes=readFileSync(new URL('data/'+metadata.file,page));
const terrain=decodeTerrain(metadata,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

test('the packed Oxford DTM matches the source checkpoints in metres ODN and covers the entire playing area',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex'),metadata.sha256);
  assert.equal(bytes.length,metadata.width*metadata.height*2);
  assert.ok(terrain.bounds[0]<data.bounds[0] && terrain.bounds[1]<data.bounds[1] &&
    terrain.bounds[2]>data.bounds[2] && terrain.bounds[3]>data.bounds[3]);
  // Independently sampled from the original 1 m GeoTIFF before the 2 m resampling.
  for (const [x,z,odn] of [[0,0,58.961],[-184,105,55.494],[-140,-192,57.767],[-58,-27,54.973]]) {
    assert.ok(Math.abs(terrain.height(x,z)+metadata.datumODN-odn)<.12);
  }
  assert.ok(Math.abs(terrain.waterLevel+metadata.datumODN-54.97)<.01);
  const [x,z]=terrain.bounds;
  assert.equal(terrain.height(x+1,z+1),(terrain.height(x,z)+terrain.height(x+2,z)+terrain.height(x,z+2)+terrain.height(x+2,z+2))/4);
  assert.throws(()=>decodeTerrain(metadata,new ArrayBuffer(8)),/elevation grid/);
});

const scene=new THREE.Scene();
const world=createWorld(scene,data,{terrain});
scene.updateMatrixWorld(true);

test('the default spawn stands on the quad facing the Science Block',()=>{
  const {x,z,yaw}=world.spawn;
  assert.equal(world.views[0].id,'science-block');
  assert.deepEqual(world.views[0].arrival,[x,z]);
  assert.equal(world.placeAt(x,z),'Science Block');
  const direction=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
  for(let metres=-6.5;metres<=4;metres+=.5) {
    assert.ok(!world.collides(x+direction.x*metres,z+direction.z*metres,.55),'room for the camera and first steps');
  }
  const eye=new THREE.Vector3(x,world.heightAt(x,z)+1.6,z);
  const ray=new THREE.Raycaster(eye,direction,0,20);
  const building=scene.getObjectByName('w130878463 science-block');
  assert.ok(ray.intersectObject(building,true).length,'the facade is directly ahead at eye level');
});

test('walking and cycling on Cowley Place follow the graded tops of the flags',()=>{
  const mesh=scene.getObjectByName('Cowley Place frontage flags');
  assert.ok(mesh);
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
  for(const [x,z] of [[16.18,15.92],[11.52,20.97],[16.31,29.22],[12.09,35.26],[5.68,46.65],[.69,68.15]]) {
    ray.set(new THREE.Vector3(x,terrain.height(x,z)+2,z),down);
    const flag=ray.intersectObject(mesh)[0];
    assert.ok(flag,'a slab is visible at '+[x,z]);
    assert.ok(!world.collides(x,z,.35));
    assert.ok(Math.abs(flag.point.y-world.heightAt(x,z))<.007,'feet meet the rendered slab at '+[x,z]);
  }
});

test('a flyover landing stays within its search radius even when the target is inaccessible',()=>{
  const {minX,minZ}=world.bounds;
  assert.equal(world.freeSpot(minX-50,minZ-50,12),null);
  assert.deepEqual(world.freeSpot(world.spawn.x,world.spawn.z,0),[world.spawn.x,world.spawn.z]);
});

test('the entrance quad has open aisles, parked-vehicle collision and a rideable speed hump',()=>{
  const view=world.views.find(v=>v.id==='school-car-park');
  const lot=data.mapFeatures.find(f=>f.id==='school-car-park');
  assert.deepEqual(lot.osmIds,['w191317937']);
  assert.equal(world.collides(...view.arrival,.55),false);
  assert.equal(parkingLayout.spaces.length,5);
  assert.equal(parkingLayout.spaces[1].length,7);
  for(const {x,z} of parkedVehicles) assert.ok(world.collides(x,z));
  const clearAisle=parkingLayout.accessibleAisle.reduce(([x,z],p)=>[x+p[0]/4,z+p[1]/4],[0,0]);
  assert.equal(world.collides(...clearAisle,.4),false);
  for(const [x,z] of [[-12.3,147.2],[-9,149.7],[9.8,130],[3,150]]) assert.equal(world.collides(x,z),false);
  assert.ok(scene.getObjectByName('Entrance quad kerbstones'));
  const bump=scene.getObjectByName('Cowley Place entrance hump').geometry.getAttribute('position');
  assert.ok(Math.abs(world.heightAt(-9.8,155.1)-terrain.height(-9.8,155.1)-.095)<1e-6);
  assert.equal(world.heightAt(-9.8,158.1),terrain.height(-9.8,158.1));
  for(let i=0;i<bump.count;i++) {
    const x=bump.getX(i),z=bump.getZ(i);
    assert.ok(Math.abs(bump.getY(i)-world.heightAt(x,z)-.05)<.008);
  }
});

test('Christ Church switches the playing surfaces, goals and net collisions together',()=>{
  const summer=scene.getObjectByName('Christ Church summer tennis');
  const football=scene.getObjectByName('Christ Church football layout');
  const surface=scene.getObjectByName('Christ Church football pitches');
  const cricket=scene.getObjectByName('Christ Church cricket nets');
  assert.ok(cricket?.geometry && surface.geometry.index.count>0);
  const centreOf=id=>frameOf(ringOf(data.areas.find(a=>a.id===id).r[0]));
  const court=centreOf('w925232323'), cage=centreOf('w940696212');
  const at=(f,u,v)=>[f.x+u*Math.cos(f.angle)-v*Math.sin(f.angle),f.z+u*Math.sin(f.angle)+v*Math.cos(f.angle)];
  const pitches=christChurchPitches(data);
  assert.equal(pitches.length,2);
  const south=pitches[1];
  for(const [x,z] of ringOf(data.areas.find(a=>a.id==='w940696212').r[0])) {
    const u=(x-south.x)*Math.cos(south.angle)+(z-south.z)*Math.sin(south.angle);
    assert.ok(u<=-south.length/2-2.99,'modern cricket cage clears the reconstructed winter pitch');
  }
  const goalBack=at(pitches[0],pitches[0].length/2+2,0);
  const cricketPartition=at(cage,0,0), lane=at(cage,0,cage.width/8);
  for (const season of ['summer','winter','summer']) {
    world.setSeason(season);
    assert.equal(summer.visible,season==='summer');
    assert.equal(football.visible,season!=='summer');
    assert.equal(world.collides(court.x,court.z),summer.visible);
    assert.equal(world.collides(...goalBack),football.visible);
    assert.ok(world.collides(...cricketPartition));
    assert.equal(world.collides(...lane),false);
  }
  for (const id of ['milham-ford','music-courtside','christ-church-sports-ground']) {
    const stop=world.landmarks.find(p=>p.id===id);
    const view=world.views.find(v=>v.id===id);
    assert.deepEqual(view.arrival,[stop.x,stop.z]);
    assert.equal(world.collides(...view.arrival),false);
  }
});

test('the three all-weather courts keep their floor and nets while the adjacent lawn changes season',()=>{
  const surface=scene.getObjectByName('Christ Church all-weather surfaces');
  const apron=scene.getObjectByName('Christ Church all-weather run-offs');
  const markings=scene.getObjectByName('Christ Church all-weather court markings');
  const outfield=scene.getObjectByName('Christ Church outfield and cricket square');
  const lawns=scene.getObjectByName('Christ Church lawn surfaces');
  const stop=world.landmarks.find(p=>p.id==='christ-church-courts');
  assert.ok(stop && !world.collides(stop.x,stop.z));
  assert.ok(markings.renderOrder>surface.renderOrder && surface.renderOrder>apron.renderOrder);
  assert.equal(lawns.geometry.attributes.courtMetres.count,lawns.geometry.attributes.position.count);
  const ray=new THREE.Raycaster();
  for(const season of ['winter','summer']) {
    world.setSeason(season);
    assert.equal(outfield.material.userData.summer.value,Number(season==='summer'));
    assert.equal(lawns.parent.visible,season==='summer');
    for(const id of ['w925232317','w925232318','w925232319']) {
      const court=frameOf(ringOf(data.areas.find(a=>a.id===id).r[0]));
      assert.ok(world.collides(court.x,court.z),'physical centre net on '+id);
      const x=court.x+3*Math.cos(court.angle),z=court.z+3*Math.sin(court.angle);
      ray.set(new THREE.Vector3(x,30,z),new THREE.Vector3(0,-1,0));
      const hit=ray.intersectObject(surface)[0];
      assert.ok(hit && Math.abs(hit.point.y-terrain.height(x,z))<.14,'floor follows the court terrain');
      assert.equal(world.collides(x,z),false,'clear playing surface');
    }
  }
});

test('the Iffley Road exteriors sit on their mapped foundations and the arrival faces a building',()=>{
  for(const [id,kind] of IFFLEY_MODELS) {
    const record=data.buildings.find(b=>b.id===id);
    const buildings=scene.children.filter(group=>group.name===id+' '+kind);
    assert.equal(buildings.length,1,kind);
    assert.equal(buildings[0].position.y,foundation(terrain,ringOf(record.r[0])));
    assert.ok(buildings[0].children.some(mesh=>mesh.isInstancedMesh),kind+' façade details');
  }
  const view=world.views.find(v=>v.id==='iffley-road');
  assert.ok(view && !world.collides(...view.arrival) && world.collides(...view.lookAt));
});

test('the real 3D terrain, playing surface, mapped trees and landmark foundations share a height datum',()=>{
  const mesh=scene.getObjectByName('Oxford survey terrain');
  assert.ok(mesh?.geometry.index);
  const ray=new THREE.Raycaster();
  for(const [x,z] of [[-105,-9],[-184,105],[-100,-13],[-44,-25],[20,10],[0,0]]) {
    ray.set(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
    const hit=ray.intersectObject(mesh)[0];
    assert.ok(hit && Math.abs(hit.point.y-terrain.height(x,z))<.15,`terrain triangle at ${x},${z}`);
    assert.equal(world.heightAt(x,z),terrain.height(x,z));
  }
  const firstTree=new THREE.Vector3(), matrix=new THREE.Matrix4();
  const trees=scene.children[0].children.find(node=>node.isInstancedMesh && node.count===data.trees.length/4);
  trees.getMatrixAt(0,matrix);
  firstTree.setFromMatrixPosition(matrix);
  assert.ok(Math.abs(firstTree.y-terrain.height(data.trees[0],data.trees[1]))<.001);
  assert.ok(scene.getObjectByName('w130878031 school-house').position.y>2);
  assert.ok(Math.abs(world.waterLevel-terrain.waterLevel)<1e-8);
});

test('both White Bridges have continuous playable ramps from measured banks and a matching visible deck',()=>{
  const crossings=world.map.bridges.filter(b=>b.white);
  assert.equal(crossings.length,2);
  const surface=scene.children.find(node=>node.name==='Campus timber surfaces');
  const ray=new THREE.Raycaster();
  for (const b of crossings) {
    const end=b.length/2+b.approach;
    let last=null;
    for (let u=-end-1;u<=end+1;u+=.2) {
      const [x,z]=bridgePoint(b,u,0), y=world.heightAt(x,z);
      assert.equal(world.collides(x,z),false);
      if(last!==null) assert.ok(Math.abs(y-last)<.17,`walkable approach at ${b.id}`);
      if(Math.abs(u)<b.length*.47) {
        ray.set(new THREE.Vector3(x,y+.5,z),new THREE.Vector3(0,-1,0));
        const top=ray.intersectObject(surface)[0];
        assert.ok(top && Math.abs(top.point.y-y)<.03,`visible deck at ${b.id}`);
      }
      last=y;
    }
    assert.ok(world.heightAt(b.x,b.z)>terrain.waterLevel+1.5);
    const [x,z]=bridgePoint(b,0,b.width/2+2);
    assert.equal(world.collides(x,z),true);
  }
});

test('the public bridge walk follows its shaped pavements, solid railings and deck elevation',()=>{
  const b=world.map.bridges.find(span=>span.id==='w1154991954');
  for(const [u,v,blocked] of [[-43,6.24,false],[-43,-5.42,false],[-43,7.5,true],[-43,-7.01,true],[-6,7.55,false]]) {
    const [x,z]=bridgePoint(b,u,v);
    assert.equal(world.collides(x,z),blocked,`bridge pavement at ${u},${v}`);
    if (!blocked) assert.ok(Math.abs(world.heightAt(x,z)-crossingHeight(b,u,v,terrain))<.001);
  }
  for(const id of ['magdalen-bridge','school-field','quincentenary']) {
    const view=world.views.find(view=>view.id===id);
    assert.ok(view && view.eye.every(Number.isFinite) && view.target.every(Number.isFinite),id);
    assert.deepEqual(world.freeSpot(...view.arrival,0),view.arrival,id+' arrival has player clearance');
  }
});

test('Christ Church pavilion has the surveyed roof profile and open balconies towards the cricket field', () => {
  const record = data.buildings.find(b => b.id === 'w130879257');
  const pavilion = scene.getObjectByName('w130879257 christ-church-pavilion');
  const base = foundation(terrain, ringOf(record.r[0]));
  assert.equal(pavilion.position.y, base);
  const down = new THREE.Vector3(0,-1,0);
  // Independent DSM minus DTM samples on both wings, spectator canopy, slate pitch and rear roof.
  for (const [x,z,expected] of [
    [-45.94,293.35,6.56], [-46.84,301.34,3.59], [-50.34,298.83,8.03],
    [-53.30,310.58,7.35], [-52.35,299.82,4.61], [-56.01,307.62,3.57],
  ]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x,base+20,z),down);
    const y = ray.intersectObject(pavilion,true)[0]?.point.y;
    assert.ok(Math.abs(y-base-expected)<.42, `Pavilion roof at ${x}, ${z}`);
  }

  // Sight lines from the field test the built scene. A retained generic shell
  // would block both balcony openings at the mapped eave.
  const along = new THREE.Vector3(-5.5,0,26.8).normalize();
  const inward = new THREE.Vector3(-along.z,0,along.x);
  const front = (u,y,v) => new THREE.Vector3(-41.9,base+y,290.1)
    .addScaledVector(along,u).addScaledVector(inward,v);
  function firstFace(u,y) {
    const ray = new THREE.Raycaster(front(u,y,-.5),inward,0,5);
    return ray.intersectObjects([scene.children[0],pavilion],true)[0];
  }
  for (const u of [2.1,25.4]) assert.ok(firstFace(u,4.30)?.distance>3.3, 'recessed end balcony');
  assert.ok(firstFace(13.6,1.55)?.distance>2.9, 'sheltered central glazing');
  assert.equal(firstFace(21.32,3.93)?.object.name,'Campus disc-plain','clock faces the field on the south wing');
  assert.ok(world.collides(-51,302.2));
  const grass = front(13.6,0,-1.2);
  assert.equal(world.collides(grass.x,grass.z),false);
});

test('the courtside outbuilding replaces the generic shell above its roof valley', () => {
  const record = data.buildings.find(b => b.id === 'w130879251');
  const building = scene.getObjectByName('w130879251 christ-church-outbuilding');
  const base = foundation(terrain,ringOf(record.r[0]));
  assert.equal(building.position.y,base);
  const probe = new THREE.Raycaster(new THREE.Vector3(-83.77,base+6.6,311.64),new THREE.Vector3(0,-1,0));
  const roof = probe.intersectObjects([scene.children[0],building],true)[0];
  assert.equal(roof.object.parent,building);
  assert.ok(Math.abs(roof.point.y-base-4.42)<.37);
  assert.ok(world.collides(-83.77,311.64));
});

// Survey PD-0020, rising from each forecourt to its upper landing in game metres.
const bigSchoolFlights = [
  {side:'Science passage', bottom:[30.11,59.58], top:[31.65,58.65], rise:.86, bottomODN:59.78},
  {side:'Cowley Place', bottom:[8.93,56.90], top:[9.47,54.83], rise:.89, bottomODN:59.74},
];
function flightPoint({bottom,top},fraction,offset=0) {
  const dx=top[0]-bottom[0], dz=top[1]-bottom[1], run=Math.hypot(dx,dz);
  return [bottom[0]+fraction*dx-offset*dz/run, bottom[1]+fraction*dz+offset*dx/run];
}

test('Big School’s two six-riser approaches have visible treads at the player’s feet', () => {
  const paving = scene.getObjectByName('Big School walkable paving');
  const ground = scene.getObjectByName('Oxford survey terrain');
  assert.ok(paving && ground);
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0,-1,0);
  function topAt(mesh,x,z) {
    ray.set(new THREE.Vector3(x,25,z),down);
    return ray.intersectObject(mesh)[0]?.point.y;
  }

  for (const flight of bigSchoolFlights) {
    const {side,rise}=flight;
    const point=(t,v)=>flightPoint(flight,t,v);
    const low=world.heightAt(...point(-.08));
    // The coarser ground model raises the lower approach by up to 0.3 m.
    assert.ok(Math.abs(low+metadata.datumODN-flight.bottomODN)<.34,side+' surveyed lower landing');
    let first, previous=low;
    for (let i=0;i<6;i++) {
      const [x,z]=point((i+.5)/6);
      const y=world.heightAt(x,z);
      assert.equal(world.collides(x,z),false,side+' clears the player');
      if (i===0) {
        first=y;
        assert.ok(y-low>.08 && y-low<.20,side+' reachable first riser');
      } else {
        assert.ok(Math.abs(y-previous-rise/6)<.015,side+' riser '+(i+1));
      }
      for (const [t,v] of [[.25,0],[.75,-.35],[.75,.35]]) {
        const [px,pz]=point((i+t)/6,v);
        assert.ok(Math.abs(world.heightAt(px,pz)-y)<.01,side+' level tread '+(i+1));
        assert.ok(Math.abs(topAt(paving,px,pz)-y)<.01,side+' visible tread '+(i+1));
        assert.ok(topAt(ground,px,pz)<y,side+' terrain clears tread '+(i+1));
      }
      previous=y;
    }
    const landing=world.heightAt(...point(1.05));
    // Five intervals separate the centres of six treads. Measure the flight
    // independently of the small gradients on the connecting paved landings.
    assert.ok(Math.abs((previous-first)*6/5-rise)<.025,side+' surveyed six-riser climb');
    assert.ok(Math.abs(landing-previous)<.025,side+' joins upper landing');
    assert.ok(Math.abs(topAt(paving,...point(1.05))-landing)<.01,side+' visible upper landing');
  }
  assert.equal(world.collides(8.30,55.63),true,'freestanding handrail guards the Cowley flight');
  // The surveyed concrete ramp is 6 m long and runs beside the western flight.
  const ramp=t=>[6.17+(7.76-6.17)*t,59.42+(53.63-59.42)*t];
  const lo=world.heightAt(...ramp(.1)), hi=world.heightAt(...ramp(.9));
  const grade=(hi-lo)/(.8*Math.hypot(7.76-6.17,53.63-59.42));
  assert.ok(grade>.10 && grade<.16,'sloping concrete ramp');
  for (const t of [.1,.3,.5,.7,.9]) {
    const p=ramp(t), y=world.heightAt(...p);
    assert.equal(world.collides(...p),false,'concrete ramp clears the player');
    assert.ok(Math.abs(y-(lo+(hi-lo)*(t-.1)/.8))<.035,'continuous ramp grade');
    assert.ok(Math.abs(topAt(paving,...p)-y)<.01,'visible concrete ramp');
    assert.ok(topAt(ground,...p)<y,'terrain clears the ramp');
  }
  for (const [x,z] of [[12.68,60.8],[13.10,63.77]]) {
    assert.ok(topAt(paving,x,z)>topAt(ground,x,z),'flags clear the coarse terrain in the 1928 passage');
  }
  // Locate the join on the rendered public pavement across both street layouts.
  const joinX=data.roads.find(r=>r.id==='w89477744').street ? 2.54 : 3.79;
  const edge=topAt(paving,joinX,60.15);
  ray.set(new THREE.Vector3(joinX,edge+.15,60.15),down);
  const sidewalk=ray.intersectObject(scene.children[0],true).find(hit=>hit.object!==ground);
  assert.ok(sidewalk && Math.abs(edge-sidewalk.point.y)<.07,'flagged approach meets the Cowley Place pavement');
  for (const [x,z] of [[24,48],[-3,60]]) {
    assert.equal(topAt(paving,x,z),undefined,'forecourt stays outside the hall and carriageway');
    assert.equal(world.heightAt(x,z),terrain.height(x,z));
  }
});

test('Big School’s landings also rise from the fallback terrain', () => {
  const localScene = new THREE.Scene();
  const {heightAt:floor} = drawBigSchoolForecourt(localScene,data,flatTerrain);
  for (const flight of bigSchoolFlights) {
    const low=floor(...flightPoint(flight,-.08)), high=floor(...flightPoint(flight,1.05));
    assert.ok(low>=0 && low<.4 && Math.abs(high-low-flight.rise)<.04,flight.side+' rise on level ground');
  }
  assert.equal(floor(24,48),undefined);
  assert.equal(floor(-3,60),undefined);
});
