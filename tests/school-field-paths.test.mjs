import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,ctx,next) {
  return next(aliases[specifier]?new URL(aliases[specifier],page).href:specifier,ctx);
}});
const {Scene,Raycaster,Vector3,MeshLambertMaterial}=await import('three');
const {drawSchoolFieldPaths,drawSpitLawn,spitLawnRing}=await import('../web/src/school-field-paths.js');
const {Footprints,getCrossings,getCrossingAt,bridgePoint,crossingHeight,centerOfRecord}=await import('../web/src/world-data.js');
const {FlatBuilder,ringOf,pointInRing}=await import('../web/src/geom.js');
const {decodeTerrain,flatTerrain}=await import('../web/src/terrain.js');
const {surveyGround}=await import('../web/src/terrain-mesh.js');
const read=name=>readFileSync(new URL('../web/data/'+name,import.meta.url));
const world=JSON.parse(read('world.json')), meta=JSON.parse(read('oxford-terrain.json')), bytes=read(meta.file);
const measured=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

test('the short field surfaces meet the White Bridges and preserve open playing turf',()=>{
  const record=world.areas.find(a=>a.id==='w3662793'), field=ringOf(record.r[0]);
  const centre=centerOfRecord(record), c=Math.cos(-.32), s=Math.sin(-.32);
  const river=new Footprints(world.areas.filter(a=>a.k===4).map(a=>a.r.map(ringOf)));
  const walls=new Footprints(world.buildings.map(b=>b.r.map(ringOf)));
  for(const terrain of [measured,flatTerrain]) {
    const scene=new Scene(), bridges=getCrossings(world,terrain);
    const paths=drawSchoolFieldPaths(scene,world,bridges,terrain);
    assert.equal(scene.children.length,1);
    const {geometry,material}=scene.children[0], {position,color,normal}=geometry.attributes;
    assert.ok(geometry.index.count/3<1000);
    assert.ok(material.depthTest && !material.depthWrite,'grass shows through the feathered edges');
    const summer=color.array.slice();
    paths.setSeason('winter');
    const east=bridges.find(b=>b.roadId==='w46710104'), west=bridges.find(b=>b.roadId==='w49588154');
    assert.deepEqual(paths.ramps,terrain===flatTerrain ? new Set() : new Set([east,west]));
    const joins=[[east,-1],[west,-1],[west,1]].map(([b,side])=>bridgePoint(b,side*(b.length/2+(b.approach||0)),0));
    const seen=new Set(), tintChanged=new Set();
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i),alpha=color.getW(i);
      let onRamp=false;
      for(const b of paths.ramps) {
        const dx=x-b.x, dz=z-b.z, u=dx*b.c+dz*b.s, v=-dx*b.s+dz*b.c;
        if(Math.abs(u)<b.length/2-.0001 || Math.abs(u)>b.length/2+b.approach+.0001 || Math.abs(v)>b.width/2+.0001) continue;
        const lift=y-crossingHeight(b,u,v,terrain);
        const fieldToe=b===west && Math.abs(u-b.length/2-b.approach)<.0001;
        if(fieldToe) assert.ok(lift>0 && lift<.06,'only a shallow gravel layer covers the field toe');
        else assert.ok(Math.abs(lift)<.0001,'the ramp follows the walking surface');
        onRamp=true;
      }
      if(!onRamp) {
        const lift=y-terrain.height(x,z);
        const nearFieldToe=Math.hypot(x-joins[2][0],z-joins[2][1])<3;
        const maxLift=terrain===flatTerrain ? .13 : nearFieldToe ? .08 : .05;
        assert.ok(lift>0 && lift<maxLift);
      }
      assert.ok(normal.getY(i)>.9);
      assert.ok(!walls.contains(x,z));
      if(river.contains(x,z)) assert.ok(onRamp || (terrain===flatTerrain && (alpha===0 || getCrossingAt(bridges,x,z))),
        'only a bridge end can enter the mapped water');
      assert.ok(z<3 || z>136,'the entire middle of the field stays ordinary turf');
      if(z>0) assert.ok(pointInRing(x,z,field));
      const dx=x-centre.x, dz=z-centre.z;
      assert.ok(((dx*c+dz*s)/58)**2+((-dx*s+dz*c)/55)**2>1,'even the feather stays off the cricket oval');
      if(color.getX(i)!==summer[4*i] && alpha>.05) tintChanged.add(z>100?'veranda':'landing');
      for(let j=0;j<joins.length;j++) if(Math.hypot(x-joins[j][0],z-joins[j][1])<.001) {
        seen.add(j);
        assert.equal(alpha,1);
        assert.equal(color.getX(i),summer[4*i],'the gravel stays gravel in winter');
      }
    }
    assert.equal(seen.size,3);
    if(terrain===measured) {
      for(const [b,sign] of [[east,-1],[west,-1],[west,1]]) {
        const seam=sign*(b.length/2+b.approach);
        const along=i=>(position.getX(i)-b.x)*b.c+(position.getZ(i)-b.z)*b.s;
        const [x,z]=bridgePoint(b,seam,0);
        const shared=Array.from({length:position.count},(_,i)=>i).filter(i=>Math.abs(along(i)-seam)<.0001 &&
          Math.hypot(position.getX(i)-x,position.getZ(i)-z)<b.width/2+.0001);
        assert.equal(shared.length,7,'a single full-width row is shared at the landward end');
        const indices=geometry.index.array;
        for(const vertex of shared) {
          const neighbours=[];
          for(let i=0;i<indices.length;i+=3) {
            if(indices[i]===vertex || indices[i+1]===vertex || indices[i+2]===vertex)
              neighbours.push(along(indices[i]),along(indices[i+1]),along(indices[i+2]));
          }
          assert.ok(Math.min(...neighbours)<seam-.1 && Math.max(...neighbours)>seam+.1,
            'visible triangles meet both sides of every seam vertex');
        }
      }
    }
    assert.deepEqual(tintChanged,new Set(['landing','veranda']));
    paths.setSeason('summer');
    assert.deepEqual(color.array,summer);
  }
});

