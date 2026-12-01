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
  'richard-record': [[11.64, 162.04, 13.92], [16.78, 165.15, 14.86], [16.42, 170.72, 14.20], [34.75, 156.75, 12.96]],
  'music-school': [[98.53, 153.74, 6.10, .2], [101.99, 151.74, 5.54, .2], [106.53, 152.59, 4.95], [103.39, 160.17, 4.32]],
};

function makeModel(record) {
  const group = new THREE.Group();
  const art = makeArt(group);
  assert.equal(drawIffleyBuilding(art, record, {glass: 'glass', timber: 'timber'}), true);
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

for (const [name, samples] of Object.entries(checkpoints)) {
  const feature = data.mapFeatures.find(place => place.id === name);
  const record = data.buildings.find(b => feature.osmIds.includes(b.id));
  test(name + ' follows the roof survey and leaves its mapped recesses open', () => {
    assert.equal(IFFLEY_MODELS.get(record.id), name);
    const group = makeModel(record);
    const faces = group.children.filter(mesh => !mesh.isInstancedMesh);
    const heightAt = (x, z) => new THREE.Raycaster(new THREE.Vector3(x, 30, z), down)
      .intersectObjects(faces, false)[0]?.point.y;
    for (const [x, z, height, tolerance = .7] of samples) {
      const actual = heightAt(x, z);
      assert.ok(Math.abs(actual - height) < tolerance, `Roof at (${x}, ${z}) was ${actual}, expected about ${height} m`);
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

test('Iffley Road sees the hipped laboratory end and recessed glazing beside the Science Block brickwork', () => {
  const group=makeModel(data.buildings.find(b=>b.id==='w130878463'));
  const road=new THREE.Vector3(26.2,0,45.3).normalize();
  const inward=new THREE.Vector3(-road.z,0,road.x);
  function roof(u,v) {
    const eye=new THREE.Vector3(56.4,20,61.6).addScaledVector(road,u).addScaledVector(inward,v);
    return new THREE.Raycaster(eye,down).intersectObject(group,true)[0];
  }
  const lower=roof(.65,5.3),top=roof(5.65,5.3);
  assert.ok(lower.point.y>3.5 && lower.point.y<3.9 && top.point.y-lower.point.y>1.7);
  assert.equal(roof(1.75,3.45).object.name,'Campus glass surfaces');
  assert.equal(roof(7.05,1.36).object.name,'Campus glass surfaces');
  assert.equal(roof(7.05,2.60).object.name,'Campus glass surfaces');
  assert.equal(roof(7.05,1.99).object.name,'Campus plain surfaces');

  const along=new THREE.Vector3(8.4,0,14.5).normalize(),normal=new THREE.Vector3(-along.z,0,along.x);
  function wall(s,y) {
    const eye=new THREE.Vector3(37.4,y,56.5).addScaledVector(along,s).addScaledVector(normal,-1);
    return new THREE.Raycaster(eye,normal).intersectObject(group,true)[0];
  }
  const brick=wall(4,5.7),window=wall(10,5.7),redPanel=wall(14.7,5.7);
  assert.equal(brick.object.name,'Campus brick surfaces');
  assert.equal(window.object.name,'Campus glass surfaces');
  assert.equal(redPanel.object.name,'Campus plain surfaces');
  assert.ok(window.distance-brick.distance>.10 && window.distance-brick.distance<.16);
});

test('the six Richard Record arcade bays are open in front of the recessed glazing', () => {
  const record = data.buildings.find(b => b.id === 'w708451828');
  const group = makeModel(record);
  // Survey endpoints of the quad elevation, ordered from Cowley Place towards Sanders.
  const [ax, az] = [-.7, 164.5], [bx, bz] = [30.9, 147.1];
  const length = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / length, dz = (bz - az) / length;
  const inward = new THREE.Vector3(-dz, 0, dx);
  function depth(u) {
    const eye = new THREE.Vector3(ax + u * dx, 1.6, az + u * dz).addScaledVector(inward, -3);
    return new THREE.Raycaster(eye, inward).intersectObjects(group.children, false)[0]?.distance;
  }
  // Probe the face of each stone pier, then the glazing behind its neighbouring bay.
  for (const pier of [.3, 5.6, 10.9, 16.2, 21.5, 26.8]) {
    const front = depth(pier), glazing = depth(pier + 2.65);
    assert.ok(front < 3.2 && glazing - front > 1.6, `Arcade setback at ${pier} m`);
  }
});

test('the pavilion has rising end flights, a raised rear entrance and path-facing steps', () => {
  const record = data.buildings.find(b => b.id === 'w130879257');
  const model = makeModel(record);
  // The north field corner and independent mapped edge vectors, in world metres.
  const origin = new THREE.Vector3(-41.9,0,290.1);
  const along = new THREE.Vector3(-5.5,0,26.8), across = new THREE.Vector3(-12.6,0,-2.6);
  const length = along.length(), depth = across.length();
  along.normalize(); across.normalize();
  function cast(u,y,v,direction) {
    const eye = origin.clone().addScaledVector(along,u).addScaledVector(across,v);
    eye.y = y;
    return new THREE.Raycaster(eye,direction).intersectObject(model,true)[0];
  }
  for (const end of [0,length]) {
    const side = end===0 ? 1 : -1, heights=[];
    // Trace the going down the middle of the flight from ground to balcony.
    for (let i=0;i<16;i++) {
      const angle=(i+.5)*Math.PI/16;
      const u=end+side*(1.55-Math.sin(angle)), v=3.26+Math.cos(angle);
      heights.push(cast(u,v>3.2 ? 2.70 : 3.12,v,down)?.point.y);
    }
    assert.ok(heights[0]>.10 && heights[0]<.25 && heights.at(-1)>2.9);
    heights.slice(1).forEach((h,i)=>assert.ok(h-heights[i]>.14 && h-heights[i]<.24));
  }
  const steps = [.10,.35,.61,.92].map(inset => cast(16.2,1.63,depth-inset,down)?.point.y);
  assert.ok(steps[0]>.10 && steps[0]<.18 && steps.at(-1)>.49);
  assert.ok(steps.every((h,i)=>i===0 || h>steps[i-1]+.09));
  const back = across.clone().negate();
  for (const u of [13.22,15.35,16.48,17.61]) {
    assert.equal(cast(u,1.93,depth+1,back)?.object.name,'Campus box-glass','rear entrance glazing and three casements');
  }
});
