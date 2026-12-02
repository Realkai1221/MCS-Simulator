import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {pointInRing,ringOf}=await import('../web/src/geom.js');
const {Footprints,frameOf,propObstacles}=await import('../web/src/world-data.js');
const {createWorld}=await import('../web/src/world.js');
const {drawMilhamFord,drawTennisCourts}=await import('../web/src/courts.js');
const {drawCourtsideBench}=await import('../web/src/courtside-bench.js');
const {createMilhamCourtSurface}=await import('../web/src/milham-court-surface.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json')),bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const venue=data.mapFeatures.find(f=>f.id==='milham-ford'),apron=ringOf(venue.r[0]);
const courts=data.areas.filter(a=>venue.courtIds.includes(a.id)),frames=courts.map(a=>frameOf(ringOf(a.r[0])));
const meshName='Milham Ford all-weather surface';
const at=(f,u,v)=>[f.x+u*Math.cos(f.angle)-v*Math.sin(f.angle),f.z+u*Math.sin(f.angle)+v*Math.cos(f.angle)];
const down=new THREE.Vector3(0,-1,0);
const hit=(mesh,[x,z])=>new THREE.Raycaster(new THREE.Vector3(x,15,z),down).intersectObject(mesh)[0];

function interpolated(attr,{face,barycoord},component) {
  return attr.getComponent(face.a,component)*barycoord.x+attr.getComponent(face.b,component)*barycoord.y+
    attr.getComponent(face.c,component)*barycoord.z;
}

