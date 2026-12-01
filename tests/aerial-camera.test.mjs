import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html',import.meta.url);
const aliases = JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,context,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,context);
}});
const THREE = await import('three');
const {AerialCamera} = await import('../web/src/aerial-camera.js');
const {decodeTerrain} = await import('../web/src/terrain.js');
const read = name => readFileSync(new URL('data/'+name,page));
const data = JSON.parse(read('world.json'));
const info = JSON.parse(read('oxford-terrain.json')), bytes = read(info.file);
const terrain = decodeTerrain(info,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const [minX,minZ,maxX,maxZ] = data.bounds;
const bounds = {minX,minZ,maxX,maxZ};
const cx=(minX+maxX)/2, cz=(minZ+maxZ)/2;
const close = (a,b,tol=1e-6) => assert.ok(Math.abs(a-b)<tol, `${a} differs from ${b}`);

test('camera-relative motion, angle and zoom remain separate from walking state',()=>{
  const spawn = Object.freeze({x:-100,z:4,yaw:-.2});
  const world = Object.freeze({bounds,spawn});
  const aerial = new AerialCamera(world);
  const camera = new THREE.PerspectiveCamera(53,1.5,.18,3200);
  aerial.start(0,0,0); aerial.update(camera);
  assert.ok(camera.position.y>50 && camera.position.z>0);
  const dir = camera.getWorldDirection(new THREE.Vector3());
  assert.ok(dir.y<0 && dir.z<0);
  const start = aerial.distance;
  aerial.move(1,0,.1);
  assert.ok(aerial.focus.x>0); close(aerial.focus.z,0);
  const delta = aerial.focus.x;
  aerial.start(0,0,Math.PI/2);
  aerial.move(0,1,.1);
  close(aerial.focus.x,-delta); close(aerial.focus.z,0);
  aerial.start(0,0,0); aerial.move(1,1,.1);
  close(Math.hypot(aerial.focus.x,aerial.focus.z),delta);
  aerial.turn(Math.PI/2); close(aerial.yaw,Math.PI/2);
  aerial.zoom(1.25); close(aerial.distance,1.25*start);
  aerial.start(-50,35,-.25);
  close(aerial.focus.x,-50); close(aerial.focus.z,35);
  close(aerial.distance,start); close(aerial.yaw,-.25); close(aerial.focus.y,0);
  assert.deepEqual(spawn,{x:-100,z:4,yaw:-.2});
});

test('a grabbed point at screen centre follows the pointer at different bearings and zooms',()=>{
  const aerial = new AerialCamera({bounds});
  const height=800, width=450;
  const camera=new THREE.PerspectiveCamera(60,width/height,.18,3200);
  for (const yaw of [0,Math.PI/2,-.6]) {
    for (const factor of [.65,1.75]) {
      aerial.start(cx,cz,yaw); aerial.zoom(factor); aerial.update(camera);
      const grabbed=aerial.focus.clone();
      aerial.pan(2,2,height); aerial.update(camera);
      const projected=grabbed.project(camera);
      close(projected.x*width/2,2,.025); close(-projected.y*height/2,2,.025);
    }
  }
});

test('Oxford terrain, mapped rooftops and tight zoom stay clear through a complete orbit',()=>{
  const aerial=new AerialCamera({bounds,data,terrain});
  const camera=new THREE.PerspectiveCamera(53,1,.18,3200);
  const tower=data.buildings.find(b=>b.id==='w77881357');
  const ring=tower.r[0], xs=ring.filter((_,i)=>i%2===0), zs=ring.filter((_,i)=>i%2===1);
  const x=xs.reduce((a,b)=>a+b)/xs.length, z=zs.reduce((a,b)=>a+b)/zs.length;
  aerial.start(x,z,0); aerial.zoom(.00001);
  const shortest=aerial.distance; aerial.zoom(.2); assert.equal(aerial.distance,shortest);
  for(let i=0;i<24;i++) {
    aerial.turn(Math.PI/12); aerial.update(camera);
    close(aerial.focus.y,terrain.height(x,z));
    assert.ok(camera.position.y>terrain.height(x,z)+tower.h+2);
    assert.ok(camera.position.y>=terrain.height(camera.position.x,camera.position.z)+5.99);
    const target=aerial.focus.clone().project(camera);
    close(target.x,0); close(target.y,0);
    assert.ok(target.z<1 && target.z>-1);
  }
  aerial.focus.set(minX-500,1000,maxZ+700); aerial.update(camera);
  assert.deepEqual([aerial.focus.x,aerial.focus.z],[minX,maxZ]);
  close(aerial.focus.y,terrain.height(minX,maxZ));
  aerial.pan(-1e6,-1e6,800); aerial.move(1,1,100);
  assert.ok(aerial.focus.x>=minX && aerial.focus.x<=maxX && aerial.focus.z>=minZ && aerial.focus.z<=maxZ);
});

test('the entire district fits at maximum zoom on portrait and landscape viewports without changing projection',()=>{
  const aerial=new AerialCamera({bounds,terrain,data});
  for (const aspect of [390/844,16/9]) {
    const camera=new THREE.PerspectiveCamera(53,aspect,.18,3200);
    const projection=camera.projectionMatrix.clone();
    aerial.start(cx,cz,0); aerial.update(camera); aerial.zoom(1000);
    const maximum=aerial.distance;
    aerial.zoom(2); assert.equal(aerial.distance,maximum);
    for (let i=0;i<16;i++) {
      aerial.turn(Math.PI/8); aerial.update(camera);
      for(const x of [minX,maxX]) for(const z of [minZ,maxZ]) {
        const p=new THREE.Vector3(x,terrain.height(x,z),z).project(camera);
        assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1 && p.z<1 && p.z>-1,
          `corner (${x}, ${z}) at aspect ${aspect} and yaw ${aerial.yaw}`);
      }
    }
    assert.ok(camera.projectionMatrix.equals(projection));
  }
});

test('a 320 × 844 flyover extends the far plane at a district edge and restores the walking and title projections',()=>{
  const aerial=new AerialCamera({bounds,terrain,data});
  const camera=new THREE.PerspectiveCamera(53,320/844,.18,3200);
  const projection=camera.projectionMatrix.clone();
  for (const [fx,fz] of [[cx,cz],[minX+2,maxZ-3]]) {
    aerial.start(fx,fz,0); aerial.update(camera);
    assert.equal(camera.far,3200);
    aerial.zoom(1000);
    for (let i=0;i<24;i++) {
      aerial.turn(Math.PI/12); aerial.update(camera);
      assert.ok(camera.far>3200);
      for(const x of [minX,maxX]) for(const z of [minZ,maxZ]) {
        const p=new THREE.Vector3(x,terrain.height(x,z),z).project(camera);
        assert.ok(p.z>-1 && p.z<1,`district point past clip plane at focus ${fx}, ${fz}`);
        if(fx===cx) assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1);
      }
    }
    aerial.zoom(.02); aerial.update(camera);
    assert.equal(camera.far,3200,'normal flight distances use the ordinary depth range');
    aerial.zoom(1000); aerial.update(camera);
    aerial.restoreProjection(camera);
    assert.ok(camera.projectionMatrix.equals(projection),'walking/title immediately regain their original projection');
  }
  // A later flight respects the camera state it actually inherited.
  camera.far=3050; camera.updateProjectionMatrix();
  aerial.start(cx,cz,0); aerial.update(camera); aerial.zoom(1000); aerial.update(camera);
  aerial.restoreProjection(camera); assert.equal(camera.far,3050);
});
