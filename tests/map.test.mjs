import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import { extentOf, atlasBounds, frameFeatures, inCampus } from '../web/src/map-features.js';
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
  assert.equal(landingAt(world,-100,77),null);
  assert.deepEqual(landingAt(world,-50,62),{x:-49.5,z:61.5});
  world.freeSpot = () => [0,10];
  assert.deepEqual(landingAt(world,0,0),{x:0,z:10});
  world.collides = () => true;
  assert.equal(landingAt(world,0,0),null);
});


test('the locator draws detached and multipart outlines without extending fast travel', () => {
  const playable = [-50,-40,80,62];
  const makeRect = (x,z,w,h) => [x,z,x+w,z,x+w,z+h,x,z+h];
  const building = {polygons:[[makeRect(1,3,15,12)]]};
  const ground = {polygons:[[makeRect(10,57,16,8),makeRect(13,60,2,2)], [makeRect(25,62,4,12)]]};
  assert.deepEqual(extentOf([ground]),[10,57,29,74]);
  assert.deepEqual(atlasBounds(playable,[building,ground]),[-50,-40,80,82]);
  assert.deepEqual(atlasBounds(playable,[building]),playable);
  const world = {bounds,collides:()=>false};
  assert.equal(landingAt(world,26,72),null);
  assert.deepEqual(landingAt(world,17,60),{x:17,z:60});
  const parcel = {r: makeRect(-5,0,39,28)};
  assert.ok(inCampus({r:building.polygons[0]},[parcel]));
  assert.equal(inCampus({r:ground.polygons[0]},[parcel]),false);
});


test('the opening map frames the real school footprints and full sports ground at desktop and phone sizes', () => {
  const data = JSON.parse(readFileSync(new URL('../web/data/world.json', import.meta.url), 'utf8'));
  const features = data.mapFeatures;
  const bounds = atlasBounds(data.bounds, features);
  const ground = features.find(f => f.kind === 'sports-ground');
  assert.ok(extentOf([ground])[3] > data.bounds[3]);
  for (const [w,h] of [[1280,550],[380,545]]) {
    const {zoom,center} = frameFeatures(bounds,features,w,h);
    assert.ok(zoom > 1, 'Campus and ground fill more of the viewport than Fit');
    const projection = mapView(bounds,w,h,zoom,center);
    for (const value of features) {
      for (const rings of value.polygons) {
        const outer = rings[0];
        for (let i=0; i<outer.length; i+=2) {
          const [px,py] = projection.screen(outer[i],outer[i+1]);
          assert.ok(px>0 && px<w && py>0 && py<h, value.name);
        }
      }
    }
    const school = frameFeatures(bounds,features.filter(f=>f.kind!=='sports-ground'),w,h);
    assert.ok(school.zoom > zoom, 'School site opens a closer view of the buildings and courts');
  }
});
