import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const {imports} = JSON.parse(readFileSync(page, 'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(name, context, next) {
  return next(imports[name] ? new URL(imports[name], page).href : name, context);
}});
const {Color, Matrix4, Scene, Vector3} = await import('three');
const {centroidOf, pointInRing, ringOf} = await import('../web/src/geom.js');
const {decodeTerrain, flatTerrain} = await import('../web/src/terrain.js');
const {City} = await import('../web/src/world-city.js');
const {bridgePoint, Footprints, getCrossings, propObstacles} = await import('../web/src/world-data.js');
const {createWorld} = await import('../web/src/world.js');
const read = file => readFileSync(new URL(file, page));
const data = JSON.parse(read('data/world.json')), terrainMeta = JSON.parse(read('data/oxford-terrain.json'));
const bytes = read('data/' + terrainMeta.file);
const terrain = decodeTerrain(terrainMeta, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const cherwell = JSON.parse(read('../data/cherwell-tree-survey.json'));
const plain = JSON.parse(read('../data/plain-tree-survey.json'));
const surveyedCrowns = [...cherwell.crowns,...plain.crowns];

function close(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < .002, `${label}: ${actual}, expected ${expected}`);
}
function tuple(index) {
  return data.trees.slice(4*index, 4*index+4);
}

test('the compiled survey retains its mapped island trees and overhanging crowns around School Field', () => {
  const field = ringOf(data.areas.find(a => a.id === 'w3662793').r[0]);
  const [fx,fz] = centroidOf(field);
  const water = new Footprints(data.areas.filter(a => a.k === 4).map(a => a.r.map(ringOf)));
  const solids = [...data.buildings,...data.bridges,...data.areas.filter(a => a.k === 3)];
  const fixed = new Footprints(solids.map(record => record.r.map(ringOf)));
  const trunks = new Footprints(propObstacles(data));
  const sourceByRoot = new Map(surveyedCrowns.map(row => [[row[0],row[1]].join(','),row]));
  const used = new Set();
  let island = 0, overWater = 0, nearBridges = 0;
  const bridges = getCrossings(data, terrain).filter(b => b.white);
  for (const [i,minor,angle,dx,dz] of data.treeCrowns) {
    assert.ok(Number.isInteger(i) && i >= 0 && i < data.trees.length/4 && !used.has(i));
    used.add(i);
    const [x,z,h,major] = tuple(i);
    assert.deepEqual([x,z,h,major,minor,angle,dx,dz], sourceByRoot.get([x,z].join(',')));
    assert.ok(major >= minor && minor > 0 && h > 0);
    assert.ok(!water.contains(x,z) && !fixed.contains(x,z), `obstructed root at ${x}, ${z}`);
    assert.ok(trunks.contains(x,z), 'the collision follows the packed trunk');
    if (pointInRing(x,z,field)) island++;
    if (bridges.some(b => Math.hypot(x-b.x,z-b.z) < 30)) nearBridges++;
    let overhang = false;
    for (let k=0; k<24; k++) {
      const t = k*Math.PI/12, a = major*Math.cos(t), b = minor*Math.sin(t);
      const px = x+dx+a*Math.cos(angle)-b*Math.sin(angle), pz = z+dz+a*Math.sin(angle)+b*Math.cos(angle);
      overhang ||= water.contains(px,pz);
      // Independently checked against the 2020 and 2023 VOM rasters. The
      // 58 × 55 m cricket oval drawn by dressField has no 4 m returns.
      const u = (px-fx)*Math.cos(-.32)+(pz-fz)*Math.sin(-.32);
      const v = -(px-fx)*Math.sin(-.32)+(pz-fz)*Math.cos(-.32);
      assert.ok((u/58)**2+(v/55)**2 > 1, `canopy entered the cricket oval at ${px}, ${pz}`);
    }
    if (overhang) overWater++;
  }
  assert.equal(used.size, surveyedCrowns.length);
  assert.ok(island > 0 && overWater > 0 && nearBridges > 0, 'expected island, over-water and White Bridges crowns');

  const plainGarden = ringOf(data.areas.find(a => a.id === 'w65239901').r[0]);
  assert.equal(plain.crowns.length, 8);
  assert.ok(plain.crowns.every(([x,z]) => pointInRing(x,z,plainGarden)));

  // Newer vegetation heights supersede the old surface samples for these stems.
  const oldSource = JSON.parse(read('../data/oxford-heights.json')).trees;
  const replacedHeights = new Set(['n8398348635','n8398348642', ...plain.nodeIds.map(id => 'n'+id)]);
  const retainedHeights = Object.entries(oldSource).filter(([key]) => !replacedHeights.has(key.split(':')[0]));
  const oldIndices = data.heightSurvey.treeIndices;
  assert.equal(new Set(oldIndices).size, oldIndices.length);
  assert.ok(oldIndices.every(i => !used.has(i)));
  assert.deepEqual(oldIndices.map(i => tuple(i)[2]).sort((a,b) => a-b),
    retainedHeights.map(([,h]) => h).sort((a,b) => a-b));

  // These young trees come from the later Cowley Place verge plan.
  const saplings = [[-1.3,118.9,4,1.2],[-2.1,125,4.2,1.4],[-2,127.4,3.4,1.1],[-3.3,134.6,4.2,1.4],
    [-4.3,138.7,5.2,1.7],[-7,139.8,4.5,1.4],[-10.6,146.6,4.5,1.5],[-.5,150.7,5.5,1.9]];
  for (const sapling of saplings) {
    const offset = data.trees.findIndex((x,n) => n%4 === 0 && x === sapling[0] && data.trees[n+1] === sapling[1]);
    assert.ok(offset >= 0);
    assert.deepEqual(tuple(offset/4), sapling);
    assert.ok(!used.has(offset/4));
  }
});

