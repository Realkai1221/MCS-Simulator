import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const html = readFileSync(page, 'utf8');
const {imports} = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(specifier, context, next) {
  return next(imports[specifier] ? new URL(imports[specifier], page).href : specifier, context);
}});
const THREE = await import('three');
const {Footprints, propObstacles} = await import('../web/src/world-data.js');
const {buildStreetFurniture, streetFurnitureLayout, streetFurnitureObstacles} =
  await import('../web/src/street-furniture.js');
const world = JSON.parse(readFileSync(new URL('data/world.json', page), 'utf8'));

// Crossings are indexed into each mapped centre line. The St Clements zebra
// is the last point of one way and the first point of its neighbour.
const streetRecords = {
  w89477744: [6.5, [[1, 'zebra', false]]],
  w30450344: [6.5, [[2, 'signal', true]]],
  w30450429: [8.6, [[2, 'zebra', true], [4, 'zebra', true]]],
  w1210339812: [6.6, [[0, 'zebra', true]]],
  w1413919356: [6.6, [[1, 'zebra', true]]],
  w30450403: [6.4, [[3, 'unmarked', true]]],
  w89477757: [3.8, [[1, 'unmarked', true]]],
  w8125169: [4.5, [[3, 'unmarked', true]]],
};
const oldRoads = world.roads.map(({street, ...road}) => road);
const legacy = {...world, roads:oldRoads};
const district = {...world, roads:oldRoads.map(road => {
  if (!streetRecords[road.id]) return road;
  const [w,points] = streetRecords[road.id];
  return {...road, w, street:{
    crossings:points.map(([i, kind, tactile]) => ({i, kind, tactile})),
  }};
})};

function stopOffset(x, z) {
  for (let i = 0; i < world.furniture.length; i += 4) {
    const [type, px, pz] = world.furniture.slice(i, i+3);
    if (world.furnitureKinds[type] === 'busstop' && px === x && pz === z) return i;
  }
  assert.fail(`Expected the mapped stop at ${x}, ${z}`);
}
const stops = new Set([stopOffset(107.7,113.7), stopOffset(109.5,134.8)]);
const centers = [
  ['zebra',14.9,23.8], ['signal',84.1,82.9],
  ['zebra',108.1,44.2], ['zebra',103.8,-24.4],
];

test('only the two Iffley stops replace generic furniture, including on an older world', () => {
  for (const data of [legacy,district]) {
    const layout = streetFurnitureLayout(data);
    assert.deepEqual(layout.replaced, stops);
    const poles = layout.fixtures.filter(f => f.kind === 'stop');
    assert.equal(poles.length, 2);
    const shelters = layout.fixtures.filter(f => f.kind === 'shelter');
    assert.equal(shelters.length, 1);
    assert.ok(Math.hypot(shelters[0].x-109.5,shelters[0].z-134.8) < 6);
    for (const offset of stops) {
      const [,x,z] = world.furniture.slice(offset,offset+3);
      assert.ok(poles.some(f => Math.hypot(f.x-x,f.z-z) < 6));
    }
    assert.ok(!layout.replaced.has(stopOffset(14.6,-48)), 'The Plain retains its existing stop');
    if (data === legacy) assert.equal(layout.fixtures.length, 3);
  }
});

test('the four supported crossings keep their centres open and a shared OSM endpoint produces one set of poles', () => {
  const layout = streetFurnitureLayout(district);
  const poles = layout.fixtures.filter(f => f.kind === 'zebra' || f.kind === 'signal');
  const obstacles = new Footprints(streetFurnitureObstacles(layout));
  const bollards = layout.fixtures.filter(f => f.kind === 'bollard');
  assert.equal(bollards.length, 4);
  const singleWay = {...district, roads:district.roads.map(road =>
    road.id === 'w1413919356' ? {...road, street:undefined} : road)};
  const stClements = f => f.kind === 'zebra' && Math.hypot(f.x-103.8,f.z+24.4) < 13;
  assert.equal(poles.filter(stClements).length,streetFurnitureLayout(singleWay).fixtures.filter(stClements).length);
  for (const [kind,x,z] of centers) {
    assert.equal(poles.filter(f => f.kind === kind && Math.hypot(f.x-x,f.z-z) < 13).length, 2,
      `Expected a pair of ${kind} poles at ${x}, ${z}`);
    assert.ok(!obstacles.contains(x,z), 'The crossing centre is passable');
  }
  for (const fixture of layout.fixtures) {
    assert.ok([fixture.x,fixture.z,fixture.angle].every(Number.isFinite));
    assert.ok(fixture.source);
    assert.ok(obstacles.contains(fixture.x,fixture.z), 'A fixture blocks its physical base');
  }
  for (const f of poles) {
    assert.ok(centers.some(([kind,x,z]) => f.kind === kind && Math.hypot(f.x-x,f.z-z) < 13),
      'Unmarked crossings and the farther Cowley Road crossing retain their existing treatment');
  }
});

