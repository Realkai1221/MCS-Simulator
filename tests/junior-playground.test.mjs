import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {drawJuniorPlayground,hopscotchCourse,hopscotchTiles}=await import('../web/src/junior-playground.js');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const {pointInRing,ringOf}=await import('../web/src/geom.js');
const json=name=>JSON.parse(readFileSync(new URL('data/'+name,page)));
const data=json('world.json'), meta=json('oxford-terrain.json');
const bytes=readFileSync(new URL('data/'+meta.file,page));
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
function build(terrain,world=data) {
  const scene=new THREE.Group(),art=makeArt(scene);
  const play=drawJuniorPlayground(scene,art,world,terrain);
  art.finish(); scene.updateMatrixWorld(true);
  return {scene,play};
}
const down=new THREE.Vector3(0,-1,0);
const probe=(mesh,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,12,z),down).intersectObject(mesh)[0];

test('the ten indexed trigger squares coincide with the painted borders and individual numerals',()=>{
  const {scene}=build(flatTerrain), ink=scene.getObjectByName('Junior School playground markings');
  assert.equal(hopscotchCourse.tiles,hopscotchTiles);
  assert.equal(hopscotchTiles.length,10);
  assert.equal(hopscotchCourse.width,hopscotchCourse.length);
  const c=Math.cos(hopscotchCourse.angle),s=Math.sin(hopscotchCourse.angle);
  const radius=hopscotchCourse.width/2;
  const geom=ink.geometry, white=new THREE.Color('#f6eed8');
  function isCream(hit) {
    const colors=geom.attributes.color,i=hit.face.a;
    return Math.abs(colors.getX(i)-white.r)<.0001 && Math.abs(colors.getY(i)-white.g)<.0001;
  }
  const order=[[0,0],[-.41,.82],[.41,.82],[0,1.64],[-.41,2.46],[.41,2.46],[0,3.28],[-.41,4.10],[.41,4.10],[0,4.92]];
  for(const [i,{x,z}] of hopscotchTiles.entries()) {
    const [u,v]=order[i];
    assert.ok(Math.hypot(x-(-91.4+.96*u-.28*v),z-(-89.9-.28*u-.96*v))<.001);
    for(const [a,b] of [[c,s],[-c,-s],[-s,c],[s,-c]]) {
      assert.ok(isCream(probe(ink,x+a*(radius-.012),z+b*(radius-.012))),'painted boundary '+(i+1));
      assert.ok(!isCream(probe(ink,x+a*(radius+.012),z+b*(radius+.012))),'gap past boundary '+(i+1));
    }
    // Sample the interior away from the perimeter to ensure every trigger has a numeral.
    let number=false;
    for(let u=-.18;u<=.18&&!number;u+=.035)for(let v=-.14;v<=.14&&!number;v+=.035) {
      const hit=probe(ink,x+c*u+s*v,z+s*u-c*v);
      number=isCream(hit)&&hit.point.y>.054;
    }
    assert.ok(number,'visible numeral '+(i+1));
  }
});

test('the Spit play island is dry, terrain-following and clear of benches along the complete tile run',()=>{
  const {scene,play}=build(terrain), ink=scene.getObjectByName('Junior School playground markings');
  const yard=ringOf(data.areas.find(a=>a.id==='w904311981').r[0]);
  const water=new Footprints(data.areas.filter(a=>a.k===4).map(a=>a.r.map(ringOf)));
  const bench=new Footprints(play.obstacles);
  const p=ink.geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), z=p.getZ(i);
    assert.ok(pointInRing(x,z,yard) && !water.contains(x,z),'paint stays within the mapped dry play area');
  }
  for(const [i,a] of hopscotchTiles.entries()) {
    const b=hopscotchTiles[i+1]??a;
    for(let n=0;n<=4;n++) {
      const x=a.x+(b.x-a.x)*n/4, z=a.z+(b.z-a.z)*n/4;
      const floor=play.heightAt(x,z), top=probe(ink,x,z)?.point.y;
      assert.ok(Math.abs(top-floor)<.035 && Math.abs(floor-terrain.height(x,z))<.06);
      assert.equal(bench.contains(x,z),false);
    }
  }
  assert.equal(play.obstacles.length,2);
  for(const [x,z] of [[40,94],[-68,-95],[-96,-55]])assert.equal(play.heightAt(x,z),undefined);
  const absent=build(terrain,{areas:[]});
  assert.equal(absent.scene.children.length,0); assert.deepEqual(absent.play.obstacles,[]);
  assert.equal(absent.play.heightAt(-91,-90),undefined);
});
