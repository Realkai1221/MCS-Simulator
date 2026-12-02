// Smoke test the public assets and a real round-trip between two temporary players.
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

if (!process.argv[2]) throw new Error('Pass the simulator URL to check.');
const origin = new URL(process.argv[2]).origin;
const endpoint = new URL('/api/presence',origin);
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));

async function presence(op,token,pose) {
  const response = await fetch(endpoint,{
    method:'POST', headers:{'Content-Type':'application/json',Origin:origin},
    body:JSON.stringify({op,token,pose}),signal:AbortSignal.timeout(10000),
  });
  assert.equal(response.status,200,op+' should succeed');
  return response.json();
}

const page = await fetch(origin);
assert.ok(page.ok,'game page');
const html = await page.text();
assert.ok(html.includes('MCS Simulator') && html.includes('id="flight-walk"'),'game and flyover controls');
for(const name of ['style.css','map.css']) {
  const response=await fetch(new URL('/'+name,origin));
  const expected=await readFile(new URL('../web/'+name,import.meta.url));
  assert.ok(response.ok && Buffer.from(await response.arrayBuffer()).equals(expected),name+' matches the checkout');
}
const sourceRoot = new URL('../web/src/',import.meta.url);
const modules = (await readdir(sourceRoot)).filter(name=>name.endsWith('.js'));
for (let i=0;i<modules.length;i+=8) {
  await Promise.all(modules.slice(i,i+8).map(async name => {
    const response = await fetch(new URL('/src/'+name,origin));
    assert.ok(response.ok && /javascript/.test(response.headers.get('content-type')),name+' served as JavaScript');
    const expected = await readFile(new URL(name,sourceRoot));
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(expected),name+' matches the checkout');
  }));
}
const packedMap=Buffer.from(await (await fetch(new URL('/data/world.json',origin))).arrayBuffer());
assert.ok(packedMap.equals(await readFile(new URL('../web/data/world.json',import.meta.url))),'published map matches the checkout');
const map = JSON.parse(packedMap);
assert.ok(map.buildings.length>400 && map.roads.length>200,'Oxford geographic data');
assert.equal(map.vegetationSurvey.survey,'P_12740','School Field vegetation survey');
assert.ok(map.treeCrowns.length>75 && map.treeCrowns.every(([i])=>map.trees[i*4+2]>0),
  'surveyed crowns have corresponding trees');
const cover=await fetch(new URL('/assets/campus-view.jpg',origin));
assert.ok(cover.ok && Buffer.from(await cover.arrayBuffer()).equals(await readFile(new URL('../web/assets/campus-view.jpg',import.meta.url))),
  'the opening image matches the school landscape');
assert.ok(map.landmarks.some(stop=>stop.id==='magdalen-bridge' && Number.isFinite(stop.yaw)),
  'Magdalen Bridge is available in the public guide');
const nearCottages=map.buildings.filter(b=>['w1328788558','w1328788559'].includes(b.id));
assert.deepEqual(nearCottages.map(b=>b.front?.levels).sort(),[2,3],'both adjoining Cowley Road elevations');
assert.ok(nearCottages.every(b=>b.roofFit?.ridge.length===4),'surveyed ridges above the street');
const highlighted = new Map(map.mapFeatures.map(feature => [feature.name, feature]));
for (const [id,name] of [['pavilion','School Field Pavilion'],['school-quad','Main School Quad'],['school-frontage','Cowley Place Frontage'],
  ['cowley-place-walk','Cowley Place Walk'],
  ['music-courtside','Music School Courtside Walk'],
  ['christ-church-courts','Christ Church All-Weather Courts'],
  ['christ-church-pavilion','Christ Church Sports Pavilion']]) {
  const stop=map.landmarks.find(p=>p.id===id);
  assert.ok(stop?.name===name && Number.isFinite(stop.yaw),name+' has its own walkable arrival');
}
for (const name of [
  'Junior School', 'Junior School Garden', 'The Spit Playground', 'Big School', '1928 Building', 'Science Block', 'Colin Sanders Building',
  'Richard Record Building', 'Quincentenary Building', 'Music School', 'Studio', 'Michael Peagram Building',
  'Sports Hall', 'Milham Ford courts', 'Christ Church Sports Ground', 'School Car Park',
  'Hall Building', 'Anniversary Building', 'Riverside Pavilion', 'South Building',
]) {
  const feature = highlighted.get(name);
  assert.ok(feature?.polygons.some(([outline]) => outline.length >= 6), 'Mapped footprint for ' + name);
}
assert.equal(highlighted.get('Milham Ford courts').courtIds.length, 6, 'six mapped courts');
assert.deepEqual(highlighted.get('The Spit Playground').osmIds,['w904311981']);
assert.equal(highlighted.get('Junior School Garden').polygons.length,2,'both garden lawns are mapped');
assert.equal(new Set(['Michael Peagram Building','Studio','Sports Hall'].map(name=>highlighted.get(name).osmIds[0])).size,3,
  'the dining and sports buildings have separate selectable outlines');