function canopyBounds(mesh, slot, x, z, angle) {
  const matrix = new Matrix4(), p = new Vector3(), vertices = mesh.geometry.attributes.position;
  mesh.getMatrixAt(slot, matrix);
  let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity, top = -Infinity;
  for (let j=0; j<vertices.count; j++) {
    p.fromBufferAttribute(vertices,j).applyMatrix4(matrix);
    const a = (p.x-x)*Math.cos(angle)+(p.z-z)*Math.sin(angle);
    const b = -(p.x-x)*Math.sin(angle)+(p.z-z)*Math.cos(angle);
    minA = Math.min(minA,a); maxA = Math.max(maxA,a);
    minB = Math.min(minB,b); maxB = Math.max(maxB,b); top = Math.max(top,p.y);
  }
  return {minA,maxA,minB,maxB,top};
}

for (const quality of ['low','high']) test(`${quality} quality fits the rendered crown axes and retains seasonal foliage batches`, () => {
  const city = new City(data, {quality, terrain, season:'summer'});
  const fitted = city.trees.filter(t => t.surveyed);
  assert.equal(fitted.length, surveyedCrowns.length);
  const byIndex = new Map(data.treeCrowns.map(([i,...fit]) => [i,fit]));
  const woody = [city.trunks,...city.crowns], sprays = city.canopyLeaves.mesh;
  assert.equal(city.trunks.count, data.trees.length/4);
  assert.equal(city.crowns.reduce((sum,m) => sum+m.count,0), city.trunks.count);
  const meshes = [...woody,sprays];
  assert.equal(meshes.length,5);
  assert.ok(meshes.every(m => m.isInstancedMesh));
  const triangles = meshes.reduce((sum,m) => sum+(m.geometry.index?.count ?? m.geometry.attributes.position.count)*m.count/3,0);
  assert.ok(triangles < (quality === 'low' ? 128 : 375)*city.trunks.count + 5500, `${triangles} foliage triangles`);

  const sample = fitted.find(t => {
    const [minor,angle,dx,dz] = byIndex.get(t.i);
    return t.radius-minor > 1 && Math.abs(Math.sin(2*angle)) > .35 && Math.hypot(dx,dz) > .75;
  });
  assert.ok(sample, 'an offset, oblique, asymmetric crown exercises both axes');
  const core = city.crowns[sample.form], first = new Matrix4(), summerColor = new Color();
  core.getMatrixAt(sample.slot,first); core.getColorAt(sample.slot,summerColor);
  const summerMap = sprays.material.map;
  for (const season of ['summer','autumn','winter','spring','summer']) {
    city.setSeason(season);
    const scale = {summer:1, autumn:.95, winter:.72, spring:.95}[season];
    const trunkMatrix = new Matrix4();
    for (const tree of fitted) {
      const [x,z,h,major] = tuple(tree.i), [minor,theta,dx,dz] = byIndex.get(tree.i);
      city.trunks.getMatrixAt(tree.i,trunkMatrix);
      close(trunkMatrix.elements[12],x,'trunk x'); close(trunkMatrix.elements[14],z,'trunk z');
      close(trunkMatrix.elements[13],terrain.height(x,z),'trunk foot');
      const ext = canopyBounds(city.crowns[tree.form],tree.slot,x+dx,z+dz,theta);
      close(ext.top,terrain.height(x,z)+h,'survey tip');
      if (season === 'summer') {
        close(ext.minA,-major,'long axis minimum'); close(ext.maxA,major,'long axis maximum');
        close(ext.minB,-minor,'short axis minimum'); close(ext.maxB,minor,'short axis maximum');
      } else {
        close(ext.maxA-ext.minA,2*major*scale,'seasonal spread');
      }
    }
    const current = new Color();
    core.getColorAt(sample.slot,current);
    if (season === 'winter' || season === 'autumn') assert.ok(!current.equals(summerColor));
    assert.equal(sprays.material.map === summerMap, season !== 'winter');
  }
  const last = new Matrix4(); core.getMatrixAt(sample.slot,last);
  assert.deepEqual(last.elements,first.elements);
  const color = new Color(); core.getColorAt(sample.slot,color);
  assert.ok(color.equals(summerColor));
});

test('both bridge approaches stay playable and older world data renders without survey ellipses', () => {
  const world = createWorld(new Scene(), data, {terrain,quality:'low'});
  // The fork leans towards the surveyed crown. A walker can stand beneath
  // the displaced crown centre on the dry bank, beside the solid trunk.
  assert.ok(world.collides(-47.3,-3.8));
  assert.equal(world.collides(-47.2,-2.4),false);
  const white = world.map.bridges.filter(b => b.white);
  assert.equal(white.length,2);
  for (const b of white) {
    const end = b.length/2+b.approach;
    for (let u=-end; u<=end; u+=.5) {
      assert.ok(!world.collides(...bridgePoint(b,u,0),.32), `${b.id} blocked at ${u}`);
    }
  }
  const {treeCrowns, ...legacy} = data;
  const older = {...legacy,trees:[-1.3,118.9,4,1.2]};
  const scene = new Scene(), fallback = createWorld(scene,older,{terrain:flatTerrain,quality:'low'});
  const trunks = scene.getObjectByName('Oxford tree trunks'), matrix = new Matrix4();
  assert.equal(trunks.count,1);
  trunks.getMatrixAt(0,matrix);
  assert.ok(matrix.elements.every(Number.isFinite));
  close(matrix.elements[12],-1.3,'legacy x'); close(matrix.elements[14],118.9,'legacy z');
  assert.ok(fallback.collides(-1.3,118.9));
});
