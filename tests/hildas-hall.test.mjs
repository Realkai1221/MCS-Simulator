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
const {HILDAS_HALL_ID, drawHildasHall} = await import('../web/src/st-hildas-hall.js');
const {makeArt} = await import('../web/src/world-art.js');
const {buildings} = JSON.parse(readFileSync(new URL('data/world.json', page), 'utf8'));
const hall = buildings.find(b => b.id === 'r12605133');
const link = buildings.find(b => b.id === 'r12605132');

const group = new THREE.Group();
const art = makeArt(group);
const handled = drawHildasHall(art, hall);
art.finish();
group.updateMatrixWorld(true);

function heightAt(x, z) {
  const origin = new THREE.Vector3(x, 30, z);
  const down = new THREE.Vector3(0, -1, 0);
  return new THREE.Raycaster(origin, down).intersectObjects(group.children, false)[0]?.point.y;
}

test('the Hall occupies the historic relation and leaves the adjoining low link to its own renderer', () => {
  assert.equal(HILDAS_HALL_ID, hall.id);
  assert.equal(handled, true);
  const other = new THREE.Group();
  const otherArt = makeArt(other);
  assert.equal(drawHildasHall(otherArt, link), false);
  otherArt.finish();
  assert.equal(other.children.length, 0);

  const bounds = new THREE.Box3().setFromObject(group);
  for (const [side, axis, mapped] of [['min', 'x', -41.2], ['max', 'x', -14.3],
    ['min', 'z', 29.6], ['max', 'z', 98.5]]) {
    assert.ok(Math.abs(bounds[side][axis] - mapped) < 3, `Hall ${side} ${axis} is ${bounds[side][axis]}`);
  }
  // These samples lie in the recesses of the Hall's footprint, including the low link to the south.
  for (const [x, z] of [[-39, 43], [-18, 77], [-17.5, 91.5]]) {
    assert.ok((heightAt(x, z) ?? 0) < 4, `Hall covers the adjoining space at ${x}, ${z}`);
  }
});

test('the north range, cross ridge, valleys and south end follow the roof survey', () => {
  // 1 m Environment Agency last-return DSM, relative to the Hall's 58.27 m ODN game foundation.
  const survey = [[-23, 41, 15.5], [-28, 59, 15.6], [-27, 65, 11.9],
    [-29, 71, 13.4], [-28, 80, 11.9], [-36, 92, 15.4]];
  for (const [x, z, expected] of survey) {
    const height = heightAt(x, z);
    assert.ok(Math.abs(height - expected) < 1.4,
      `Roof at (${x}, ${z}) is ${height} m, survey gives ${expected} m`);
  }
  // The main roof meets the south slope of the Woodward wing on this diagonal.
  for (const [x, z] of [[-26, 63.5], [-23, 64]]) {
    assert.ok(heightAt(x, z) > 11, `Open joint between roof ranges at (${x}, ${z})`);
  }
});

function hasVisibleWindow(a, b, levels) {
  const along = new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1]);
  const length = along.length();
  along.normalize();
  const inward = new THREE.Vector3(-along.z, 0, along.x);
  for (const y of levels) {
    for (let u = 1; u < length - 1; u += .65) {
      const eye = new THREE.Vector3(a[0], y, a[1]).addScaledVector(along, u).addScaledVector(inward, -4);
      const front = new THREE.Raycaster(eye, inward, 0, 6).intersectObjects(group.children, false)[0];
      if (front?.object.name.includes('glass')) return true;
    }
  }
  return false;
}

test('window glazing is visible from the garden and Cowley Place', () => {
  // Outer edges of the long north range. Cast towards the wall so hidden panes cannot pass.
  const garden = [[-30.8, 54.6], [-27.8, 29.6]];
  const cowley = [[-17.9, 35.4], [-20.5, 56.9]];
  for (const [name, edge] of [['garden', garden], ['street', cowley]]) {
    assert.ok(hasVisibleWindow(...edge, [2.2, 3, 3.8]), `No ground-floor glazing visible on the ${name} face`);
    assert.ok(hasVisibleWindow(...edge, [6.2, 7, 7.8, 8.5]), `No upper glazing visible on the ${name} face`);
  }
});

test('the Cowley Place doorstep meets the frontage landing below the fanlit door', () => {
  // Registered centre of the surveyed entrance face. The frontage model's
  // upper landing at the wall is 0.164 m above the Hall group foundation.
  const east=new THREE.Vector3(13.5,0,1.7).normalize();
  const centre=new THREE.Vector3(-20.77,0,73.84);
  const sill=centre.clone().addScaledVector(east,.23);
  // Rays from above also see the projecting pediments. Start at ankle height
  // to sample the doorstep and from the pavement to sample the door itself.
  const down=new THREE.Raycaster(new THREE.Vector3(sill.x,.55,sill.z),new THREE.Vector3(0,-1,0));
  const tread=down.intersectObjects(group.children,false)[0]?.point.y;
  assert.ok(Math.abs(tread-.164)<.06,'threshold meets the landing');
  const eye=centre.clone().addScaledVector(east,2); eye.y=1.05;
  const door=new THREE.Raycaster(eye,east.clone().negate(),0,2.3).intersectObjects(group.children,false)[0];
  assert.equal(door?.object.name,'Campus box-timber');
});
