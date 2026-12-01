import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,context,next){return next(imports[id]?new URL(imports[id],page).href:id,context);}});
const THREE=await import('three');
const {drawMilhamRoadside}=await import('../web/src/milham-roadside.js');
const {ringOf}=await import('../web/src/geom.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json')),bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

// Along the Iffley-facing end of the court apron, then outward towards the road.
const [,[ax,az],[bx,bz]]=ringOf(data.mapFeatures.find(f=>f.id==='milham-ford').r[0]);
const length=Math.hypot(bx-ax,bz-az), dx=(bx-ax)/length, dz=(bz-az)/length;
const at=(along,out)=>[ax+along*dx+out*dz,az+along*dz-out*dx];
const down=new THREE.Vector3(0,-1,0);
function build(ground=terrain,quality='high',season='summer') {
  const scene=new THREE.Scene(), result=drawMilhamRoadside(scene,data,ground,{quality,season});
  scene.updateMatrixWorld(true);
  assert.equal(scene.getObjectByName('Milham Ford roadside planting'),result.group);
  return result;
}
function hitsBelow(group,ground,point,start,depth) {
  const [x,z]=point;
  return new THREE.Raycaster(new THREE.Vector3(x,ground.height(x,z)+start,z),down,0,depth)
    .intersectObject(group,true);
}

test('planting leaves the six courts, public Iffley pavement and adjoining car park clear',()=>{
  const {group}=build();
  const hasStreetEdge=along=>[23.6,24,24.4,24.8,25.2,25.6,26].some(offset=>
    hitsBelow(group,terrain,at(along,offset),1.8,2).length>0);
  assert.ok(hasStreetEdge(24),'school-side hedge and verge');
  assert.ok(hasStreetEdge(51),'separate southeast brick frontage');
  assert.equal(hasStreetEdge(44.5),false,'break between the two treatments');
  for(let along=1;along<=57;along+=1.5) {
    for(const offset of [27.7,28.4,29.1,34]) {
      assert.equal(hitsBelow(group,terrain,at(along,offset),1.8,2).length,0,'public pavement and road');
    }
    if(along<length) {
      assert.equal(hitsBelow(group,terrain,at(along,-.55),1.8,2).length,0,'court apron');
    }
  }
  // The parking boundary turns towards the verge at the southeast end.
  // Probe just inside the mapped edge along both adjoining segments.
  const parking=ringOf(data.areas.find(a=>a.id==='w1035985134').r[0]);
  const centre=parking.reduce(([sx,sz],[x,z])=>[sx+x/parking.length,sz+z/parking.length],[0,0]);
  for(let i=0;i<parking.length;i++) {
    const a=parking[i],b=parking[(i+1)%parking.length];
    for(const fraction of [.1,.4,.7,.95]) {
      const p=a.map((v,j)=>(v+(b[j]-v)*fraction)*.97+centre[j]*.03);
      assert.equal(hitsBelow(group,terrain,p,1.8,2).length,0,'existing car park');
    }
  }
});

function visibleCost(group) {
  let draws=0,triangles=0;
  group.traverseVisible(mesh=>{
    if(!mesh.isMesh) return;
    const g=mesh.geometry, count=g.index?.count ?? g.attributes.position.count;
    triangles+=(mesh.count??1)*Math.min(count,g.drawRange.count)/3;
    draws+=Array.isArray(mesh.material)?g.groups.length:1;
  });
  return {draws,triangles};
}

test('the mobile scene keeps its summer canopy and restores it after winter',()=>{
  const high=visibleCost(build().group);
  const {group,setSeason}=build(terrain,'low');
  const summer=visibleCost(group),meshes=[];
  group.traverse(o=>{ if(o.isMesh) meshes.push([o,o.geometry]); });
  assert.ok(summer.triangles>0 && summer.triangles<high.triangles,'lower-detail geometry');
  assert.ok(summer.draws<=12 && summer.triangles<20000,'bounded mobile scene');
  setSeason('winter');
  const winter=visibleCost(group);
  assert.ok(winter.triangles>0 && winter.triangles<summer.triangles,'bare tree and persistent roadside');
  setSeason('summer');
  assert.deepEqual(visibleCost(group),summer);
  for(const [mesh,geometry] of meshes) assert.equal(mesh.geometry,geometry);
});

test('the road-facing wall lays staggered bricks at walking scale with recessed joints',()=>{
  const {group}=build(flatTerrain,'low'), brick=group.getObjectByName('Iffley red brickwork');
  const p=brick.geometry.attributes.position,uv=brick.geometry.attributes.uv;
  const tile=brick.material.bumpMap.image;
  const relief=(u,v)=>tile.data[Math.floor(v*tile.height)*tile.width+Math.floor(u*tile.width)];
  assert.ok(brick.material.bumpScale>0 && relief(1/16,1/16)>relief(0,1/16)+75);
  assert.ok(relief(0,3/16)>relief(1/16,3/16)+75,'joints shift half a brick every course');
  let horizontal=0,vertical=0;
  for(let i=0;i<p.count;i++) {
    const j=i-i%3+(i+1)%3;
    const span=Math.hypot(p.getX(i)-p.getX(j),p.getZ(i)-p.getZ(j));
    if(span>.4) {
      assert.ok(Math.abs(span-1.80*Math.abs(uv.getX(i)-uv.getX(j)))<.001);
      horizontal++;
    } else if(span<.001 && Math.abs(p.getY(i)-p.getY(j))>1) {
      assert.ok(Math.abs((p.getY(i)-p.getY(j))-.60*(uv.getY(i)-uv.getY(j)))<.001);
      vertical++;
    }
  }
  assert.ok(horizontal && vertical,'eight stretchers and eight courses per texture repeat');
});

test('roadside scenery follows the terrain and is absent without the court venue',()=>{
  const shift=3.5, flat=build(flatTerrain,'low');
  const raised=build({...flatTerrain,height:()=>shift},'low');
  const bounds=g=>new THREE.Box3().setFromObject(g);
  const a=bounds(flat.group),b=bounds(raised.group);
  assert.ok(a.max.y>5 && a.min.y<.2,'mature crown above the ground planting');
  for(const key of ['min','max']) {
    assert.ok(Math.abs(b[key].y-a[key].y-shift)<.02,'models follow local ground');
    assert.ok(Math.abs(b[key].x-a[key].x)<.01 && Math.abs(b[key].z-a[key].z)<.01);
  }
  const empty=drawMilhamRoadside(new THREE.Scene(),{...data,mapFeatures:[]},flatTerrain,{quality:'low',season:'winter'});
  assert.equal(empty.group.children.length,0);
});
