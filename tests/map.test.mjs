import test from 'node:test';
import assert from 'node:assert/strict';
import { landingAt, mapView } from '../web/src/guide.js';

const bounds = { minX: -50, minZ: -40, maxX: 80, maxZ: 62 };

test('map clicks invert the same coordinate transform used to draw the markers', () => {
  for (const zoom of [1, 2.4, 6]) {
    const view = mapView([-50, -40, 80, 62], 800, 650, zoom, { x: 17, z: -6 });
    for (const [x, z] of [[-50,-40], [0,0], [54.31,-7.32], [80,62]]) {
      const point = view.world(...view.screen(x,z));
      assert.ok(Math.abs(point.x-x) < 1e-8 && Math.abs(point.z-z) < 1e-8);
    }
  }
});

test('map travel preserves clear ground and finds nearby walkable ground for a blocked pin', () => {
  const world = {bounds, collides(x,z) { return Math.hypot(x,z) < 9; }};
  assert.deepEqual(landingAt(world,15,8),{x:15,z:8});
  const position = landingAt(world,0,0);
  assert.ok(!world.collides(position.x,position.z) && Math.hypot(position.x,position.z) < 11);
  assert.deepEqual(landingAt(world,-100,77),{x:-49.5,z:61.5});
  world.freeSpot = () => [0,10];
  assert.deepEqual(landingAt(world,0,0),{x:0,z:10});
  world.collides = () => true;
  assert.equal(landingAt(world,0,0),null);
});
