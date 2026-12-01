import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const {Scene,Vector3,Raycaster,Matrix4}=await import('three');
const {drawBigSchoolGarden}=await import('../web/src/big-school-garden.js');
const {pointInRing,ringOf}=await import('../web/src/geom.js');
const {streetRoute}=await import('../web/src/roadscape.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json')),bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const pavement=data.roads.find(r=>r.id==='w1154991959'),road=streetRoute(ringOf(pavement.p));
const hall=ringOf(data.buildings.find(b=>b.id==='w130878465').r[0]);
const down=new Vector3(0,-1,0);
const garden=drawBigSchoolGarden(new Scene(),data,terrain);
garden.group.updateMatrixWorld(true);
const object=name=>garden.group.getObjectByName(name);
function top(name,x,z) {
  return new Raycaster(new Vector3(x,terrain.height(x,z)+12,z),down).intersectObject(object(name))[0]?.point.y;
}

test('the Iffley garden follows the grade, carries the paved strip to the Science handoff and clears the pavement',()=>{
  for(const [name,x,z,level] of [['Hall lawn',39.92,39.46,.058],
    ['Hall ornamental beds',43.3,40.3,.085],['Hall garden path',49,53,.096]]) {
    const h=top(name,x,z);
    assert.ok(Math.abs(h-terrain.height(x,z)-level)<.035,name+' at '+[x,z]+' height '+h);
  }
  assert.equal(top('Hall garden path',51.0,55.2),undefined,'ends at the agreed paving joint');
  for(const [x,z] of [[49.427,53.838],[48.934,54.124]]) {
    assert.ok(Number.isFinite(top('Hall garden path',x,z)),'slabs reach both sides of the shared path');
  }
  for(const [x,z] of [[49.947,53.538],[48.544,54.349],[49.478,54.225],[44.83,48.1]]) {
    assert.equal(top('Hall garden path',x,z),undefined,'no second strip outside the shared outline');
  }
  const p=new Vector3(),matrix=new Matrix4();
  function pavementDistance(x,z) {
    return Math.min(...road.p.slice(1).map(([bx,bz],i)=>{
      const [ax,az]=road.p[i],dx=bx-ax,dz=bz-az;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(x-ax-t*dx,z-az-t*dz);
    }));
  }
  garden.group.traverse(m=>{
    if(!m.isMesh)return;
    const pos=m.geometry.attributes.position;
    for(let n=0;n<(m.isInstancedMesh?m.count:1);n++) {
      if(m.isInstancedMesh)m.getMatrixAt(n,matrix);
      for(let i=0;i<pos.count;i++) {
        p.fromBufferAttribute(pos,i);
        if(m.isInstancedMesh)p.applyMatrix4(matrix);
        assert.ok(!pointInRing(p.x,p.z,hall),m.name+' entered hall at '+p.toArray());
        assert.ok(pavementDistance(p.x,p.z)>pavement.w/2,m.name+' entered pavement at '+p.toArray());
      }
    }
  });
});

test('three separate prints face the road above the dark plinth and the cream flowers change with the season',()=>{
  const geometry=object('Campus plain surfaces');
  function caseFace(s) {
    const [x,z]=road.at(s,0),[cx,cz]=road.at(s,-1.48);
    const eye=new Vector3(x,terrain.height(cx,cz)+1.29,z);
    return new Raycaster(eye,new Vector3(cx-x,0,cz-z).normalize(),0,1.7).intersectObject(geometry)[0];
  }
  for(const s of [29.85,31.3,32.75])assert.ok(caseFace(s),'visible print at '+s);
  for(const s of [29.1,30.58,32.03,33.48])assert.equal(caseFace(s),undefined);
  const [x,z]=road.at(23.1,-1.47);
  assert.ok(Math.abs(top('Campus plain surfaces',x,z)-terrain.height(x,z)-.316)<.035,'masonry coping below iron');
  const flowers=object('Hall cream flowers'),summerGeometry=flowers.children[0].geometry;
  assert.ok(flowers.visible);
  garden.setSeason('winter');assert.equal(flowers.visible,false);
  garden.setSeason('summer');assert.equal(flowers.children[0].geometry,summerGeometry);assert.ok(flowers.visible);
  const low=drawBigSchoolGarden(new Scene(),data,flatTerrain,{quality:'low',season:'winter'});
  const lowFlowers=low.group.getObjectByName('Hall cream flowers');
  assert.equal(lowFlowers.visible,false);
  assert.ok(lowFlowers.children[0].geometry.attributes.position.count<summerGeometry.attributes.position.count);
  assert.equal(drawBigSchoolGarden(new Scene(),{buildings:[]},flatTerrain),null);
});
