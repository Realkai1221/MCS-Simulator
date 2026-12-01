import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const html = readFileSync(page, 'utf8');
const {imports} = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({ resolve(specifier, context, next) {
  return next(imports[specifier] ? new URL(imports[specifier], page).href : specifier, context);
} });

const THREE = await import('three');
const { drawIffleyBuilding, IFFLEY_MODELS } = await import('../web/src/iffley-buildings.js');
const { ringOf, pointInRing } = await import('../web/src/geom.js');
const { makeArt } = await import('../web/src/world-art.js');
const data = JSON.parse(readFileSync(new URL('data/world.json', page)));
const down = new THREE.Vector3(0, -1, 0);

// Interior survey samples cover the separate roof levels. X/Z and heights are in metres.
const checkpoints = {
  'science-block': [[59, 74, 5.6], [44.8, 79.8, 8.4], [67.1, 98.2, 8.9]],
  '1928-building': [[15.3, 75, 6], [5.5, 108.9, 8.3]],
  'colin-sanders': [[54.5, 134.3, 13.3], [63.4, 130, 9.0], [59.8, 143.3, 11.1]],
};

function makeModel(record) {
  const group = new THREE.Group();
  const art = makeArt(group);
  assert.equal(drawIffleyBuilding(art, record), true);
  art.finish();
  group.updateMatrixWorld(true);
  return group;
}

function distanceToBoundary(x, z, ring) {
  return Math.min(...ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz);
  }));
}

for (const [id, name] of IFFLEY_MODELS) {
  const record = data.buildings.find(b => b.id === id);
  test(name + ' follows the roof survey and leaves its mapped recesses open', () => {
    const group = makeModel(record);
    const faces = group.children.filter(mesh => !mesh.isInstancedMesh);
    const heightAt = (x, z) => new THREE.Raycaster(new THREE.Vector3(x, 30, z), down)
      .intersectObjects(faces, false)[0]?.point.y;
    for (const [x, z, height] of checkpoints[name]) {
      const actual = heightAt(x, z);
      assert.ok(Math.abs(actual - height) < .7, `Roof at (${x}, ${z}) was ${actual}, expected about ${height} m`);
    }
    const ring = ringOf(record.r[0]);
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      for (let z = Math.floor(Math.min(...zs)); z <= Math.max(...zs); z++) {
        if (distanceToBoundary(x, z, ring) < .6) continue;
        assert.equal(heightAt(x, z) > 2, pointInRing(x, z, ring), `Roof cover at (${x}, ${z})`);
      }
    }
  });
  test(name + ' keeps its elevations on the same façades when OSM reorders the ring', () => {
    const ring = ringOf(record.r[0]).reverse();
    const shifted = ring.slice(1).concat(ring.slice(0, 1));
    const original = makeModel(record), reordered = makeModel({...record, r: [shifted.flat()]});
    assert.equal(reordered.children.length, original.children.length);
    for (const [i, mesh] of original.children.entries()) {
      const other = reordered.children[i];
      assert.equal(other.name, mesh.name);
      assert.deepEqual(other.isInstancedMesh ? other.instanceMatrix.array : other.geometry.attributes.position.array,
        mesh.isInstancedMesh ? mesh.instanceMatrix.array : mesh.geometry.attributes.position.array);
    }
  });
}