test('one grounded surface carries the registered court coordinates for all six courts',()=>{
  const mesh=createMilhamCourtSurface(venue,courts,terrain.height);
  assert.equal(mesh.name,meshName);
  assert.ok(mesh.geometry.index && !Array.isArray(mesh.material) && mesh.geometry.groups.length===0);
  const p=mesh.geometry.getAttribute('position'), tennis=mesh.geometry.getAttribute('tennisMetres');
  const apronUV=mesh.geometry.getAttribute('apronMetres');
  assert.equal(tennis.count,p.count);
  assert.equal(tennis.itemSize,4);
  assert.equal(apronUV.count,p.count);
  assert.equal(apronUV.itemSize,2);
  const {vertexShader,fragmentShader}=THREE.ShaderLib.lambert;
  const shader={vertexShader,fragmentShader,uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  const {courtBlue,courtGreen,tennisPaint,netballPaint,coatedGrain}=shader.uniforms;
  assert.ok(courtBlue.value.b>courtBlue.value.g && courtGreen.value.g>courtGreen.value.b);
  assert.ok(netballPaint.value.r>netballPaint.value.g && tennisPaint.value.b>netballPaint.value.b);
  assert.ok(coatedGrain.value.generateMipmaps && coatedGrain.value.image.data.byteLength<=65536);
  for(let i=0;i<p.count;i++) {
    assert.ok(Math.abs(p.getY(i)-terrain.height(p.getX(i),p.getZ(i))-.035)<.001,'Terrain contact at vertex '+i);
  }
  // Across a join, indexing vertices from the adjacent court could stretch a
  // full court's worth of lines across one small triangle in the common run-off.
  const indices=mesh.geometry.index.array;
  for(let i=0;i<indices.length;i++) {
    const a=indices[i],b=indices[i%3===2?i-2:i+1];
    const groundLength=Math.hypot(p.getX(a)-p.getX(b),p.getZ(a)-p.getZ(b));
    assert.ok(Math.abs(Math.hypot(tennis.getX(a)-tennis.getX(b),tennis.getY(a)-tennis.getY(b))-groundLength)<.001);
  }
  assert.equal(frames.length,6);
  for(const f of frames) {
    for(const [u,v] of [[0,0],[6.4,1.8],[-3.5,-f.width*.375],[f.length/2-.08,f.width/2-.08]]) {
      const point=at(f,u,v),h=hit(mesh,point);
      assert.ok(h && Math.abs(h.point.y-terrain.height(...point)-.035)<.02,'Ground under '+point);
      const expected=[Math.abs(u),Math.abs(v),f.length/2,f.width/2];
      for(let c=0;c<4;c++) assert.ok(Math.abs(Math.abs(interpolated(tennis,h,c))-expected[c])<.035);
    }
  }
});

test('the hard surface spans the common run-off and stops at all four mapped edges',()=>{
  const mesh=createMilhamCourtSurface(venue,courts,flatTerrain.height),centre=frameOf(apron);
  for(let i=0;i<apron.length;i++) {
    const [a,b]=[apron[i],apron[(i+1)%apron.length]];
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    const distance=Math.hypot(centre.x-x,centre.z-z),dx=(centre.x-x)/distance,dz=(centre.z-z)/distance;
    assert.ok(hit(mesh,[x+.10*dx,z+.10*dz]));
    assert.equal(hit(mesh,[x-.10*dx,z-.10*dz]),undefined);
  }
  for(let i=1;i<frames.length;i++) {
    const a=frames[i-1],b=frames[i];
    assert.ok(Math.abs(hit(mesh,[(a.x+b.x)/2,(a.z+b.z)/2]).point.y-.035)<.001,'Shared run-off stays flush');
  }
  // These three long-axis stations locate the measured netball overlays in
  // the single apron frame, independent of each tennis court's own rotation.
  const longitudinal=Math.atan2(apron[1][1]-apron[0][1],apron[1][0]-apron[0][0]);
  const local={...centre,angle:longitudinal},uv=mesh.geometry.getAttribute('apronMetres');
  for(const u of [-5.2,12.7,30.7]) {
    const h=hit(mesh,at(local,u,.35));
    assert.ok(Math.abs(interpolated(uv,h,0)-u)<.08 && Math.abs(interpolated(uv,h,1)-.35)<.08);
  }
  assert.equal(createMilhamCourtSurface(undefined,courts,flatTerrain.height),null);
  assert.equal(createMilhamCourtSurface(venue,[],flatTerrain.height),null);
});

test('hard courts use the new surface while grass courts keep their original paint and turf',()=>{
  function art() {
    return {fills:0,lines:0,add(){},box(){},
      surface(points,color){if(color==='#598878' || color==='#8ca872')this.fills++;},
      beam(a,b,w,d,color){if(color==='#eceadf')this.lines++;}
    };
  }
  const hard=art(),scene=new THREE.Scene();
  const walls=drawMilhamFord(scene,hard,data,flatTerrain.height);
  assert.equal(walls.length,13,'Six centre nets, six backstops and one mast');
  const mast=walls.at(-1)[0];
  const existing=new Footprints([...walls.slice(0,-1),...drawCourtsideBench(new THREE.Scene(),art(),data,flatTerrain),
    ...propObstacles(data)]);
  assert.ok(pointInRing(78.016,140.108,mast),'The collider matches the sports mast base');
  for(const [x,z] of mast) {
    assert.equal(pointInRing(x,z,apron)||existing.contains(x,z),false,'Mast clears the apron and other fixtures');
  }
  const courtNets=scene.getObjectByName('Milham Ford tennis nets');
  assert.equal(courtNets.visible,true);
  const binding=courtNets.geometry.getAttribute('netBinding');
  for(let i=0;i<binding.count;i++) {
    assert.equal(binding.getX(i),i%60<48 ? 1 : 0,'Only the centre nets carry the foot cord');
  }
  assert.deepEqual([hard.fills,hard.lines],[0,0]);
  const grass=art(),control=courts.slice(0,1);
  drawTennisCourts(new THREE.Scene(),grass,control,flatTerrain.height,'Grass control',true);
  assert.ok(grass.fills>0 && grass.lines>0);
  const bare=art();
  assert.equal(drawTennisCourts(new THREE.Scene(),bare,control,flatTerrain.height,'Net control',true,{netsOnly:true}).length,1);
  assert.deepEqual([bare.fills,bare.lines],[0,0]);
});

test('all six hard courts remain in play as Christ Church changes its seasonal layout',()=>{
  const scene=new THREE.Scene(),world=createWorld(scene,data,{terrain,quality:'low'});
  const layers=scene.getObjectsByProperty('name',meshName);
  assert.equal(layers.length,1);
  assert.equal(layers[0].renderOrder,-96);
  const centreNets=scene.getObjectByName('Milham Ford tennis nets');
  const grass=scene.getObjectByName('Christ Church summer tennis');
  for(const season of ['winter','spring','autumn','summer']) {
    world.setSeason(season);
    assert.ok(layers[0].visible && centreNets.visible);
    assert.equal(grass.visible,season==='summer');
    for(const f of frames) {
      assert.ok(world.collides(f.x,f.z),'Permanent centre net');
      const [x,z]=at(f,3,0);
      assert.equal(world.collides(x,z),false,'Service box remains playable');
      assert.ok(Math.abs(hit(layers[0],[x,z]).point.y-world.heightAt(x,z))<.055,'Feet meet the surface');
    }
  }
});
