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
const {addInnerSchoolyard,addKingballPaint}=await import('../web/src/inner-schoolyard.js');
const {addMainQuadPaving}=await import('../web/src/main-quad-paving.js');
const {parkingLayout}=await import('../web/src/parking-layout.js');
const {addRecordFootway}=await import('../web/src/record-footway.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const terrain={bounds:data.bounds,height:(x,z)=>2+.02*x+.04*z};
const builders=[new FlatBuilder(terrain),new FlatBuilder(terrain),new FlatBuilder(terrain)];
addInnerSchoolyard(...builders);
const [asphalt, yardDetails, bed]=builders.map(builder=>builder.mesh(new THREE.MeshBasicMaterial(),0));
const courtPaint=new FlatBuilder(terrain);
addKingballPaint(courtPaint);
const paint=courtPaint.mesh(new THREE.MeshBasicMaterial(),0);
const down=new THREE.Vector3(0,-1,0);
function hits(mesh,x,z) {
  return new THREE.Raycaster(new THREE.Vector3(x,40,z),down).intersectObject(mesh,false);
}

test('the colonnade kerb meets the painted ends of the parking bays along the sloping frontage',()=>{
  const builder=new FlatBuilder(terrain,1.5);
  addRecordFootway(builder);
  const walk=builder.mesh(new THREE.MeshBasicMaterial(),0);
  // These two corners come from the transport plan. Probe both sides of
  // each divider to catch a straight, constant-width footway cutting through it.
  const bays=parkingLayout.spaces[2].length;
  for(let i=0;i<bays;i++) {
    const x=18.89-20.71*i/bays, z=151.73+11.8*i/bays;
    assert.equal(hits(walk,x-.03,z-.05).length,0,'Paint lands on the tarmac');
    const px=x+.03,pz=z+.05;
    const y=hits(walk,px,pz)[0]?.point.y;
    assert.ok(Math.abs(y-terrain.height(px,pz)-.060)<.006,'Kerb meets the row');
  }
});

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

test('the tarmac continues around Science to the Colin Sanders forecourt',()=>{
  for(const [x,z] of [[66,111],[70,111.5],[74,111.8],[78,114],[84,118.5]]) {
    const y=hits(asphalt,x,z)[0]?.point.y;
    assert.ok(Math.abs(y-terrain.height(x,z)-.045)<.001,'Continuous tarmac at '+[x,z]);
  }
  for(const [x,z] of [[78,106],[76,125],[88,129],[88.5,112]]) {
    assert.equal(hits(asphalt,x,z).length,0,'Keep building and planted edges clear at '+[x,z]);
  }
});

test('surveyed paving follows the sloping yard edge and returns to the Richard Record footway',()=>{
  const builder=new FlatBuilder(terrain,1.5);
  addMainQuadPaving(builder);
  const paving=builder.mesh(new THREE.MeshBasicMaterial(),0);
  assert.ok(hits(yardDetails,27.70,144.43).length,'Paved return reaches the playable ground batch');
  // Walk from the south-west return around Colin Sanders; check both other
  // playground margins and one of the flush castings out on the blacktop.
  for(const [x,z] of [[27.70,144.43],[25.03,138.93],[36.18,132.21],[54.70,121.19],
    [66.19,114.62],[53.67,94.52],[19.76,77.60],[33.45,88.28]]) {
    const y=hits(paving,x,z)[0]?.point.y;
    assert.ok(y>=terrain.height(x,z)+.047 && y<=terrain.height(x,z)+.061,
      'Flush surface at '+[x,z]);
  }
  for(const [x,z] of [[31.4,74.7],[40.5,94.0],[54.1,110.1],[34,120.4],
    [26.3,98.3],[42,102],...parkingLayout.spaces.flat().map(({x,z})=>[x,z])]) {
    assert.equal(hits(paving,x,z).length,0,'Kept open at '+[x,z]);
  }
  const neighbours=data.buildings.filter(b=>['w130878463','w130878464','w130879259'].includes(b.id));
  for(const b of neighbours) {
    const ring=ringOf(b.r[0]);
    for(let i=0;i<builder.p.length;i+=3) {
      assert.equal(pointInRing(builder.p[i],builder.p[i+2],ring),false,b.id+' contains paving');
    }
  }
});
