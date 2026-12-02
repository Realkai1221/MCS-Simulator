import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const {imports}=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(specifier,context,next) {
  return next(imports[specifier]?new URL(imports[specifier],page).href:specifier,context);
}});
const THREE=await import('three');
const {drawPracticeNets}=await import('../web/src/cricket-practice.js');
const {ringOf}=await import('../web/src/geom.js');
const {Footprints,frameOf}=await import('../web/src/world-data.js');
const {makeArt}=await import('../web/src/world-art.js');
const {SportsNet}=await import('../web/src/sports-net.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const read=name=>readFileSync(new URL('data/'+name,page));
const record=JSON.parse(read('world.json')).areas.find(a=>a.id==='w940696212');
const meta=JSON.parse(read('oxford-terrain.json')),bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

test('practice lanes retain their mesh walls and place the creases, margins and portable wicket on surveyed ground',()=>{
  const scene=new THREE.Group(),art=makeArt(scene),nets=new SportsNet(),walls=[];
  drawPracticeNets(scene,art,nets,record,terrain,walls);
  art.finish();
  scene.updateMatrixWorld(true);
  assert.equal(walls.length,24);
  const mesh=scene.getObjectByName('Christ Church cricket practice strips and creases');
  const {color}=mesh.geometry.attributes,solids=new Footprints(walls);
  const frame=frameOf(ringOf(record.r[0])),c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  const xy=(u,v)=>[frame.x+u*c-v*s,frame.z+u*s+v*c];
  const end=Math.sign(s),laneWidth=frame.width/4;
  const hit=(u,v,objects)=>{
    const [x,z]=xy(u,v);
    return new THREE.Raycaster(new THREE.Vector3(x,12,z),new THREE.Vector3(0,-1,0)).intersectObjects(objects)[0];
  };
  function floorColour(u,v) {
    const h=hit(u,v,[mesh]),[x,z]=xy(u,v);
    assert.ok(Math.abs(h.point.y-terrain.height(x,z)-.05)<.025);
    return new THREE.Color().fromBufferAttribute(color,h.face.a);
  }
  for(let i=0;i<4;i++) {
    const edge=-frame.width/2+i*laneWidth,centre=edge+laneWidth/2;
    const strip=floorColour(0,centre),border=floorColour(0,edge+.13),crease=floorColour(end*10.0584,centre);
    assert.ok(strip.g>border.g+.06);
    assert.ok(crease.b>strip.b+.23);
    assert.equal(solids.contains(...xy(0,edge)),true);
    assert.equal(solids.contains(...xy(-end*frame.length/2,centre)),true);
    for(const u of [0,end*frame.length/2]) assert.equal(solids.contains(...xy(u,centre)),false);
  }
  const cylinders=scene.children.filter(o=>o.name==='Campus round-plain');
  for(const offset of [-.089,0,.089]) {
    const v=-end*frame.width/8+offset,u=end*10.0584,[x,z]=xy(u,v);
    const top=hit(u,v,cylinders).point.y-terrain.height(x,z);
    assert.ok(top>.78&&top<.83);
  }
});
