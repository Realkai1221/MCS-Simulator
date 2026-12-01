import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(s,ctx,next){return next(aliases[s]?new URL(aliases[s],page).href:s,ctx);}});
const {Scene,Raycaster,Vector3}=await import('three');
const {drawCowleyPlaceBorders}=await import('../web/src/cowley-place-borders.js');
const {frontagePoint,frontageEdge}=await import('../web/src/school-frontage.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const {ringOf}=await import('../web/src/geom.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json'));
const bytes=read(meta.file),terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const road=data.roads.find(r=>r.id==='w89477744'),line=ringOf(road.p);
function distanceToRoad(x,z) {
  return Math.min(...line.slice(1).map(([bx,bz],i)=>{
    const [ax,az]=line[i],dx=bx-ax,dz=bz-az;
    const f=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-ax-f*dx,z-az-f*dz);
  }));
}

for(const quality of ['high','low']) test('the '+quality+' Cowley Place beds clear the public pavement and change with the season',()=>{
  const scene=new Scene();
  assert.equal(drawCowleyPlaceBorders(scene,{},terrain),null);
  const {group,setSeason}=drawCowleyPlaceBorders(scene,data,terrain,{quality});
  const get=name=>group.getObjectByName(name), lawn=get('1928 Building front lawn');
  const path=get('Cowley Place warm garden path and soil'), leaves=get('Cowley Place garden leaves');
  const rose=get('Cowley Place garden roses'), shrubs=get('Cowley Place evergreen planting');
  for(const mesh of [lawn,shrubs,rose,leaves,get('Cowley Place ironwork, pruned tree and rose canes')]) {
    const p=mesh.geometry.attributes.position;
    let closest=Infinity;
    for(let i=0;i<p.count;i++) closest=Math.min(closest,distanceToRoad(p.getX(i),p.getZ(i)));
    assert.ok(closest>road.w/2+2.25,mesh.name+' at '+closest.toFixed(3)+' metres from the road centre');
  }
  const downward=new Vector3(0,-1,0);
  function hit(s,v,mesh) {
    const [x,z]=frontagePoint(s,v);
    return new Raycaster(new Vector3(x,terrain.height(x,z)+3,z),downward).intersectObject(mesh)[0];
  }
  assert.ok(hit(9.4,3.3,lawn) && !hit(9.4,3.3,path),'the grass is exposed between the roses and path');
  assert.ok(hit(0,4,path).point.y>hit(0,4,lawn).point.y,'the warm path is the top garden surface');
  assert.ok(hit(9.4,frontageEdge+.54,path),'soil sits underneath the foreground roses');
  assert.ok(rose.visible && leaves.visible);
  setSeason('winter');
  assert.ok(!leaves.visible && !rose.visible && lawn.visible && shrubs.visible);
  setSeason('spring');
  assert.ok(leaves.visible && !rose.visible);
  setSeason('summer');
  assert.ok(leaves.visible && rose.visible);
});
