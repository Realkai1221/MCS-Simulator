import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import { extentOf, atlasBounds, frameFeatures, inCampus, isBuildingFeature, selectedFeatures } from '../web/src/map-features.js';
import { landingAt, mapView } from '../web/src/guide.js';
import { campusDestinations } from '../web/src/sports-destinations.js';

const bounds = { minX: -50, minZ: -40, maxX: 80, maxZ: 62 };

test('the college menu frames four mapped buildings independently of the school site', () => {
  const data = JSON.parse(readFileSync(new URL('../web/data/world.json',import.meta.url)));
  const college = selectedFeatures(data.mapFeatures,'college');
  assert.deepEqual(new Set(college.map(f=>f.id)),new Set(['st-hildas','hildas-hall','hildas-pavilion','hildas-south']));
  const parcels = data.zones.filter(z=>z.college);
  assert.equal(parcels.length,1);
  for (const feature of college) {
    assert.ok(isBuildingFeature(feature));
    assert.equal(feature.owner,parcels[0].n);
    assert.ok(inCampus({r:feature.r},parcels));
    assert.equal(data.buildings.filter(b=>b.id===feature.osmIds[0]).length,1);
    assert.deepEqual(selectedFeatures(data.mapFeatures,feature.id),[feature]);
  }
  const school=selectedFeatures(data.mapFeatures,'school-site');
  assert.deepEqual(new Set(school.map(f=>f.kind)),new Set(['school','court','parking','playground','garden']));
  const playground=school.find(f=>f.kind==='playground');
  assert.equal(playground.id,'the-spit');
  assert.deepEqual(playground.r,data.areas.find(a=>a.id==='w904311981').r);
  const garden=school.find(f=>f.id==='junior-school-garden');
  assert.equal(garden.polygons.length,2);
  for(const lawn of ['w904311977','w904311964']) {
    const outline=data.areas.find(a=>a.id===lawn).r;
    assert.ok(garden.polygons.some(p=>JSON.stringify(p)===JSON.stringify(outline)));
  }
});

test('sport discovery stops have distinct courtside and field-side arrivals facing their venues', () => {
  const data = JSON.parse(readFileSync(new URL('../web/data/world.json', import.meta.url),'utf8'));
  const stops = campusDestinations(data);
  assert.deepEqual(stops.slice(0,data.landmarks.length),data.landmarks);
  for (const id of ['milham-ford','christ-church-sports-ground']) {
    const venue = data.mapFeatures.find(f => f.id === id), stop = stops.find(s => s.id === id);
    assert.equal(stop.name,venue.name);
    assert.ok(inCampus({r:[[stop.x,stop.z]]},[{r:venue.r[0]}]),'arrival is inside the sports site');
    const vx = venue.x - stop.x, vz = venue.z - stop.z;
    assert.ok(Math.hypot(vx,vz)>15,'separate the playable arrival from the footprint label');
    assert.ok((-Math.sin(stop.yaw)*vx-Math.cos(stop.yaw)*vz)/Math.hypot(vx,vz)>.99);
    assert.equal(campusDestinations({...data,landmarks:stops}).filter(s => s.id === id).length,1);
    assert.ok(!campusDestinations({...data,bounds:[-10,-10,10,10]}).some(s => s.id === id),
      'an overview-only venue cannot become a travel destination');
  }
});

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
  const [west, north, east, south] = extentOf([ground]);
  assert.ok(west >= data.bounds[0] && north >= data.bounds[1] &&
    east <= data.bounds[2] && south + .32 <= data.bounds[3], 'full ground fits within the player boundary');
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

test('aerial selection keeps Map available during download, caches success and supports retry', async () => {
  const {basemapSelection} = await import('../web/src/map-aerial.js');
  let attempts = 0, finish;
  const states = [];
  const load = () => { attempts++; return new Promise((resolve,reject) => { finish = {resolve,reject}; }); };
  const choose = basemapSelection(load,(mode,asset) => states.push({mode,asset}));
  assert.equal(attempts,0);
  const abandoned = choose('aerial');
  assert.equal(states.at(-1).mode,'loading');
  await choose('map');
  finish.reject(new Error('network'));
  await abandoned;
  assert.deepEqual(states.at(-1),{mode:'map',asset:null});
  const failed = choose('aerial');
  finish.reject(new Error('bad image'));
  await failed;
  assert.equal(states.at(-1).mode,'error');
  const retry = choose('aerial');
  const asset = {metadata:{},image:{}};
  finish.resolve(asset);
  await retry;
  assert.deepEqual(states.at(-1),{mode:'aerial',asset});
  await choose('map');
  await choose('aerial');
  assert.equal(attempts,3);
  assert.deepEqual(states.at(-1),{mode:'aerial',asset});
});

test('north-up aerial pixels align to the photographed footprint on the extended campus sheet', async () => {
  const {drawGeoImage} = await import('../web/src/map-aerial.js');
  const drawn = [];
  const context = {drawImage(...args) { drawn.push(args); }};
  const sheet = [-585.8,-400.8,275.7,503.7];
  const imageBounds = [-585.8,-400.8,275.7,478.7];
  drawGeoImage(context,'illustration',sheet);
  drawGeoImage(context,'photograph',imageBounds);
  assert.deepEqual(drawn,[['illustration',-585.8,-400.8,861.5,904.5],['photograph',-585.8,-400.8,861.5,879.5]]);
  // A point in the sports ground beyond the southern edge retains the illustrated locator.
  const south = drawn[1][2] + drawn[1][4];
  assert.ok(490 > south && 490 < sheet[3]);
});

test('the map and terrain can share one on-demand decode using the capture metadata', async t => {
  const {loadAerial} = await import('../web/src/map-aerial.js?loader-test');
  let reads=0, decodes=0, requested=null;
  const metadata={image:'orthophoto.webp',bounds:[-10,-20,30,40],width:2000,height:1200};
  t.mock.method(globalThis,'fetch',async url=>{
    reads++;
    assert.ok(String(url).endsWith('/web/data/oxford-aerial.json'));
    return Response.json(metadata);
  });
  const original = Object.getOwnPropertyDescriptor(globalThis,'Image');
  globalThis.Image = class {
    naturalWidth=1000; naturalHeight=600;
    async decode() { decodes++; requested=this.src; }
  };
  t.after(()=> { if (original) Object.defineProperty(globalThis,'Image',original); else delete globalThis.Image; });
  assert.equal(reads,0);
  const [atlas,terrain] = await Promise.all([loadAerial(),loadAerial()]);
  assert.equal(reads,1); assert.equal(decodes,1); assert.equal(atlas,terrain);
  assert.ok(requested.endsWith('/web/data/orthophoto.webp'));
  assert.deepEqual(atlas.metadata.bounds,metadata.bounds);
});
