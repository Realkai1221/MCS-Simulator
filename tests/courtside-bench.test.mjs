import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,ctx,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,ctx);
}});
const {Raycaster,Scene,Vector3}=await import('three');
const {drawCourtsideBench}=await import('../web/src/courtside-bench.js');
const {ringOf}=await import('../web/src/geom.js');
const {decodeTerrain,flatTerrain}=await import('../web/src/terrain.js');
const {createWorld}=await import('../web/src/world.js');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints,propObstacles}=await import('../web/src/world-data.js');
const read=name=>readFileSync(new URL('../web/data/'+name,import.meta.url));
const data=JSON.parse(read('world.json')), meta=JSON.parse(read('oxford-terrain.json')), bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

function checkGatesAndSeating(ground) {
  const scene=new Scene(), art=makeArt(scene);
  const shapes=drawCourtsideBench(scene,art,data,ground);
  art.finish(); scene.updateMatrixWorld(true);
  const walls=new Footprints(shapes);
  const mesh=scene.getObjectByName('Milham Ford courtside weldmesh');
  const p=mesh.geometry.getAttribute('position'), uv=mesh.geometry.getAttribute('uv');
  const spectatorPanels=8, sidelineBays=10, panelsPerSide=sidelineBays+2, gateBays=[2,7];
  assert.equal(p.count,(spectatorPanels+2*panelsPerSide)*6);
  assert.equal(mesh.material.forceSinglePass,true);
  assert.equal(scene.children.length,3,'all rigid parts join two standard scene batches');
  for(let i=0;i<p.count;i+=6) {
    assert.equal(uv.getY(i),uv.getY(i+1),'square weldmesh');
    const offset=i/6-spectatorPanels, sideline=offset>=0;
    const gate=sideline ? gateBays[Math.floor(offset/panelsPerSide)] : -1;
    const overhead=sideline && offset%panelsPerSide===gate, leaf=sideline && offset%panelsPerSide===gate+1;
    const top=sideline ? 3.12 : 1.62, bottom=overhead ? 2.30 : .14;
    if(!leaf) for(const [j,height] of [[0,bottom],[1,bottom],[2,top],[5,top]]) {
      const x=p.getX(i+j), z=p.getZ(i+j);
      assert.ok(Math.abs(p.getY(i+j)-ground.height(x,z)-height)<.001);
    }
    const x=(p.getX(i)+p.getX(i+1))/2, z=(p.getZ(i)+p.getZ(i+1))/2;
    assert.equal(walls.contains(x,z),!overhead,'only overhead mesh has a passable midpoint');
  }

  // Recover the local axes from the visible inner posts of the two wings.
  const dx=p.getX(24)-p.getX(0), dz=p.getZ(24)-p.getZ(0), gap=Math.hypot(dx,dz);
  const c=dx/gap,s=dz/gap, x0=(p.getX(24)+p.getX(0))/2,z0=(p.getZ(24)+p.getZ(0))/2;
  const at=(u,v)=>[x0+u*c-v*s,z0+u*s+v*c];
  assert.ok(walls.contains(...at(0,.47)),'seat');
  for(const u of [-11,-2.29,2.29,11]) {
    for(let v=-1;v<=2;v+=.20) for(const edge of [-.32,.32]) {
      assert.equal(walls.contains(...at(u+edge,v)),false,'avatar width fits gaps and both ends');
    }
  }
  for(let u=-11;u<=11;u+=.25) {
    assert.equal(walls.contains(...at(u,-1)),false,'continuous path behind the wings');
    assert.equal(walls.contains(...at(u,1.7)),false,'continuous path in front');
  }
  const scenery=new Footprints([...data.buildings.map(b=>b.r.map(ringOf)),...propObstacles(data)]);
  const venue=data.mapFeatures.find(f=>f.id==='milham-ford');
  const markedCourts=data.areas.filter(a=>venue.courtIds.includes(a.id));
  assert.equal(markedCourts.length,6);
  const uOf=([x,z])=>(x-x0)*c+(z-z0)*s, vOf=([x,z])=>-(x-x0)*s+(z-z0)*c;
  const doubles=markedCourts.flatMap(row=>ringOf(row.r[0]));
  const baseline=Math.min(...doubles.map(vOf)), sidelines=doubles.map(uOf);
  const minU=Math.min(...sidelines),maxU=Math.max(...sidelines);
  for(const [footprint] of shapes) for(const point of footprint) {
    assert.equal(scenery.contains(...point),false,'screen and seat clear buildings, tree trunks and furniture');
    if(uOf(point)>minU && uOf(point)<maxU)
      assert.ok(baseline-vOf(point)>7.4,'the spectator bay leaves a clear baseline run-off');
    else assert.ok(uOf(point)<minU-2 || uOf(point)>maxU+2,'outer doubles sidelines have a clear run-off');
  }
  const world=createWorld(new Scene(),data,{terrain:ground,quality:'low'});
  const rigid=scene.getObjectByName('Campus box-plain');
  for(const wing of [0,1]) {
    const first=(spectatorPanels+wing*panelsPerSide)*6, last=first+(panelsPerSide-1)*6+1;
    const start=[p.getX(first),p.getZ(first)], end=[p.getX(last),p.getZ(last)];
    assert.ok(Math.hypot(end[0]-start[0],end[1]-start[1])>28,'a substantial courtside screen');
    assert.ok(Math.abs(uOf(start)-uOf(end))<.001,'runs parallel to play');
    for(const v of [vOf(start)-1.5,vOf(end)+1.5]) for(const offset of [-1,0,1])
      assert.equal(walls.contains(...at(uOf(start)+offset,v)),false,'open walking approach at each end');

    const gate=first+gateBays[wing]*6, gateU=uOf(start), inward=wing===0 ? 1 : -1;
    const hingeV=vOf(start)+(vOf(end)-vOf(start))*gateBays[wing]/sidelineBays;
    const gateV=i=>vOf([p.getX(i),p.getZ(i)]), gateOutset=i=>-inward*(uOf([p.getX(i),p.getZ(i)])-gateU);
    assert.ok(Math.abs(gateV(gate)-hingeV)<.001 && Math.abs(gateV(gate+1)-hingeV-1.80)<.001);
    const leaf=gate+6, leafTip=leaf+1, hingeGrade=ground.height(...at(gateU,hingeV));
    assert.ok(gateOutset(leaf)>0 && gateOutset(leaf)<.15 && gateOutset(leafTip)>.48 && gateOutset(leafTip)<.65,
      'the leaf angles out of the court');
    assert.ok(gateV(leafTip)<hingeV-1.45 && gateV(leafTip)>hingeV-1.70,'leaf folds back toward the preceding bay');
    for(const j of [0,1,2,5]) assert.ok(Math.abs(p.getY(leaf+j)-hingeGrade-(j<2 ? .20 : 2.04))<.001,
      'the fixed-open leaf stays level in its frame');
    for(let step=0;step<=10;step++) {
      const t=step/10, x=(1-t)*p.getX(leaf)+t*p.getX(leafTip), z=(1-t)*p.getZ(leaf)+t*p.getZ(leafTip);
      assert.ok(walls.contains(x,z) && !scenery.contains(x,z),'the open leaf matches its collider and clears existing scenery');
    }

    function castAcross(v,height,objects) {
      const [x,z]=at(gateU-inward*1.3,v), [gx,gz]=at(gateU,v);
      const ray=new Raycaster(new Vector3(x,ground.height(gx,gz)+height,z),new Vector3(inward*c,0,inward*s),0,2.6);
      return ray.intersectObjects(objects);
    }
    for(const jamb of [hingeV,hingeV+1.8]) {
      assert.ok(world.collides(...at(gateU,jamb),0));
      for(const h of [.24,1.53,2.85]) assert.ok(castAcross(jamb,h,[rigid]).some(hit=>
        Math.abs(uOf([hit.point.x,hit.point.z])-gateU)<.09),'both jambs have a visible upright from foot to header');
    }
    for(const v of [hingeV-.5,hingeV+2.15]) {
      assert.ok(world.collides(...at(gateU,v),0) && castAcross(v,1.55,[mesh]).length,'neighbouring panels remain solid');
    }
    for(const along of [.51,.90,1.29]) {
      const v=hingeV+along;
      for(const h of [.52,1.65,2.22]) assert.equal(castAcross(v,h,[rigid,mesh]).length,0,'clear to above head height');
      assert.ok(castAcross(v,2.65,[mesh]).length,'weldmesh spans the opening above the header');
      for(let across=-1.2;across<=1.2;across+=.08)
        assert.equal(world.collides(...at(gateU+across,v),.32),false,'a full-radius player crosses on three parallel lines');
    }
  }
}

for(const [name,ground] of [['measured',terrain],['flat',flatTerrain]])
  test(`sideline gates, spectator seating and all six run-offs on ${name} terrain`,()=>checkGatesAndSeating(ground));
