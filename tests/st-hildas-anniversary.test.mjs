import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const {imports} = JSON.parse(readFileSync(page, 'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({ resolve(specifier, context, next) {
  return next(imports[specifier] ? new URL(imports[specifier], page).href : specifier, context);
} });

const THREE = await import('three');
const { ANNIVERSARY_ID, anniversaryGroundPolygons, drawAnniversaryBuilding } = await import('../web/src/st-hildas-anniversary.js');
const { makeArt } = await import('../web/src/world-art.js');
const { Footprints } = await import('../web/src/world-data.js');
const { ringOf } = await import('../web/src/geom.js');
const data = JSON.parse(readFileSync(new URL('data/world.json', page)));
const record = data.buildings.find(({id}) => id === 'r12605131');
const down = new THREE.Vector3(0, -1, 0);

function model(building) {
  const group = new THREE.Group();
  const art = makeArt(group);
  drawAnniversaryBuilding(art, building);
  art.finish();
  group.updateMatrixWorld(true);
  return group;
}

function heightAt(group, x, z) {
  return new THREE.Raycaster(new THREE.Vector3(x, 35, z), down)
    .intersectObjects(group.children, false)[0]?.point.y;
}

function streetHit(group, y, z) {
  return new THREE.Raycaster(new THREE.Vector3(-10, y, z), new THREE.Vector3(-1, 0, 0))
    .intersectObjects(group.children, false)[0];
}

// EA's March 2020 last-return roof planes, measured above the mapped foundation.
const roofs = [[-38, 117, 11.2], [-60, 148, 11.2], [-62.5, 151.5, 8.4],
  [-31, 121, 14.7], [-46, 138, 14.7], [-50, 143, 14.7]];

test('the two wings carry the surveyed terraces and raised rooms, with the finished crown on Cowley Place', () => {
  assert.equal(ANNIVERSARY_ID, record.id);
  const group = model(record);
  for (const [x, z, expected] of roofs) {
    const y = heightAt(group, x, z);
    assert.ok(Math.abs(y - expected) < 1, `Roof at (${x}, ${z}) was ${y}, expected about ${expected} m`);
  }
  // Oxford planning committee report 17/02537/FUL §5.4 gives 19.3 m of structure and 1.5 m of metalwork.
  const bounds = new THREE.Box3().setFromObject(group);
  assert.ok(Math.abs(bounds.max.y - 20.8) < .55, `Crown top was ${bounds.max.y} m`);
  const tower = heightAt(group, -21, 119);
  assert.ok(tower > 17.5 && tower < 20.9, `Roof above the tower centre was ${tower} m`);

  // The neighbouring Hall, link, Riverside Pavilion, courtyard recess and road have separate footprints.
  for (const [x, z] of [[-33, 91], [-20, 97], [-65, 111], [-48, 124], [-60, 136], [-9, 119], [-24, 142]]) {
    assert.equal(heightAt(group, x, z), undefined, `Unexpected roof at (${x}, ${z})`);
  }
  assert.ok(bounds.min.x > -67.4 && bounds.max.x < -16.4 && bounds.min.z > 103.1 && bounds.max.z < 154.9,
    'Exterior detail must stay within the site');
});

test('the street lantern has glazing behind the fins and an open metal crown', () => {
  const group = model(record);
  let glazed = 0, crown = 0;
  for (let i = 0; i < 60; i++) {
    const z = 115.4 + .12 * i;
    if (streetHit(group, 16, z)?.object.material.isMeshPhongMaterial) glazed++;
    if (streetHit(group, 20.4, z)) crown++;
  }
  assert.ok(glazed > 25, `Glazing visible on ${glazed} of 60 streetward sight lines`);
  assert.ok(crown > 0 && crown < 30, `Crown metal intersects ${crown} of 60 sight lines`);
});

test('roof levels and façades remain in place when the map ring starts elsewhere or reverses', () => {
  const ring = ringOf(record.r[0]);
  const rotated = ring.slice(7).concat(ring.slice(0, 7));
  const original = model(record);
  function profiles(group) {
    const heights = roofs.map(([x, z]) => heightAt(group, x, z));
    // Look west onto the Cowley Place elevation at three floor levels.
    for (const y of [2, 6, 9]) {
      for (const z of [114.9, 117.4, 121.4, 126.4, 129]) {
        const hit = streetHit(group, y, z);
        heights.push(hit?.distance, hit?.object.material.type);
      }
    }
    return heights.map(value => typeof value === 'number' ? Math.round(value * 100) : value);
  }
  for (const points of [rotated, rotated.toReversed()]) {
    assert.deepEqual(profiles(model({...record, r: [points.flat()]})), profiles(original));
  }
});

test('ground-level collision follows the masonry beneath the open-sided entrance canopy', () => {
  const group = model(record);
  const polygons = anniversaryGroundPolygons(record);
  const walls = new Footprints(polygons);
  const arcade = [[-26, 111.7], [-31, 111.2], [-38, 109.5]];
  for (let i = 1; i < arcade.length; i++) {
    const [ax, az] = arcade[i - 1], [bx, bz] = arcade[i];
    for (let step = 0; step <= 12; step++) {
      const t = step / 12, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      for (const offset of [-.3, 0, .3]) assert.equal(walls.contains(x, z + offset), false, 'Arcade blocked');
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 1.6, z), new THREE.Vector3(0, 1, 0));
      const soffit = ray.intersectObjects(group.children, false)[0]?.point.y;
      assert.ok(soffit > 2.6 && soffit < 4.1, `Canopy underside at (${x}, ${z}) was ${soffit}`);
    }
  }
  for (const [x, z] of [[-21, 119], [-31, 121], [-46, 138], [-60, 148]]) {
    assert.equal(walls.contains(x, z), true, `Solid building open at (${x}, ${z})`);
  }
  // A horizontal ray at eye level checks the rendered support below the overhead storey.
  const pierRings = polygons.map(([ring]) => ring).filter(ring => {
    const xs = ring.map(([x]) => x), zs = ring.map(([,z]) => z);
    return Math.max(...xs) - Math.min(...xs) < 3 && Math.max(...zs) - Math.min(...zs) < 3;
  });
  assert.ok(pierRings.length > 0, 'Missing independent canopy supports');
  for (const ring of pierRings) {
    const x = ring.reduce((sum, pt) => sum + pt[0], 0) / ring.length;
    const z = ring.reduce((sum, pt) => sum + pt[1], 0) / ring.length;
    assert.ok(walls.contains(x, z), 'Canopy support must be solid');
    const ray = new THREE.Raycaster(new THREE.Vector3(x + 2, 1.6, z), new THREE.Vector3(-1, 0, 0), 0, 2);
    assert.ok(ray.intersectObjects(group.children, false).length, 'Collider must have a visible support at eye level');
  }
});

test('the landmark uses a bounded number of draw calls and triangles on mobile', () => {
  const meshes = model(record).children.filter(mesh => mesh.isMesh);
  const triangles = meshes.reduce((total, mesh) => {
    const vertices = mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count;
    return total + vertices / 3 * (mesh.isInstancedMesh ? mesh.count : 1);
  }, 0);
  assert.ok(meshes.length <= 16, `${meshes.length} batches`);
  assert.ok(triangles < 25000, `${triangles} triangles`);
});
