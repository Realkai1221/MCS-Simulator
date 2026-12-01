import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(id,ctx,next){return next(aliases[id]?new URL(aliases[id],page).href:id,ctx);}});
const {Scene,Box3,Matrix4,Vector3}=await import('three');
const {drawIffleySchoolPlanting}=await import('../web/src/iffley-school-planting.js');
const {ringOf,pointInRing}=await import('../web/src/geom.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const read=name=>readFileSync(new URL('data/'+name,page)), data=JSON.parse(read('world.json'));
const meta=JSON.parse(read('oxford-terrain.json')),b=read(meta.file);
const terrain=decodeTerrain(meta,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
const pavement=data.roads.find(r=>r.id==='w1154991959'), sidewalk=[...ringOf(pavement.p),...ringOf(data.roads.find(r=>r.id==='w1393886709').p).slice(1)];
const hall=ringOf(data.buildings.find(b=>b.id==='w130878465').r[0]);
const science=ringOf(data.buildings.find(b=>b.id==='w130878463').r[0]);
function distanceToSidewalk(x,z) {
  return Math.min(...sidewalk.slice(1).map(([bx,bz],i)=>{
    const [ax,az]=sidewalk[i], dx=bx-ax, dz=bz-az;
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-ax-t*dx,z-az-t*dz);
  }));
}
for (const quality of ['high','low']) test('Iffley roadside beds and surveyed crowns on '+quality+' quality',()=>{
  const scene=new Scene();
  assert.equal(drawIffleySchoolPlanting(scene,{},terrain),null);
  const {group,setSeason}=drawIffleySchoolPlanting(scene,data,terrain,{quality});
  const soil=group.getObjectByName('Iffley Road garden soil');
  const leaf=group.getObjectByName('Iffley Road leaf clusters'), wood=group.getObjectByName('Iffley Road trunks and boughs');
  group.updateMatrixWorld(true);
  assert.ok(soil && leaf && wood);
  // Gaps between leaves must reveal the building and cast dappled shadows.
  // Only the foliated half of the existing twig atlas is sampled here.
  const {data:pixels,width,height}=leaf.material.map.image;
  let holes=0,blades=0;
  for(let y=0;y<height;y++) for(let x=width/2;x<width;x++) {
    if(pixels[4*(y*width+x)+3]<255*leaf.material.alphaTest) holes++;
    else blades++;
  }
  assert.ok(leaf.castShadow && holes>blades*.25 && blades>holes*.15,'open leaf sprays');
  const triangles=(wood.geometry.index.count+leaf.count*leaf.geometry.index.count)/3;
  assert.ok(triangles<(quality==='low'?19000:34000),'five roadside trees in the quality budget');
  // Public pavement clearance applies to stems, edging, low leaves and
  // soil. High branches may overhang the walking line as they do in the view.
  const p=new Vector3(),matrix=new Matrix4();
  let clearance=Infinity, nearest;
  group.traverse(mesh=>{
    if(!mesh.isMesh || mesh===leaf) return;
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++) {
      if(mesh.isInstancedMesh) mesh.getMatrixAt(i,matrix);
      for(let v=0;v<pos.count;v++) {
        p.fromBufferAttribute(pos,v);
        if(mesh.isInstancedMesh) p.applyMatrix4(matrix);
        if(p.y-terrain.height(p.x,p.z)>1.95) continue;
        const gap=distanceToSidewalk(p.x,p.z);
        if(gap<clearance){clearance=gap; nearest=mesh.name+' at '+p.toArray().join(',');}
        assert.ok(!pointInRing(p.x,p.z,hall) && !pointInRing(p.x,p.z,science),'frontage detail inside building');
      }
    }
  });
  assert.ok(clearance>pavement.w/2,'footway clearance '+clearance.toFixed(3)+' '+nearest);
  // The bronze hedge should sit at walking-eye height behind the shelter,
  // and leave the crossing and the public footway unobstructed.
  const hedge=group.children.find(m=>m.name==='Campus plain surfaces');
  const verts=hedge.geometry.attributes.position;
  let highest=0;
  for(let i=0;i<verts.count;i++) {
    p.fromBufferAttribute(verts,i);
    if(Math.hypot(p.x-105.85,p.z-133.85)<3.0) {
      highest=Math.max(highest,p.y-terrain.height(p.x,p.z));
    }
  }
  assert.ok(highest>1.70 && highest<2.2,'shelter backdrop '+highest);
  const summer=new Box3().setFromObject(leaf);
  setSeason('winter'); assert.ok(!leaf.visible && wood.visible && soil.visible);
  setSeason('spring'); assert.ok(leaf.visible);
  const spring=new Box3().setFromObject(leaf);
  assert.ok(summer.max.y>spring.max.y,'spring canopy still opening');
});
