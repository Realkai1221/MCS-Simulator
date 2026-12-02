import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,ctx,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,ctx);
}});
const {Scene,Vector3,Raycaster}=await import('three');
const {courtPlatforms,drawCourtFinishes,grassCourtIds,hardCourtIds}=await import('../web/src/christ-church-courts.js');
const {drawChristChurchCourtFixtures}=await import('../web/src/christ-church-court-fixtures.js');
const {Footprints,propObstacles}=await import('../web/src/world-data.js');
const {makeArt}=await import('../web/src/world-art.js');
const {buildingUniforms,ringOf}=await import('../web/src/geom.js');
const {decodeTerrain,flatTerrain}=await import('../web/src/terrain.js');
const {campusDestinations}=await import('../web/src/sports-destinations.js');
const read=name=>readFileSync(new URL('../web/data/'+name,import.meta.url));
const data=JSON.parse(read('world.json')), meta=JSON.parse(read('oxford-terrain.json')), bytes=read(meta.file);
const measured=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const hard=data.areas.filter(row=>hardCourtIds.has(row.id));

function build(terrain,courts=hard) {
  const scene=new Scene(), art=makeArt(scene);
  const shapes=drawChristChurchCourtFixtures(scene,art,courts,terrain);
  art.finish();
  scene.updateMatrixWorld(true);
  return {scene,shapes,walls:new Footprints(shapes)};
}

test('backstops follow the slope, catch balls and leave walkable run-offs and corners',()=>{
  const scenery=new Footprints([...data.buildings.map(b=>b.r.map(ringOf)),...propObstacles(data),
    data.areas.find(row=>row.id==='w940696212').r.map(ringOf)]);
  const guide=campusDestinations(data).find(place=>place.id==='christ-church-sports-ground');
  for(const terrain of [flatTerrain,measured]) {
    const {scene,walls,shapes}=build(terrain);
    const mesh=scene.getObjectByName('Christ Church ball-stop mesh');
    assert.equal(mesh.material.forceSinglePass,true);
    const p=mesh.geometry.getAttribute('position');
    for(let i=0;i<p.count;i+=6) {
      for(const j of [0,1,2,5]) {
        const h=p.getY(i+j)-terrain.height(p.getX(i+j),p.getZ(i+j));
        assert.ok(j<2 ? h>.08 && h<.18 : h>2.9 && h<3.3);
      }
      const x=(p.getX(i)+p.getX(i+1))/2, z=(p.getZ(i)+p.getZ(i+1))/2;
      assert.ok(walls.contains(x,z),'all backstop panels have visible collision');
    }
    assert.equal(shapes.length,8,'four backstops and four mast bases');
    for(const [ring] of shapes) for(const pt of ring)
      assert.equal(scenery.contains(...pt),false,'fixtures clear mapped buildings, practice nets and props');
    assert.equal(walls.contains(guide.x,guide.z),false);
    for(const {frame,halfWidth,halfLength} of courtPlatforms(hard)) {
      const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
      const blocked=(u,v)=>walls.contains(frame.x+u*c-v*s,frame.z+u*s+v*c);
      for(let u=-halfLength+.05;u<halfLength;u+=.45) for(let v=-halfWidth+.05;v<halfWidth;v+=.55)
        assert.equal(blocked(u,v),false,'all surface inside the run-off is clear of ball stops and masts');
      for(const end of [-1,1]) for(const side of [-1,1]) {
        for(let u=halfLength-1;u<halfLength+1;u+=.15) for(const inset of [.38,.76,1.14,1.52])
          assert.equal(blocked(end*u,side*(halfWidth-inset)),false,'wide approaches at each end');
      }
    }
  }
});

