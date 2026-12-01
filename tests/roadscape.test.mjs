import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const imports=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(id,context,next) {
  return next(imports[id]?new URL(imports[id],page).href:id,context);
}});
const THREE=await import('three');
const {streetRoute,buildRoadscape}=await import('../web/src/roadscape.js');
const {FlatBuilder,ringOf}=await import('../web/src/geom.js');
const {decodeTerrain,flatTerrain}=await import('../web/src/terrain.js');
const {createGroundIndex}=await import('../web/src/walkable-ground.js');
const {drawBigSchoolForecourt}=await import('../web/src/big-school-forecourt.js');
const {drawIffleyStreetSigns}=await import('../web/src/iffley-street-signs.js');
const {makeArt}=await import('../web/src/world-art.js');
const {Footprints}=await import('../web/src/world-data.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const byId=id=>data.roads.find(r=>r.id===id);

function draw(roads,mapFeatures,terrain=flatTerrain,indexPaving) {
  const builders=new Map();
  const layer=id=>{
    if(!builders.has(id)) builders.set(id,new FlatBuilder());
    return builders.get(id);
  };
  return {kerbs:buildRoadscape(layer,{names:data.names,roads,mapFeatures},terrain,new THREE.MeshLambertMaterial(),indexPaving),layer};
}

test('continuous offsets share one corner before and after a road bends',()=>{
  const line=streetRoute([[0,0],[0,10],[0,10],[10,10]]);
  assert.deepEqual(line.stations,[0,10,20]);
  assert.deepEqual(line.at(10,1),[1,9]);
  assert.deepEqual(line.at(10,-1),[-1,11]);
  assert.ok(line.at(10-.0001,1).every((v,i)=>Math.abs(v-line.at(10+.0001,1)[i])<.001));
});

test('the public direction board faces approaching traffic and the nameplate fits on the low wall',()=>{
  const scene=new THREE.Scene(),art=makeArt(scene);
  assert.deepEqual(drawIffleyStreetSigns(scene,art,{roads:[]},flatTerrain),[]);
  const feet=new Footprints(drawIffleyStreetSigns(scene,art,data,flatTerrain));
  art.finish(); scene.updateMatrixWorld(true);
  const boards=scene.getObjectByName('The Plain direction sign and Iffley Road nameplate');
  function readFrom(eye,target) {
    const from=new THREE.Vector3(...eye),dir=new THREE.Vector3(...target).sub(from).normalize();
    return new THREE.Raycaster(from,dir).intersectObject(boards)[0];
  }
  const positions=boards.geometry.attributes.position;
  const centre=(a,b)=>[0,1,2].map(axis=>(positions.array[a*3+axis]+positions.array[b*3+axis])/2);
  const board=centre(0,2),plate=centre(6,8);
  assert.ok(readFrom([74,2.05,75],board));
  assert.ok(readFrom([56,1.7,44],plate));
  assert.ok(plate[1]>.25 && plate[1]+.275/2<.6);
  assert.ok(feet.contains(board[0]-.077*Math.sin(.59),board[2]-.077*Math.cos(.59)));
  const path=streetRoute(ringOf(byId('w1154991959').p));
  for(let s=63;s<70;s+=.25) assert.equal(feet.contains(...path.at(s)),false);
});

// Look for painted triangles in plan view, at their actual world positions.
function painted(positions,[x,z]) {
  const cross=(ax,az,bx,bz)=>(bx-ax)*(z-az)-(bz-az)*(x-ax);
  for(let i=0;i<positions.length;i+=9) {
    const [ax,,az,bx,,bz,cx,,cz]=positions.slice(i,i+9);
    if((bx-ax)*(cz-az)===(bz-az)*(cx-ax)) continue;
    const edges=[cross(ax,az,bx,bz),cross(bx,bz,cx,cz),cross(cx,cz,ax,az)];
    if(edges.every(e=>e<=1e-7)||edges.every(e=>e>=-1e-7)) return true;
  }
  return false;
}

test('Cowley Place zebra stripes alternate across the actual crossing; Iffley has studs and tactile paving',()=>{
  const cowley=byId('w89477744'), iffley=byId('w30450344');
  assert.equal(cowley.w,6.5);
  assert.deepEqual([iffley.w,iffley.street.leftCycle,iffley.street.rightCycle],[6.5,1.2,1.2]);
  for(const [road,kind] of [[cowley,'zebra'],[iffley,'signal']]) {
    const crossing=road.street.crossings[0];
    assert.equal(crossing.kind,kind);
    const line=streetRoute(ringOf(road.p)), i=crossing.i;
    const [x,z]=line.p[i], [a,b]=line.edges[i], n=Math.hypot(a,b);
    const sample=(across,along=0)=>[x+(a*across-b*along)/n,z+(b*across+a*along)/n];
    const positions=draw([road]).layer('mark').p;
    if(kind==='zebra') {
      for(let across=-2.8;across<3;across+=1) {
        assert.ok(painted(positions,sample(across)));
        assert.ok(!painted(positions,sample(across+.5)));
      }
      assert.ok(!painted(positions,line.at(65)));
    } else {
      assert.ok(!painted(positions,sample(0)));
      assert.ok(painted(positions,sample(-3.1,1.4)));
      const pads=draw([road]).kerbs.getObjectByName('Iffley Road blister paving');
      assert.ok(painted(pads.geometry.attributes.position.array,sample(3.7)));
    }
  }
});

test('street kerbs share a single finite mesh and leave the school entrance open',()=>{
  const {kerbs}=draw(data.roads), positions=kerbs.geometry.getAttribute('position');
  assert.equal(kerbs.name,'Oxford street kerbs');
  assert.ok(positions.count/3<11000);
  assert.ok(positions.array.every(Number.isFinite));
  assert.ok(kerbs.geometry.getAttribute('normal').array.every(Number.isFinite));
  const kerbNear=(x,z,radius)=>{
    for(let i=0;i<positions.count;i++) if(Math.hypot(positions.getX(i)-x,positions.getZ(i)-z)<radius) return true;
    return false;
  };
  assert.ok(!kerbNear(-18.88,143.38,4.25));
  const cowley=streetRoute(ringOf(byId('w89477744').p));
  const [x,z]=cowley.at(65,3.25);
  assert.ok(kerbNear(x,z,1));
});

test('the circulatory carriageway stays open; only the incoming arm receives a give-way line',()=>{
  const drawn=draw(data.roads.filter(r=>r.street));
  const p=drawn.layer('mark').p;
  for(const id of ['w8125169','w90494077']) {
    const road=byId(id), r=streetRoute(ringOf(road.p));
    const end=r.p.at(-1), touchesEnd=data.roads.find(q=>q.street?.roundabout&&ringOf(q.p).some(v=>v[0]===end[0]&&v[1]===end[1]));
    if(touchesEnd) {
      const s=r.length-touchesEnd.w/2-.7;
      assert.ok(painted(p,r.at(s,-road.w/2+.42)));
    } else {
      assert.ok(!painted(p,r.at(3.4,0)));
    }
  }
  const bridges=data.roads.filter(r=>r.bridge);
  assert.ok(bridges.length>0);
  const {kerbs,layer}=draw(bridges);
  assert.equal(kerbs,null);
  for(const name of ['road','mark','pave','path']) assert.equal(layer(name).p.length,0);
});

test('frontage flags meet both schools, follow the terrain and lower to the zebra',()=>{
  const road=byId('w89477744'), line=streetRoute(ringOf(road.p)), zebra=line.stations[1];
  const meta=JSON.parse(readFileSync(new URL('data/oxford-terrain.json',page)));
  const bytes=readFileSync(new URL('data/'+meta.file,page));
  const measured=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  for(const terrain of [flatTerrain,measured]) {
    const {kerbs}=draw(data.roads,data.mapFeatures,terrain);
    const mesh=kerbs.getObjectByName('Cowley Place frontage flags'), ray=new THREE.Raycaster();
    assert.ok(mesh && mesh.geometry.index.count/3<2400);
    assert.ok(mesh.renderOrder>-94 && mesh.renderOrder<-93,'carriageway and crossing markings draw above the flags');
    const height=([x,z])=>{
      ray.set(new THREE.Vector3(x,24,z),new THREE.Vector3(0,-1,0));
      return ray.intersectObject(mesh)[0]?.point.y;
    };
    for(let s=.4;s<=53;s+=.61) {
      for(const offset of [-5.2,-4.3,-3.53,3.53,4.3,5.2]) {
        const p=line.at(s,offset), rise=height(p)-terrain.height(...p);
        assert.ok(rise>.02 && rise<.20,'graded flags cover the whole public strip');
      }
      assert.equal(height(line.at(s,0)),undefined,'asphalt stays exposed');
    }
    for(const sign of [-1,1]) {
      const atKerb=s=>line.at(s,sign*3.46);
      const lift=p=>height(p)-terrain.height(...p);
      assert.ok(lift(atKerb(zebra))<.085 && lift(atKerb(zebra+4))>.14,'kerb and flags drop at the crossing');
      assert.equal(height(line.at(80,sign*4.3)),undefined,'finish stays local to the two frontages');
    }
    for(const t of [.1,.45,.85]) {
      const p=[16.6-13.3*t+.08,10.5+13.3*t+.08];
      assert.ok(Math.abs(height(p)-terrain.height(...p)-.052)<.02,'cut flags meet the Junior School elevation');
    }
    const court=drawBigSchoolForecourt(new THREE.Scene(),data,terrain);
    const z=60.15, slope=(-8.1+2.7)/(113.8-57.4), x=-2.7+slope*(z-57.4)+5.45*Math.hypot(1,slope);
    assert.ok(Math.abs(height([x,z])-court.heightAt(x,z))<.04,'street flags meet the existing forecourt grade');
  }
});

test('adding the flags preserves paint, mapped paths and the kerbs on other roads',()=>{
  const old=draw(data.roads), current=draw(data.roads,data.mapFeatures);
  for(const name of ['mark','road','path']) assert.deepEqual(current.layer(name).p,old.layer(name).p);
  const others=data.roads.filter(r=>r.id!=='w89477744');
  const a=draw(others),b=draw(others,data.mapFeatures);
  assert.deepEqual(b.kerbs.geometry.attributes.position.array,a.kerbs.geometry.attributes.position.array);
  assert.deepEqual(b.layer('pave').p,a.layer('pave').p);
  assert.deepEqual(b.kerbs.children.map(m=>m.name),a.kerbs.children.map(m=>m.name));
});

test('Cowley Place changes from flags to a graded asphalt footway on each side of the straight',()=>{
  const road=byId('w89477744'), route=streetRoute(ringOf(road.p));
  const meta=JSON.parse(readFileSync(new URL('data/oxford-terrain.json',page)));
  const bytes=readFileSync(new URL('data/'+meta.file,page));
  const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const ground=createGroundIndex();
  const {kerbs,layer}=draw([road],data.mapFeatures,terrain,ground.indexFace);
  const flags=kerbs.getObjectByName('Cowley Place frontage flags');
  const asphalt=kerbs.getObjectByName('Cowley Place asphalt footways');
  const paint=layer('mark').p, ray=new THREE.Raycaster();
  const height=(mesh,p)=>{
    ray.set(new THREE.Vector3(p[0],24,p[1]),new THREE.Vector3(0,-1,0));
    return ray.intersectObject(mesh)[0]?.point.y;
  };
  assert.equal(asphalt.material.customProgramCacheKey(),'oxford-ground-road');
  assert.ok(asphalt.geometry.getAttribute('position').count/3<2000);
  for(const sign of [-1,1]) {
    let last;
    for(let s=50;s<123;s+=.37) {
      const p=route.at(s,sign*4.3), a=height(asphalt,p), f=height(flags,p);
      assert.ok(Number.isFinite(a??f),'no holes at the material transition');
      assert.equal(a!==undefined && f!==undefined,false,'the two finishes do not overlap');
      const y=ground.heightAt(...p);
      assert.ok(Math.abs(y-(a??f))<.001);
      if(last!==undefined) assert.ok(Math.abs(y-last)<.07);
      last=y;
    }
    const near=route.at(84,sign*3.5),far=route.at(84,sign*5.4);
    assert.ok(height(asphalt,near)-terrain.height(...near)>height(asphalt,far)-terrain.height(...far)+.06);
    assert.equal(height(asphalt,route.at(84,0)),undefined);
    const first=sign>0?43:39;
    assert.ok(painted(paint,route.at(first+16.65,sign*1.4)));
    assert.ok(!painted(paint,route.at(first+17.35,sign*1.4)),'gaps between bay dashes');
    assert.ok(!painted(paint,route.at(130,sign*1.4)),'bay paint ends before the bend');
  }
});

test('both Iffley Road footways follow their mapped lines and lower at the signals',()=>{
  const road=byId('w30450344'), route=streetRoute(ringOf(road.p));
  const meta=JSON.parse(readFileSync(new URL('data/oxford-terrain.json',page)));
  const bytes=readFileSync(new URL('data/'+meta.file,page));
  const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const ground=createGroundIndex(),{kerbs,layer}=draw(data.roads,data.mapFeatures,terrain,ground.indexFace);
  const mesh=kerbs.getObjectByName('Iffley Road asphalt footways');
  assert.ok(mesh && mesh.geometry.attributes.position.count/3<4200);
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  for(const [x,z] of [[51.151,37.720],[50.469,35.566],[51.015,34.857]]) {
    ray.set(new THREE.Vector3(x,20,z),down);
    const hit=ray.intersectObject(mesh)[0];
    assert.ok(hit && Math.abs(hit.point.y-ground.heightAt(x,z))<.002,'asphalt across the Big School splay');
  }
  for(const [x,z] of [[53.079,44.953],[53.332,44.797],[68.506,70.592],[66.191,67.293]]) {
    ray.set(new THREE.Vector3(x,20,z),down);
    assert.ok(ray.intersectObject(mesh).length,'the asphalt reaches the Science plinth and grass bank');
  }
  const get=(s,d)=>{
    const [x,z]=route.at(s,d);
    ray.set(new THREE.Vector3(x,20,z),down);
    return ray.intersectObject(mesh)[0]?.point.y;
  };
  for(const sign of [-1,1]) {
    for(let s=.8;s<route.length;s+=1.39) {
      for(const depth of [3.51,4.9,5.34]) {
        const p=route.at(s,sign*depth),h=get(s,sign*depth);
        assert.ok(Number.isFinite(h),'continuous kerb-to-footway surface');
        assert.ok(Math.abs(h-ground.heightAt(...p))<.002,'visible and playable tarmac agree');
      }
      assert.equal(get(s,0),undefined,'road is clear of pavement');
    }
    const crossing=route.stations[2],depth=3.5*sign;
    const rise=s=>get(s,depth)-terrain.height(...route.at(s,depth));
    assert.ok(rise(crossing)<.081 && rise(crossing+5)>.13);
    assert.ok(Number.isFinite(get(crossing,sign*6.0)),'walk spans the mapped pavement behind the signals');
  }
  // The separate mapped path continues down Iffley Road past this project.
  const tail=ringOf(byId('w1393886709').p);
  assert.ok(painted(layer('path').p,tail.at(-2)));
  assert.ok(!painted(layer('path').p,tail[2]),'no pale sidewalk over the new blacktop');
});

test('Iffley Road has yellow bus cages, cycle lanes and a clear central carriageway',()=>{
  const road=byId('w30450344'),route=streetRoute(ringOf(road.p));
  const paint=draw([road]).layer('mark').p;
  for(const [s,sign] of [[94.4,1],[113.4,-1]]) {
    assert.ok(painted(paint,route.at(s,sign*(road.w/2-.16))),'wide yellow line');
    assert.ok(painted(paint,route.at(s-11.7,sign*(road.w/2-2.38))),'bus bay dash');
    assert.ok(!painted(paint,route.at(s-10.0,sign*(road.w/2-2.38))),'gap in the dashed border');
    assert.ok(!painted(paint,route.at(s+7,sign*(road.w/2-1.2))),'cycle lane breaks at the stop');
  }
  assert.ok(!painted(paint,route.at(153,0)),'the photograph shows an unmarked centre');
  assert.ok(painted(paint,route.at(151,-road.w/2+.32)),'double yellows pick up after the bus stop');
});