assert.equal(map.mapFeatures.filter(f=>f.kind==='college' && f.owner==='St Hilda’s College').length,4);
const [west,north,east,south] = map.bounds;
for (const [outline] of highlighted.get('Christ Church Sports Ground').polygons) {
  for(let i=0;i<outline.length;i+=2) {
    assert.ok(outline[i]>=west && outline[i]<=east && outline[i+1]>=north && outline[i+1]<=south,
      'the live map includes the whole Christ Church playing field');
  }
}
const dataRoot = new URL('/data/',origin);
const [aerial, terrain] = await Promise.all(['oxford-aerial.json','oxford-terrain.json'].map(async name => {
  const response = await fetch(new URL(name,dataRoot));
  assert.equal(response.status,200,name);
  return response.json();
}));
assert.deepEqual(aerial.bounds,map.bounds,'survey image covers the plotted district');
assert.equal(terrain.localSurveyDate,map.heightSurvey.localSurveyDate,'matched ground and height surveys');
const [photograph, flyoverPhoto, grid] = await Promise.all([aerial.image,'oxford-aerial-ground.webp',terrain.file].map(async name => {
  const response = await fetch(new URL(name,dataRoot));
  assert.equal(response.status,200,name);
  return Buffer.from(await response.arrayBuffer());
}));
assert.equal(photograph.toString('ascii',8,12),'WEBP','aerial photograph');
assert.equal(flyoverPhoto.toString('ascii',8,12),'WEBP','masked aerial ground texture');
assert.ok(flyoverPhoto.equals(await readFile(new URL('../web/data/oxford-aerial-ground.webp',import.meta.url))),
  'published ground imagery uses the current college gardens');
assert.ok(flyoverPhoto.length < photograph.length,'the flyover uses the compact photograph');
assert.equal(grid.length,terrain.width*terrain.height*2,'16-bit elevation grid');
assert.equal(createHash('sha256').update(grid).digest('hex'),terrain.sha256,'survey checksum');
const a = randomBytes(16).toString('hex'), b = randomBytes(16).toString('hex');
const station = {x:map.spawn.x,y:0,z:map.spawn.z,yaw:0,moving:false,bike:false,avatar:0};
const joined = [];
try {
  const first = await presence('join',a,station);
  joined.push(a);
  const second = await presence('join',b,{...station,x:station.x+2});
  joined.push(b);
  assert.ok(second.players.some(p => p.id===first.id),'second visitor sees first');
  await wait(220);
  const moved = await presence('sync',a,{...station,x:station.x+4,moving:true,bike:true,avatar:2});
  assert.ok(moved.players.some(p => p.id===second.id),'first visitor sees second');
  await wait(220);
  const observed = (await presence('sync',b,station)).players.find(p => p.id===first.id);
  assert.ok(observed?.moving && observed.bike && observed.avatar===2 && observed.x===station.x+4,'movement, bike and outfit propagated');
  await presence('leave',a);
  joined.shift();
  await wait(220);
  assert.ok(!(await presence('sync',b,station)).players.some(p => p.id===first.id),'departed player removed');
  console.log('Live game, 3D flyover, aerial imagery, LiDAR terrain and two-player join/move/leave passed at '+origin);
} finally {
  await Promise.allSettled(joined.map(token => presence('leave',token)));
}
