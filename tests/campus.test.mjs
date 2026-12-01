import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Load the same Three.js and add-on URLs as the browser (including their transitive imports).
const page = new URL('../web/index.html', import.meta.url);
const html = readFileSync(page, 'utf8');
const aliases = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier, context, next) {
  return next(aliases[specifier] ? new URL(aliases[specifier], page).href : specifier, context);
}});
const THREE = await import('three');
const { createWorld } = await import('../web/src/world.js');
const { streetPlaces } = await import('../web/src/street-places.js');
const { Player, CameraRig } = await import('../web/src/player.js');
const { Input } = await import('../web/src/input.js');
const { outfits, lookFor } = await import('../web/src/outfits.js');
const { createRun } = await import('../web/src/run.js');
const { createGuide } = await import('../web/src/guide.js');

const scene = new THREE.Scene();
const data = JSON.parse(readFileSync(new URL('../web/data/world.json', import.meta.url), 'utf8'));
const world = createWorld(scene,data);
const mainURL = new URL(html.match(/<script type="module" src="([^"]+)"/)[1], page);
const at = id => world.landmarks.find(p => p.id === id);
const dt = 1 / 60;

test('the street-facing Junior School garden and The Spit have separate playable arrivals', () => {
  const garden=at('junior-school-garden'), spit=at('the-spit');
  assert.ok(Math.hypot(garden.x-spit.x,garden.z-spit.z)>70);
  for(const stop of [garden,spit]) {
    const view=world.views.find(v=>v.id===stop.id);
    assert.deepEqual(view.arrival,[stop.x,stop.z]);
    assert.equal(world.collides(stop.x,stop.z,.55),false);
    assert.equal(world.placeAt(stop.x,stop.z),stop.name);
  }
  const beds=scene.getObjectByName('Junior School Garden');
  assert.equal(world.map.features.find(f=>f.id===garden.id).polygons.length,3);
  const frontage=scene.getObjectByName('Junior School garden frontage');
  assert.ok(frontage.getObjectByName('Magdalen College School / Junior School').isMesh);
  assert.ok(scene.getObjectByName('The Spit timber playground').getObjectByName('The Spit tree-shaded clearing').isMesh);
  const bulbs=beds.getObjectByName('Spring bulbs');
  world.setSeason('spring');
  assert.equal(bulbs.visible,true);
  world.setSeason('summer');
  assert.equal(bulbs.visible,false);
});

test('a low third-person view stays above the ground behind the player on a slope', () => {
  const heightAt=(x,z)=>3+z*.18;
  const camera=new THREE.PerspectiveCamera();
  const rig=new CameraRig(camera,{collides:()=>false,heightAt});
  const player={pos:new THREE.Vector3(0,heightAt(0,0),0),avatar:{root:{}}};
  rig.pitch=-.235;
  for(const distance of [6.5,18]) {
    rig.dist=distance;
    rig.update(player);
    const {x,y,z}=camera.position;
    assert.ok(y>=heightAt(x,z)+.34);
  }
});

test('the Cowley Place view opens beside the rose garden and its lawn path stays playable', () => {
  const garden=at('school-frontage'), view=world.views.find(v=>v.id===garden.id);
  assert.deepEqual(view.arrival,[garden.x,garden.z]);
  assert.ok(!world.collides(garden.x,garden.z,.65));
  assert.ok(world.collides(.41,83.53),'north looped railing');
  assert.ok(world.collides(-.76,95.7),'south looped railing');
  for(let x=-.9;x<5.2;x+=.15) assert.ok(!world.collides(x,86,.45),'warm path crosses the garden');
});

test('street links land at their intended viewpoints and the public garden approach is playable', () => {
  for (const place of streetPlaces) {
    assert.ok(data.buildings.some(b=>b.id===place.footprint),place.name);
    const view=world.views.find(v=>v.id===place.id);
    assert.deepEqual(view.arrival,[place.x,place.z],place.name+' has its original, unobstructed arrival');
    assert.equal(view.pitch,place.pitch);
  }
  // The first two legs pass through the side opening. The final leg ends at
  // the neighbouring building's door, where that footprint blocks movement.
  const {p}=data.roads.find(r=>r.id==='w992042275');
  for (let i=2;i<p.length-2;i+=2) {
    const dx=p[i]-p[i-2], dz=p[i+1]-p[i-1], count=Math.ceil(Math.hypot(dx,dz)/.1);
    for (let j=0;j<=count;j++) {
      assert.ok(!world.collides(p[i-2]+dx*j/count,p[i-1]+dz*j/count),'the public path is clear');
    }
  }
  assert.ok(!world.collides(-170.3,-153.9),'the arch has open space behind the iron leaves');
  assert.ok(world.collides(-172.6,-155.4),'the adjacent stone pier is solid');
});

