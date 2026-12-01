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
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const byId=id=>data.roads.find(r=>r.id===id);

function draw(roads) {
  const builders=new Map();
  const layer=id=>{
    if(!builders.has(id)) builders.set(id,new FlatBuilder());
    return builders.get(id);
  };
  return {kerbs:buildRoadscape(layer,{names:data.names,roads},{height:()=>0},new THREE.MeshLambertMaterial()),layer};
}

test('continuous offsets share one corner before and after a road bends',()=>{
  const line=streetRoute([[0,0],[0,10],[0,10],[10,10]]);
  assert.deepEqual(line.stations,[0,10,20]);
  assert.deepEqual(line.at(10,1),[1,9]);
  assert.deepEqual(line.at(10,-1),[-1,11]);
  assert.ok(line.at(10-.0001,1).every((v,i)=>Math.abs(v-line.at(10+.0001,1)[i])<.001));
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
      assert.ok(painted(positions,sample(3.7)));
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