test('world collision keeps the poles solid and releases the old bus shelter footprints', () => {
  const layout = streetFurnitureLayout(district);
  const obstacles = new Footprints(propObstacles(district));
  const fixtures = new Footprints(streetFurnitureObstacles(layout));
  for (const f of layout.fixtures) {
    assert.ok(obstacles.contains(f.x,f.z), f.source);
    if (f.kind !== 'stop' && f.kind !== 'shelter') continue;
    // Local +X runs along the overhead flag, and +Z runs out under the canopy.
    const [u,v] = f.kind === 'stop' ? [.45,0] : [0,.85];
    const c = Math.cos(f.angle), s = Math.sin(f.angle);
    assert.ok(!obstacles.contains(f.x+u*c+v*s,f.z-u*s+v*c), 'The overhead sign and roof leave room below');
  }
  const shelter=layout.fixtures.find(f=>f.kind==='shelter');
  const at=(u,v)=>[shelter.x+u*Math.cos(shelter.angle)+v*Math.sin(shelter.angle),
    shelter.z-u*Math.sin(shelter.angle)+v*Math.cos(shelter.angle)];
  assert.ok(obstacles.contains(...at(1.34,.70)),'the end lightbox has a solid face');
  assert.ok(obstacles.contains(...at(-2.19,.04)),'the roadside bin has a solid base');
  assert.ok(!obstacles.contains(...at(.45,.79)),'the boarding area remains open');
  for (const offset of stops) {
    const [,x,z,angle] = world.furniture.slice(offset,offset+4);
    // Both points were inside the generic 3.5 m long shelter. The stop flag
    // has a narrow post, and the school-side shelter has a separate back.
    const ends = [-1.45,1.45].map(u => [x+u*Math.cos(angle),z-u*Math.sin(angle)]);
    assert.ok(ends.some(([px,pz]) => !fixtures.contains(px,pz) && !obstacles.contains(px,pz)));
  }
});

test('the beacons clear the separate mapped footways beside the Cowley Road and St Clements zebras', () => {
  const layout = streetFurnitureLayout(district);
  for (const [source,way] of [
    ['OCC 54679','w1317622808'], ['OCC 54680','w1280591121'],
    ['OCC 54678','w1154991958'], ['OCC 65094','w1264212098'],
  ]) {
    const {x,z} = layout.fixtures.find(f => f.source === source);
    const {p} = district.roads.find(road => road.id === way);
    const base = new THREE.Vector3(x,0,z);
    for (let i=2; i<p.length; i+=2) {
      const segment = new THREE.Line3(new THREE.Vector3(p[i-2],0,p[i-1]), new THREE.Vector3(p[i],0,p[i+1]));
      const closest = segment.closestPointToPoint(base,true,new THREE.Vector3());
      assert.ok(base.distanceTo(closest) > .72, source+' must clear the walking line');
    }
  }
});

test('the visible fixtures share a batch and follow the terrain datum', () => {
  const layout = streetFurnitureLayout(district);
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  const build = offset => buildStreetFurniture(layout,{height:(x,z) => offset+.01*x-.02*z},material);
  const base = build(0), raised = build(3);
  assert.ok(base.isMesh && !base.children.length);
  const p = base.geometry.getAttribute('position'), q = raised.geometry.getAttribute('position');
  assert.ok(p.count > 0 && p.count === q.count);
  for (let i=0; i<p.count; i++) {
    assert.equal(q.getX(i),p.getX(i));
    assert.equal(q.getZ(i),p.getZ(i));
    assert.ok(Math.abs(q.getY(i)-p.getY(i)-3) < .001);
  }
  assert.equal(buildStreetFurniture({fixtures:[],replaced:new Set()},{height:() => 0},material), null);
});