test('gravel clears the rendered terrain ridge at the School Field landing',()=>{
  const scene=new Scene(), bridges=getCrossings(world,measured);
  drawSchoolFieldPaths(scene,world,bridges,measured);
  const path=scene.children[0], ground=surveyGround(measured,[1,1,1],new MeshLambertMaterial(),0);
  const west=bridges.find(b=>b.roadId==='w49588154'), toe=west.length/2+west.approach;
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const along of [-.1,0,.1,.2,.3,.4,.5]) for(const across of [.25,.5,.75]) {
    const [x,z]=bridgePoint(west,toe+along,across);
    ray.ray.origin.set(x,10,z);
    const gravel=ray.intersectObject(path)[0], bank=ray.intersectObject(ground)[0];
    assert.ok(gravel && bank && gravel.point.y>bank.point.y+.002,
      `survey terrain breaks through the gravel at ${x}, ${z}`);
  }
});

test('the missing lawn covers the dry gap across the Spit and ends at the mapped grass and water',()=>{
  const ring=spitLawnRing(world), river=new Footprints(world.areas.filter(a=>a.k===4).map(a=>a.r.map(ringOf)));
  const neighbours=world.areas.filter(a=>['w849354985','w904311968','w904311969'].includes(a.id)).map(a=>ringOf(a.r[0]));
  assert.equal(spitLawnRing({areas:[]}),null);
  for(const p of [[-70.27,-33.43],[-71.99,-33.5],[-74.61,-34.23]]) assert.ok(pointInRing(...p,ring));
  let metres=0;
  for(let x=-86.12;x<-64;x+=.25) for(let z=-37.61;z<-23.5;z+=.25) {
    if(!pointInRing(x,z,ring)) continue;
    metres+=.25**2;
    assert.ok(!river.contains(x,z) && !neighbours.some(r=>pointInRing(x,z,r)));
  }
  assert.ok(metres>110 && metres<125);
  const grass=new FlatBuilder(measured);
  drawSpitLawn(grass,world,[1,1,1]);
  const mesh=grass.mesh(new MeshLambertMaterial(),0);
  assert.ok(mesh.geometry.attributes.position.count/3<350);
  // At walking height the base was visible through a split internal edge.
  const ray=new Raycaster(new Vector3(-62.3,3.61152,-28.05),new Vector3(-.88936,-.24449,-.38634).normalize());
  assert.ok(ray.intersectObject(mesh).length);
});

test('a map without the School Field or both crossings gains no disconnected path',()=>{
  const scene=new Scene(), bridges=getCrossings(world,flatTerrain);
  assert.equal(drawSchoolFieldPaths(scene,world,[],flatTerrain),null);
  assert.equal(drawSchoolFieldPaths(scene,{areas:[]},bridges,flatTerrain),null);
  assert.equal(scene.children.length,0);
});
