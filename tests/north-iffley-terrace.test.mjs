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
const {makeArt} = await import('../web/src/world-art.js');
const {NORTH_IFFLEY_TERRACE_ID, drawNorthIffleyTerrace} = await import('../web/src/north-iffley-terrace.js');
const {buildings} = JSON.parse(readFileSync(new URL('data/world.json', page), 'utf8'));
const terrace = buildings.find(b => b.id === 'w1017858446');
const neighbour = buildings.find(b => b.id === 'w518868514');
const group = new THREE.Group();
const art = makeArt(group);
const handled = drawNorthIffleyTerrace(art, terrace);
art.finish();
group.updateMatrixWorld(true);

// The mapped pavement edge runs from the Plain towards No. 17. v increases into the houses.
const origin = new THREE.Vector3(76.9, 0, 58.2);
const along = new THREE.Vector3(99 - origin.x, 0, 95.5 - origin.z).normalize();
const inward = new THREE.Vector3(along.z, 0, -along.x);
const down = new THREE.Vector3(0, -1, 0);
function point(u, y, v) {
  const p = origin.clone().addScaledVector(along, u).addScaledVector(inward, v);
  p.y = y;
  return p;
}
function heightAt(u, v) {
  return new THREE.Raycaster(point(u, 24, v), down).intersectObjects(group.children, false)[0]?.point.y;
}

test('only the mapped eight-house Iffley Road terrace is handled', () => {
  assert.equal(NORTH_IFFLEY_TERRACE_ID, terrace.id);
  assert.equal(handled, true);
  const other = new THREE.Group();
  const otherArt = makeArt(other);
  assert.equal(drawNorthIffleyTerrace(otherArt, neighbour), false);
  otherArt.finish();
  assert.equal(other.children.length, 0);
});

test('the ridge steps down between Nos. 7 and 9 and follows the surveyed heights of all eight houses', () => {
  // Environment Agency 1 m last-return DSM, relative to the 59.63 m ODN game foundation.
  const survey = [[3, 5.3, 12.75], [8, 6.2, 12.35], [14, 6.2, 12.95], [19, 6.2, 13],
    [24, 6.1, 10.3], [29, 6.1, 10.95], [35.5, 6.1, 10.95], [40.5, 6.1, 10.9]];
  const heights = survey.map(([u, v, expected], i) => {
    const actual = heightAt(u, v);
    assert.ok(Math.abs(actual - expected) < .95, `No. ${i * 2 + 1} ridge is ${actual}, survey gives ${expected} m`);
    return actual;
  });
  assert.ok(heights[3] - heights[4] > 1.7, 'Distinct roof step between the two ranges');
});

test('rear extensions fill their footprint and leave the mapped recesses open', () => {
  for (const [u, v] of [[12, 12], [20, 12], [29, 16], [36.5, 16], [39.5, 13]]) {
    assert.ok(heightAt(u, v) > 1.5, `Missing rear wing at ${u}, ${v}`);
  }
  for (const [u, v] of [[6, 12], [15, 13], [26, 15], [32, 16], [42.5, 14]]) {
    assert.ok((heightAt(u, v) ?? 0) < 1.5, `Rear recess closed at ${u}, ${v}`);
  }
  for (let u = 1; u < 43; u += .8) {
    assert.ok((heightAt(u, -.35) ?? 0) < 1.5, `Upper façade extends onto the pavement at ${u} m`);
  }
});

function seesGlass(house, levels) {
  for (const y of levels) {
    for (let offset = .4; offset < 5.2; offset += .32) {
      const start = point(5.42 * house + offset, y, -4);
      const front = new THREE.Raycaster(start, inward, 0, 7).intersectObjects(group.children, false)[0];
      if (front?.object.name.includes('glass')) return true;
    }
  }
  return false;
}
test('each of the eight houses has exposed street-facing glazing on both main storeys', () => {
  for (let i = 0; i < 8; i++) {
    assert.ok(seesGlass(i, [2.75, 2.15, 3.45, 1.65]), `No. ${2 * i + 1} ground floor`);
    assert.ok(seesGlass(i, [5.7, 5, 6.4, 4.65]), `No. ${2 * i + 1} first floor`);
  }
});

test('Nos. 3 and 5 have the shared entrance and the roof openings in the measured street elevation', () => {
  const frontAt = (u, y) => new THREE.Raycaster(point(u,y,-2), inward, 0, 6)
    .intersectObjects(group.children, false)[0]?.object.name;
  assert.match(frontAt(6.27, 3.42), /glass/, 'No. 3 sash at the left of the bay');
  assert.match(frontAt(11.66, 2.74), /timber/, 'Shared raised door at No. 5');
  for (const u of [11.68, 14.36]) {
    const hit = new THREE.Raycaster(point(u,18,2.85), down)
      .intersectObjects(group.children, false)[0];
    assert.match(hit?.object.name, /glass/, 'No. 5 has two flush windows in the front roof slope');
  }
  assert.match(frontAt(30.61, 8.21), /glass/, 'Upper sash of the three-storey red-brick bay at No. 11');
});