test('each mast supports cut-off LED optics linked to the scene night setting',()=>{
  const {scene,walls,shapes}=build(measured);
  const optics=scene.getObjectByName('Christ Church sports floodlight lenses');
  const positions=optics.geometry.getAttribute('position'), normals=optics.geometry.getAttribute('normal');
  const shader={uniforms:{},fragmentShader:'#include <emissivemap_fragment>'};
  optics.material.onBeforeCompile(shader);
  assert.strictEqual(shader.uniforms.uCourtNight,buildingUniforms.uNight);
  assert.match(shader.fragmentShader,/totalEmissiveRadiance/);
  assert.ok(!scene.children.some(o=>o.isLight));
  assert.equal(positions.count,48,'four luminaires, each with two LED banks');
  const masts=shapes.map(([ring])=>ring).filter(ring=>Math.hypot(ring[0][0]-ring[2][0],ring[0][1]-ring[2][1])<1);
  for(const ring of masts) assert.ok(walls.contains((ring[0][0]+ring[2][0])/2,(ring[0][1]+ring[2][1])/2));
  for(let i=0;i<positions.count;i+=6) {
    const center=new Vector3().fromBufferAttribute(positions,i)
      .lerp(new Vector3().fromBufferAttribute(positions,i+2),.5);
    assert.ok(Math.abs(normals.getY(i)+1)<1e-6,'the optic faces the playing surface');
    assert.ok(center.y>measured.height(center.x,center.z)+6);
    assert.ok(masts.some(ring=>Math.hypot((ring[0][0]+ring[2][0])/2-center.x,
      (ring[0][1]+ring[2][1])/2-center.z)<.7),'optics belong to an actual pole');
    for(const direction of [-1,1]) {
      const origin=center.clone();
      origin.y-=direction;
      const hits=new Raycaster(origin,new Vector3(0,direction,0)).intersectObject(optics);
      assert.equal(hits.length>0,direction===1,'optics are visible only from below');
    }
  }
});

test('fixtures follow the supplied pitch records and leave an absent venue empty',()=>{
  const empty=build(flatTerrain,[]);
  assert.deepEqual(empty.shapes,[]);
  assert.equal(empty.scene.children.length,0);
  const east=build(flatTerrain,hard.filter(row=>row.id==='w925232319'));
  assert.equal(east.shapes.length,4,'the standalone court can render independently');
});

test('only hard courts, their paint and their run-offs receive the four inward light pools',()=>{
  const scene=new Scene();
  drawCourtFinishes(scene,hard,measured,{netball:data.areas.find(r=>r.id==='w925232320')});
  drawCourtFinishes(scene,data.areas.filter(r=>grassCourtIds.has(r.id)),measured,{grass:true});
  const materials=scene.children.map(mesh=>{
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <emissivemap_fragment>'};
    mesh.material.onBeforeCompile(shader);
    return {name:mesh.name,shader,key:mesh.material.customProgramCacheKey()};
  });
  const leds=materials.filter(m=>m.shader.uniforms.uCourtNight);
  assert.deepEqual(leds.map(m=>m.name),['Christ Church all-weather run-offs','Christ Church all-weather surfaces',
    'Christ Church all-weather court markings']);
  const platforms=courtPlatforms(hard);
  for(const {shader,key} of leds) {
    assert.match(key,/court-led-4$/);
    assert.strictEqual(shader.uniforms.uCourtNight,buildingUniforms.uNight);
    assert.match(shader.fragmentShader,/if\(uCourtNight>0\.\)/);
    const spots=shader.uniforms.uCourtSpots.value;
    assert.equal(spots.length,4);
    for(const [index,{aim}] of platforms.flatMap(p=>p.masts).entries()) {
      assert.deepEqual([spots[index].x,spots[index].y],aim);
      assert.ok(spots[index].z>0,'each beam attenuates away from its individual target');
    }
  }
  for(const {frame,halfLength,halfWidth,masts} of platforms) for(const {u,v,aim} of masts) {
    const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
    const dx=aim[0]-frame.x,dz=aim[1]-frame.z;
    assert.ok(Math.abs(dx*c+dz*s)<Math.abs(u) && Math.abs(u)<halfLength);
    assert.ok(Math.abs(-dx*s+dz*c)<halfWidth && halfWidth<Math.abs(v),'light lands on court from the outer mast');
  }
});