test('St Hilda’s map visits and shared links use four clear exterior viewpoints', () => {
  for (const f of data.mapFeatures.filter(feature=>feature.kind==='college')) {
    const p=at(f.id), view=world.views.find(v=>v.id===f.id);
    assert.deepEqual(view.arrival,[p.x,p.z]);
    assert.equal(view.pitch,p.pitch);
    assert.ok(view.arc>0 && view.arc<.25);
    assert.ok(!world.collides(p.x,p.z,.65));
    const dx=f.x-p.x, dz=f.z-p.z;
    assert.ok((-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/Math.hypot(dx,dz)>.78,
      f.name+' is ahead of the arriving player');
  }
});

test('the shared world keeps a continuous route under the lodge from Cowley Place to the gardens', () => {
  const walk=[[-14,113],[-21,112.6],[-26,111.7],[-31,111.2],[-38,109.5],[-44,108],[-47.4,103]];
  for (let i=1;i<walk.length;i++) {
    const [ax,az]=walk[i-1], [bx,bz]=walk[i];
    const steps=Math.ceil(Math.hypot(bx-ax,bz-az)/.25);
    for (let j=0;j<=steps;j++) {
      const x=ax+(bx-ax)*j/steps, z=az+(bz-az)*j/steps;
      assert.ok(!world.collides(x,z,.4),`blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
  }
  assert.ok(world.collides(-28,120),'the occupied lodge behind the arcade is solid');
});

test('all static imports from the actual browser entry resolve before it requests its first DOM element', async () => {
  const reachedDOM = new Error('Browser module graph loaded.');
  globalThis.document = { getElementById() { throw reachedDOM; } };
  try { await assert.rejects(import(mainURL), error => error === reachedDOM); }
  finally { delete globalThis.document; }
});

function controls(t, touch) {
  const elements = new Map();
  class Control extends EventTarget {
    style = {};
    classList = {toggle() {}, remove() {}};
    getBoundingClientRect() { return {left: 0, top: 0, width: 108, height: 108}; }
  }
  function element(id) {
    if (!elements.has(id)) elements.set(id, new Control());
    return elements.get(id);
  }
  const window = new EventTarget();
  globalThis.addEventListener = window.addEventListener.bind(window);
  globalThis.document = {getElementById: element};
  globalThis.matchMedia = () => ({matches: touch});
  t.after(() => {
    delete globalThis.addEventListener;
    delete globalThis.document;
    delete globalThis.matchMedia;
  });
  const canvas = element('scene');
  const input = new Input(canvas);
  input.enabled = true;
  function send(el, type, data = {}) {
    const e = Object.assign(new Event(type, {cancelable: true}), data);
    el.dispatchEvent(e);
  }
  const finger = (id, type, x, y, identifier = 1) => send(element(id), type, {
    changedTouches: [{identifier, clientX: x, clientY: y}],
  });
  return {input, element, canvas, window, send, finger};
}

function newPlayer() {
  const p = new Player(world, lookFor(0));
  p.place(world.spawn.x, world.spawn.z, world.heightAt(world.spawn.x, world.spawn.z), Math.PI);
  return p;
}

test('keyboard movement crosses both mapped White Bridges, with water beside each deck', t => {
  const {input, window, send} = controls(t, false);
  const p = newPlayer();
  const bridges = world.map.bridges.filter(b => b.white);
  assert.equal(bridges.length, 2);
  send(window, 'keydown', {code:'KeyW'});
  send(window, 'keydown', {code:'ShiftLeft'});
  for (const b of bridges) {
    const yaw = Math.atan2(-b.c,-b.s);
    const start = b.length/2 + .6;
    p.place(b.x-b.c*start,b.z-b.s*start,0,yaw+Math.PI);
    let peak = 0;
    for (let frame=0; frame<Math.ceil((b.length+4)/6.8/dt)+20; frame++) {
      p.update(dt,input,yaw);
      peak = Math.max(peak,p.pos.y);
    }
    assert.ok(peak > .85, 'walk up the arched deck');
    assert.ok((p.pos.x-b.x)*b.c + (p.pos.z-b.z)*b.s > b.length/2, b.id+' carries the player to the opposite bank');
    assert.ok(world.collides(b.x-b.s*(b.width/2+2),b.z+b.c*(b.width/2+2)), 'water beside the bridge blocks walking');
  }
  send(window,'keyup',{code:'KeyW'});
  p.place(world.spawn.x,world.spawn.z);
  send(window,'keydown',{code:'Space'});
  p.update(dt,input,0);
  assert.ok(p.vy>0);
  for (let i=0; i<120; i++) p.update(dt,input,0);
  assert.ok(p.onGround);
});

test('touch supports simultaneous steering, looking, sprinting, jumping and riding', t => {
  const {input, window, send, finger} = controls(t, true);
  const p = newPlayer();
  const field = at('school-field');
  p.place(field.x,field.z);
  input.onAction = action => { if (action === 'act') p.setRiding(!p.riding); };
  finger('stick', 'touchstart', 54, -20);
  finger('scene', 'touchstart', 200, 90, 2);
  finger('scene', 'touchmove', 210, 95, 2);
  assert.deepEqual(input.takeLook(), [18,9]);
  assert.equal(input.moveY,1);
  finger('t-run','touchstart',0,0,3);
  finger('t-act','touchstart',0,0,4);
  for (let i = 0; i < 120; i++) p.update(dt,input,0);
  assert.ok(p.bike.visible && p.speed > 7 && p.pos.z < field.z - 8);
  finger('t-jump','touchstart',0,0,5);
  p.update(dt,input,0);
  assert.ok(p.vy > 0);
  finger('stick','touchcancel',54,0);
  assert.equal(input.moveY,0);
  assert.equal(input.sprint,true);
  send(window,'blur');
  assert.equal(input.sprint,false);
  assert.deepEqual(input.takeLook(),[0,0]);
});

test('every outfit builds an animated avatar and both camera modes follow the real player', () => {
  const p = newPlayer(), cam = new THREE.PerspectiveCamera();
  const rig = new CameraRig(cam,world);
  for (let i = 0; i < outfits.length; i++) {
    p.avatar.setLook(lookFor(i));
    p.avatar.animate(dt,3,true,false);
    const box = new THREE.Box3().setFromObject(p.avatar.root);
    assert.ok(!box.isEmpty() && Number.isFinite(box.max.y) && box.max.y > 1.4);
  }
  rig.look(4,5,false);
  rig.zoom(-40);
  rig.update(p);
  assert.ok(p.avatar.root.visible && cam.position.distanceTo(p.pos) > 2);
  rig.first = true;
  rig.update(p);
  assert.equal(p.avatar.root.visible,false);
  assert.equal(cam.position.x,p.pos.x);
  assert.equal(cam.position.z,p.pos.z);
  assert.ok(cam.position.y > p.pos.y + 1);
  rig.first = false;
  rig.update(p);
  assert.equal(p.avatar.root.visible,true);
});

test('all fast-travel destinations are walkable and connected to spawn on the collision map', () => {
  const minX=Math.ceil(world.bounds.minX),maxX=Math.floor(world.bounds.maxX);
  const minZ=Math.ceil(world.bounds.minZ),maxZ=Math.floor(world.bounds.maxZ);
  const width = maxX - minX + 1, height = maxZ - minZ + 1;
  const seen = new Uint8Array(width * height);
  const index = (x,z) => (z-minZ)*width + x-minX;
  const queue = [[Math.round(world.spawn.x),Math.round(world.spawn.z)]];
  seen[index(...queue[0])] = 1;
  for (let head = 0; head < queue.length; head++) {
    const [x,z] = queue[head];
    for (const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      const nx = x+dx, nz = z+dz;
      if (nx<minX || nx>maxX || nz<minZ || nz>maxZ || seen[index(nx,nz)]) continue;
      if (world.collides(nx,nz) || world.collides(x+dx/2,z+dz/2)) continue;
      seen[index(nx,nz)] = 1;
      queue.push([nx,nz]);
    }
  }
  for (const p of world.landmarks) {
    assert.equal(world.collides(p.x,p.z),false,p.name + ' destination is unobstructed');
    assert.equal(seen[index(Math.round(p.x),Math.round(p.z))],1,p.name + ' is reachable on foot');
  }
});

test('the landmark run requires checkpoints in order, stores improvements, and guide travel ends a run', t => {
  const ids = ['white-bridges','school-house','pavilion'];
  const hud = new Map();
  globalThis.document = {querySelector(selector) {
    if (!hud.has(selector)) hud.set(selector, {});
    return hud.get(selector);
  }};
  t.after(() => { delete globalThis.document; });
  const records = [], messages = [];
  const run = createRun(new THREE.Scene(),world, m => messages.push(m), ms => records.push(ms), null);
  run.start();
  run.update(.25,at(ids[2]));
  assert.equal(hud.get('#race-place').textContent,at(ids[0]).name);
  ids.forEach(id => run.update(.5,at(id)));
  assert.ok(!run.active && hud.get('#race').hidden);
  assert.deepEqual(records, [1750]);
  run.start();
  ids.forEach(id => run.update(1,at(id)));
  assert.deepEqual(records,[1750]);

  // Exercise the actual entrypoint's visit callback without starting a WebGL renderer.
  const main = readFileSync(mainURL,'utf8');
  const callback = main.match(/const guide = createGuide\(world,\s*(p\s*=>\s*\{[\s\S]*?\n\s*\}),/);
  assert.ok(callback, 'locate the Visit landmark action wired to createGuide');
  const action = new Function('run','enter','place','updateHud','toast','return (' + callback[1] + ')')(
    run, () => {}, () => assert.equal(run.active,false,'cancel before relocating the player'), () => {}, () => {},
  );
  assert.equal(typeof createGuide,'function');
  run.start();
  run.update(.2,at(ids[0]));
  action(at(ids[1]));
  run.update(.1,at(ids[1]));
  run.update(.1,at(ids[2]));
  assert.equal(run.active,false);
  assert.equal(records.length,1);
  assert.equal(run.best,1750);
});
