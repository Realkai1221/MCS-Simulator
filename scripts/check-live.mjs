// Smoke test the public assets and a real round-trip between two temporary players.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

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
assert.ok(page.ok && (await page.text()).includes('MCS Simulator'),'game page');
const map = await (await fetch(new URL('/data/world.json',origin))).json();
assert.ok(map.buildings.length>400 && map.roads.length>200,'Oxford geographic data');
const highlighted = new Map(map.mapFeatures.map(feature => [feature.name, feature]));
for (const name of [
  'Big School', '1928 Building', 'Science Block', 'Colin Sanders Building',
  'Richard Record Building', 'Quincentenary Building', 'Music School', 'Studio',
  'Sports Hall', 'Milham Ford courts', 'Christ Church Sports Ground',
]) {
  const feature = highlighted.get(name);
  assert.ok(feature?.polygons.some(([outline]) => outline.length >= 6), 'Mapped footprint for ' + name);
}
assert.equal(highlighted.get('Milham Ford courts').courtIds.length, 6, 'six mapped courts');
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
  console.log('Live game, campus highlights and two-player join/move/leave passed at '+origin);
} finally {
  await Promise.allSettled(joined.map(token => presence('leave',token)));
}
