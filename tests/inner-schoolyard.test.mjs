import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(specifier,context,next) {
  return next(imports[specifier] ? new URL(imports[specifier],page).href : specifier,context);
}});
const THREE=await import('three');
const {FlatBuilder,pointInRing,ringOf}=await import('../web/src/geom.js');
const {addInnerSchoolyard}=await import('../web/src/inner-schoolyard.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const terrain={bounds:data.bounds,height:(x,z)=>2+.02*x+.04*z};
const builders=[new FlatBuilder(terrain),new FlatBuilder(terrain),new FlatBuilder(terrain)];
addInnerSchoolyard(...builders);
const [asphalt, paint, bed]=builders.map(builder=>builder.mesh(new THREE.MeshBasicMaterial(),0));
const down=new THREE.Vector3(0,-1,0);
function hits(mesh,x,z) {
  return new THREE.Raycaster(new THREE.Vector3(x,40,z),down).intersectObject(mesh,false);
}

test('the courtyard joins the parking edge without paving the tree bed, buildings or Big School forecourt',()=>{
  for (const [x,z] of [[22.8,131],[25,138],[32,100],[28,70],[61,114]]) {
    assert.ok(Math.abs(hits(asphalt,x,z)[0]?.point.y-terrain.height(x,z)-.045)<.001,'Paving at '+[x,z]);
  }
  for (const [x,z] of [[19,132],[26.3,98.3],[24,58]]) assert.equal(hits(asphalt,x,z).length,0);
  assert.ok(hits(bed,26.3,98.3).length);
  const buildings=data.buildings.filter(b=>['w130878463','w130878464','w130879259','w130878465'].includes(b.id));
  for(const b of buildings) {
    const ring=ringOf(b.r[0]);
    for(let x=13.1;x<79;x+=2) for(let z=58.1;z<153;z+=2) {
      if (pointInRing(x,z,ring)) assert.equal(hits(asphalt,x,z).length,0,b.id+' at '+[x,z]);
    }
  }
});

test('the four survey-visible Kingball courts have turf-coloured paint and chalk on terrain',()=>{
  function colorAt(x,z,color) {
    return hits(paint,x,z).some(hit=>{
      const vertex=hit.face.a, attr=paint.geometry.getAttribute('color'), target=new THREE.Color(color);
      return Math.abs(attr.getX(vertex)-target.r)<.0001 && Math.abs(attr.getY(vertex)-target.g)<.0001;
    });
  }
  // Independent interior checkpoints from the north-up 2014 orthophoto.
  for(const [x,z] of [[31.4,74.7],[40.5,94.0],[54.1,110.1],[34,120.4]]) {
    assert.ok(colorAt(x,z,'#658275'),'Court interior at '+[x,z]);
  }
  // Inside the second court, two points coincide with the cross-line and diagonal.
  for(const [x,z] of [[38.91,92.87],[40.20,97.24]]) assert.ok(colorAt(x,z,'#e5e4d5'),'Marking at '+[x,z]);
  assert.equal(hits(paint,42,102).length,0);
});
