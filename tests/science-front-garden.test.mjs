import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {decodeTerrain,flatTerrain} from '../web/src/terrain.js';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,ctx,next){return next(imports[id]?new URL(imports[id],page).href:id,ctx);}});
const THREE=await import('three');
const {drawScienceFrontGarden}=await import('../web/src/science-front-garden.js');
const {ringOf}=await import('../web/src/geom.js');
const {streetRoute}=await import('../web/src/roadscape.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const data=JSON.parse(read('world.json')),meta=JSON.parse(read('oxford-terrain.json')),bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const block=data.buildings.find(b=>b.id==='w130878463');
// Both surveyed ends of the road-facing laboratory range are mapped corners.
const outer=ringOf(block.r[0]),[ax,az]=outer.find(([x,z])=>x===56.4 && z===61.6);
const [bx,bz]=outer.find(([x,z])=>x===82.6 && z===106.9);
const length=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/length,dz=(bz-az)/length;
const at=(along,out)=>[ax+along*dx+out*dz,az+along*dz-out*dx];
const down=new THREE.Vector3(0,-1,0);
function build(ground=terrain,quality='high',season='summer',records=data) {
  const scene=new THREE.Scene();
  const result=drawScienceFrontGarden(scene,records,ground,{quality,season});
  scene.updateMatrixWorld(true);
  return result;
}
function lowHit(group,ground,[x,z]) {
  const y=ground.height(x,z);
  return new THREE.Raycaster(new THREE.Vector3(x,y+2,z),down,0,2.2).intersectObject(group,true)[0];
}

test('Science garden detail stays between the laboratory elevation and the public Iffley pavement',()=>{
  const {group}=build();
  assert.equal(group.name,'Science Block front garden');
  for(let t=1;t<length;t+=.8) {
    assert.equal(lowHit(group,terrain,at(t,-.30)),undefined,'clear behind the laboratory wall');
  }
  for(const [id,start,end] of [['w1154991959',35,87],['w1393886709',0,21]]) {
    const path=streetRoute(ringOf(data.roads.find(r=>r.id===id).p));
    for(let s=start;s<=end;s+=.65) for(const cross of [-.98,0,.98]) {
      assert.equal(lowHit(group,terrain,path.at(s,cross)),undefined,'public footway remains clear at walking height');
    }
  }
  for(const t of [-21.5,55]) for(let out=.5;out<6;out+=.4) {
    assert.equal(lowHit(group,terrain,at(t,out)),undefined,'only the Science frontage is treated');
  }
  for(const t of [8,24,43]) {
    assert.ok([1.4,2.5,3.6,4.7].some(out=>lowHit(group,terrain,at(t,out))),'garden occupies the surveyed setback');
  }
  assert.ok(lowHit(group,terrain,[49,53]),'paved and planted northern court');
  assert.equal(lowHit(group,terrain,at(-19,-13)),undefined,'court stops at the angled Big School wall');
  assert.ok(lowHit(group,terrain,[65.5,73.7]),'landscaping between the long lab and hedge');
  assert.equal(lowHit(group,terrain,[67,84]),undefined,'the inside of the lab is clear');
});

test('the near-ground finish follows the measured terrain and has a flat-terrain fallback',()=>{
  const measured=build(terrain,'low').group, flat=build(flatTerrain,'low').group;
  const north=measured.getObjectByName('Science garden angular grass bank');
  const south=measured.getObjectByName('Science laboratory grass bank and leaf soil');
  for(const t of [4.65,4.95,5.19,5.40,5.58]) for(const out of [.15,1.6,3.2,4.95]) {
    const p=at(t,out),a=lowHit(north,terrain,p),b=lowHit(south,terrain,p);
    assert.ok(a || b,'continuous turf around the corner');
    if(t>4.8 && t<5.45) {
      assert.ok(a && b,'both patches span the junction');
      assert.ok(b.point.y-a.point.y>.012 && b.point.y-a.point.y<.028,'stable layering on the measured grade');
    }
  }
  const ray=new THREE.Raycaster();
  let samples=0;
  for(let t=2;t<length-1;t+=1.5) for(let out=.6;out<5.5;out+=.52) {
    const [x,z]=at(t,out);
    ray.set(new THREE.Vector3(x,.18,z),down);ray.far=.20;
    const base=ray.intersectObject(flat,true)[0];
    if(!base) continue;
    const y=terrain.height(x,z);
    ray.set(new THREE.Vector3(x,y+.20,z),down);ray.far=.40;
    const surface=ray.intersectObject(measured,true)[0];
    if(surface && Math.abs(surface.point.y-base.point.y-y)<.10) samples++;
  }
  assert.ok(samples>60,'surveyed and fallback garden surfaces agree across the planted strip');
});

test('a world without the Science Block adds no garden',()=>{
  const records={...data,buildings:data.buildings.filter(b=>b!==block)};
  const {group,setSeason}=build(flatTerrain,'low','winter',records);
  assert.equal(group.name,'Science Block front garden');
  assert.equal(group.children.length,0);
  setSeason('summer');
  assert.equal(group.children.length,0);
});

test('the northern court has a raised outer bed, a flagged path and a level ornamental pond',()=>{
  const {group}=build();
  const masonry=group.getObjectByName('Science garden brick beds and coping');
  const flags=group.getObjectByName('Science garden flag path'),pond=group.getObjectByName('Science garden ornamental pond');
  const heights=[-17,-12,-5].map(t=>{
    const p=at(t,4.99);
    return lowHit(masonry,terrain,p).point.y-terrain.height(...p);
  });
  assert.ok(heights.every(h=>h>.48 && h<.68) && heights[0]<heights.at(-1),'outer bed coping follows the survey');
  assert.ok(lowHit(flags,terrain,[49,53]),'flagging beside the beds');
  let level;
  for(const [t,n] of [[-4.48,-7.3],[-5.45,-8.55],[-3.5,-6.1]]) {
    const water=lowHit(pond,terrain,at(t,n));
    assert.ok(water);
    if(level!==undefined) assert.ok(Math.abs(water.point.y-level)<.001);
    level=water.point.y;
  }
  for(const [t,n] of [[-5.67,-7.3],[-3.29,-7.3],[-4.48,-8.76],[-4.48,-5.84]]) {
    assert.ok(Math.abs(lowHit(masonry,terrain,at(t,n)).point.y-level-.072)<.004,'coping above the water');
  }
  assert.ok(pond.material.depthWrite && flags.renderOrder<pond.renderOrder);
  assert.equal(lowHit(pond,terrain,at(-2.9,-7.3)),undefined,'water stays within the basin');
});

test('the clipped hedge keeps its form while autumn and winter change the leaf colours',()=>{
  const {group,setSeason}=build();
  const hedge=group.getObjectByName('Science laboratory clipped beech hedge'),geometry=hedge.geometry;
  const shader={uniforms:{},fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
  hedge.material.onBeforeCompile(shader);
  const tones=()=>Object.values(shader.uniforms).map(({value})=>value.isColor?value.getHex():value);
  const summer=tones();
  for(const season of ['autumn','winter']) {
    setSeason(season);
    assert.ok(hedge.visible,'beech retains winter foliage');
    assert.notDeepEqual(tones(),summer);
    assert.equal(hedge.geometry,geometry);
  }
  setSeason('summer');
  assert.deepEqual(tones(),summer);
});

test('deciduous specimens lose their foliage and the glossy bed stays planted through winter',()=>{
  const {group,setSeason}=build(terrain,'low');
  const rowan=group.getObjectByName('Science garden rowan and small deciduous sprays');
  const wood=group.getObjectByName('Science garden small deciduous stems');
  const glossy=group.getObjectByName('Science garden pointed evergreen leaf branches'), summer=glossy.material.color.getHex();
  const core=group.getObjectByName('Science garden shrub crowns');
  assert.ok(core.material.map && glossy.material.map && glossy.material.alphaTest>0,'the close-up has both textured cores and cut-out pointed leaves');
  setSeason('winter');
  assert.ok(!rowan.visible && wood.visible && glossy.visible);
  assert.notEqual(glossy.material.color.getHex(),summer);
  setSeason('summer');
  assert.ok(rowan.visible);
  assert.equal(glossy.material.color.getHex(),summer);
  let draws=0,triangles=0;
  group.traverseVisible(o=>{
    if(!o.isMesh) return;
    draws++;
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3;
  });
  assert.ok(draws<=15 && triangles<30000,'mobile garden stays batched');
});
