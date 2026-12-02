import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const {Scene,Raycaster,Vector3}=await import('three');
const {Footprints}=await import('../web/src/world-data.js');
const {pointInRing,ringOf}=await import('../web/src/geom.js');
const {drawMusicSchoolGrounds}=await import('../web/src/music-school-grounds.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const terrain={bounds:data.bounds,height:(x,z)=>x*.018+z*.012};
const scene=new Scene(), feet=[];
const obstacles=drawMusicSchoolGrounds(scene,{beam(a,b){
  for(const [x,y,z] of [a,b])if(Math.abs(y-terrain.height(x,z)-.045)<.00001)feet.push([x,z]);
}},data,terrain);
const roof=scene.getObjectByName('Quinn cycle shelter roofs');
const walk=scene.getObjectByName('Quinn and Music court walk');
const threshold=scene.getObjectByName('Quinn forecourt and Music threshold');
function height(mesh,x,z) {
  return new Raycaster(new Vector3(x,15,z),new Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y;
}

test('the paved walk fits the Quinn pocket and Music threshold and stops before the courts',()=>{
  for(const [x,z] of [[81,136.8],[87,149.1],[93,149.6],[94,160],[95,164]]) {
    assert.ok(Math.abs(height(walk,x,z)-terrain.height(x,z)-.055)<.001,'Paving at '+[x,z]);
  }
  for(const [x,z] of [[86,139],[97,153.5],[81,144],[88,158.5],[93,166]]) {
    assert.equal(height(walk,x,z),undefined,'Building or court at '+[x,z]);
  }
  assert.ok(Number.isFinite(height(threshold,91.82,152.93)),'Ramp meets the west door');
});

test('the shelter feet have collision and the existing Quinn arrival has a clear aisle',()=>{
  const furniture=new Footprints(obstacles),court=ringOf(data.areas.find(b=>b.id==='w926160943').r[0]);
  assert.ok(roof.geometry.attributes.position.count>0);
  for(const [x,z] of feet) {
    assert.ok(!pointInRing(x,z,court),'Foot intrudes on court');
    assert.ok(furniture.contains(x,z),'Visible metal foot has no collision at '+[x,z]);
  }
  for(let i=0;i<=30;i++) {
    const t=i/30,x=78.8+t*(82.55-78.8),z=116.5+t*(125.9-116.5);
    for(const [dx,dz] of [[0,0],[.32,0],[-.32,0],[0,.32],[0,-.32]]) {
      assert.ok(!furniture.contains(x+dx,z+dz),'Guide arrival and aisle at '+[x,z]);
    }
  }
});

test('the narrow street eave margin meets grass behind the public footway',()=>{
  const grass=scene.getObjectByName('Music and Quinn building-side lawn');
  assert.ok(Number.isFinite(height(walk,110.12,152.92)),'Hard surface alongside the Music wall');
  assert.ok(Number.isFinite(height(grass,112,152.1)),'Street lawn between wall and hedge');
  assert.equal(height(grass,106.4,130.2),undefined,'Public footway remains clear');
  assert.equal(height(grass,104,153),undefined,'Grass stops at the building');
});
