import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const {imports} = JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(name,context,next) {
  return next(imports[name] ? new URL(imports[name],page).href : name,context);
}});
const {Box3,Raycaster,Scene,Vector3} = await import('three');
const {ringOf} = await import('../web/src/geom.js');
const {decodeTerrain,foundation,flatTerrain} = await import('../web/src/terrain.js');
const {createWorld} = await import('../web/src/world.js');
const read = name => readFileSync(new URL('data/'+name,page));
const data = JSON.parse(read('world.json')), meta = JSON.parse(read('oxford-terrain.json'));
const bytes = read(meta.file);
const terrain = decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

const main = data.buildings.find(b=>b.id==='w191317781');
const box = data.buildings.find(b=>b.id==='w904311982');
const ring = ringOf(main.r[0]);
// The first mapped edge faces the outfield. Depth increases towards the river.
const [a,b] = ring;
const length = Math.hypot(b[0]-a[0],b[1]-a[1]);
const c=(b[0]-a[0])/length, s=(b[1]-a[1])/length;
function porch(u,v) {
  return [(a[0]+b[0])/2+c*u-s*v,(a[1]+b[1])/2+s*u+c*v];
}
const scene = new Scene(), world = createWorld(scene,data,{terrain,quality:'low'});
scene.updateMatrixWorld(true);
const pavilion = scene.getObjectByName('w191317781 pavilion');

test('the School Field pavilion and scorebox follow their separate surveyed roof heights', () => {
  const scorebox = scene.getObjectByName('w904311982 school-field-scorebox');
  for (const [model,record] of [[pavilion,main],[scorebox,box]]) {
    assert.ok(model && model.children.length>0);
    assert.equal(record.heightSource,'lidar');
    const base=foundation(terrain,ringOf(record.r[0]));
    assert.equal(model.position.y,base);
    const bounds=new Box3().setFromObject(model);
    assert.ok(Math.abs(bounds.max.y-base-record.h)<.35, record.id+' roof height');
    assert.ok(bounds.min.y<=base+.1);
  }
  assert.ok(scorebox.children.every(mesh=>mesh.castShadow),'the solid roof and walls shade the turf');
  const view=world.views.find(p=>p.id==='pavilion'), stop=world.landmarks.find(p=>p.id==='pavilion');
  assert.deepEqual(view.arrival,[stop.x,stop.z]);
  assert.ok(!world.collides(...view.arrival,.55));
  const [clockX,clockZ]=porch(0,0), dx=clockX-stop.x, dz=clockZ-stop.z;
  assert.ok((-Math.sin(stop.yaw)*dx-Math.cos(stop.yaw)*dz)/Math.hypot(dx,dz)>.98);
});

test('the central steps lead from the grass to the visible veranda deck', () => {
  const ray=new Raycaster(), down=new Vector3(0,-1,0);
  const base=foundation(terrain,ring), levels=new Set();
  let last=null;
  for(let v=-1.7;v<=.8;v+=.06) {
    const [x,z]=porch(0,v), y=world.heightAt(x,z);
    assert.ok(!world.collides(x,z,.32),'central entrance blocked at depth '+v);
    if(last!==null) assert.ok(Math.abs(y-last)<.22,'step exceeds a normal riser');
    last=y;
    if(y>base+.08) {
      ray.set(new Vector3(x,y+.06,z),down);
      const tread=ray.intersectObject(pavilion,true)[0];
      assert.ok(tread && Math.abs(tread.point.y-y)<.015,'foot height differs from visible step');
      levels.add(y.toFixed(2));
    }
  }
  assert.ok(levels.size>=3);
  assert.ok(last-base>.45 && last-base<.75);
  assert.ok(!world.collides(...porch(2.6,.85)),'veranda walk');
  assert.ok(world.collides(...porch(2.6,0)),'front balustrade');
  assert.ok(world.collides(...porch(0,4)),'pavilion body');
  assert.ok(world.collides(-126.2,147.2),'scorebox body');
});

test('the field keeps its cricket equipment for spring and summer on fallback terrain', () => {
  const scene=new Scene(), world=createWorld(scene,data,{terrain:flatTerrain,quality:'high',season:'winter'});
  const square=scene.getObjectByName('School Field cricket square and outfield');
  assert.ok(square && !square.visible);
  for(const name of ['spring','summer','autumn','winter','summer']) {
    world.setSeason(name);
    assert.equal(square.visible,name==='spring'||name==='summer');
    assert.ok(!world.collides(-184,105));
    assert.ok(!world.collides(...porch(0,.8)));
    assert.ok(world.heightAt(...porch(0,.8))>.45);
  }
});
