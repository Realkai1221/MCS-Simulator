import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(s,ctx,next){return next(aliases[s]?new URL(aliases[s],page).href:s,ctx);}});
const THREE=await import('three');
const {FlatBuilder}=await import('../web/src/geom.js');
const {makeArt}=await import('../web/src/world-art.js');
const {drawPlainIsland,fillPlainCarriageway}=await import('../web/src/plain-island.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const terrain={bounds:[-100,-100,100,100],height:(x,z)=>.02*x-.015*z};
const down=new THREE.Vector3(0,-1,0);

test('the circulating carriageway meets the cobbled apron and leaves the island lawn exposed',()=>{
  const surface=new FlatBuilder(terrain);
  fillPlainCarriageway(surface,data);
  const road=surface.mesh(new THREE.MeshBasicMaterial(),0);
  const art=makeArt(new THREE.Group());
  const walk=drawPlainIsland(art,data,terrain);
  const ray=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,10,z),down).intersectObject(road)[0];
  assert.ok(ray(51,5.8),'the southern shoulder has asphalt inside the centreline');
  assert.equal(ray(46,-13),undefined,'the planted middle remains uncovered');
  assert.equal(ray(51,15),undefined,'the shoulder stops at the roundabout');
  const roadHeight=terrain.height(51,5.8);
  assert.ok(Math.abs(ray(51,5.8).point.y-roadHeight-.057)<.002);
  const rim=walk.heightAt(52,3.35)-terrain.height(52,3.35);
  assert.ok(rim>.18 && rim<.36,'the walkable kerb rises above road level');
  assert.equal(walk.heightAt(46,-13),undefined,'the lawn continues to use the survey terrain');
  assert.equal(drawPlainIsland(art,{areas:[]},terrain),null);
});
