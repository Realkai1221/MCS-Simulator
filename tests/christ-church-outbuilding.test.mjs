import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const {imports} = JSON.parse(readFileSync(page, 'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(specifier, context, next) {
  return next(imports[specifier] ? new URL(imports[specifier], page).href : specifier, context);
}});
const THREE = await import('three');
const {makeArt} = await import('../web/src/world-art.js');
const {drawChristChurchOutbuilding} = await import('../web/src/christ-church-outbuilding.js');
const {buildings} = JSON.parse(readFileSync(new URL('data/world.json', page)));
const record = buildings.find(b => b.id === 'w130879251');

test('courtside roof has two parallel surveyed ridges and a continuous low valley', () => {
  const group = new THREE.Group(), art = makeArt(group);
  assert.equal(drawChristChurchOutbuilding(art, buildings.find(b => b.id === 'w130879257')), false);
  assert.equal(drawChristChurchOutbuilding(art, record), true);
  art.finish();
  group.updateMatrixWorld(true);
  const down = new THREE.Vector3(0,-1,0);
  function trace(x,z) {
    return new THREE.Raycaster(new THREE.Vector3(x,15,z),down).intersectObjects(group.children)[0];
  }

  // 1 m last-return DSM minus the bundled building foundation of 57.257 m ODN.
  for (const [x,z,measured] of [[-85.56,308.51,5.99],[-83.77,311.64,4.42],[-82.06,314.46,5.99],
      [-89.90,311.18,5.96],[-88.03,314.26,4.43],[-86.32,317.08,5.85],[-84.38,318.35,4.83]]) {
    const height = trace(x,z)?.point.y;
    assert.ok(Math.abs(height-measured)<.37, `Roof at ${x}, ${z} is ${height} m; survey ${measured} m`);
  }

  // The bright pair on the photograph's outward-facing roof must actually be
  // exposed above the tiles, including at the longer end of the building.
  for (const [x,z] of [[-82.85,317.28],[-85.42,318.87]]) {
    assert.equal(trace(x,z)?.object.name,'Campus glass surfaces');
  }
  // Trace parallel to the ridge, halfway between two tile courses and clear
  // of the ridge cap or lights. The curved rolls have shallow physical relief.
  const s=.162, strip=[];
  for(let i=0;i<=36;i++) {
    const t=.10+i*.0008;
    const x=(1-t)*(-84.9+7.4*s)+t*(-95.8+7.5*s);
    const z=(1-t)*(304+12.2*s)+t*(310.7+12.2*s);
    strip.push(trace(x,z).point.y);
  }
  const relief=Math.max(...strip)-Math.min(...strip);
  assert.ok(relief>.018&&relief<.035,`Tile roll relief was ${relief} m`);
  for (const [x,z] of [[-85,302],[-76,316],[-97,311],[-88,325]]) assert.equal(trace(x,z),undefined);
});

test('reversing or rotating the exported way preserves the placement of the ridges and entrance', () => {
  const {r:[ring]} = record;
  function geometryFor(flat) {
    const pieces = [];
    const capture = (...args) => pieces.push(args);
    assert.equal(drawChristChurchOutbuilding({surface:capture,beam:capture},{...record,r:[flat]}),true);
    return pieces;
  }
  const points = Array.from({length:4},(_,i) => ring.slice(2*i,2*i+2));
  const shifted = [...points.slice(2),...points.slice(0,2)];
  const expected = geometryFor(ring);
  assert.deepEqual(geometryFor(shifted.flat()),expected);
  assert.deepEqual(geometryFor([...shifted].reverse().flat()),expected);
  assert.deepEqual(geometryFor([...shifted,shifted[0]].flat()),expected);
});
