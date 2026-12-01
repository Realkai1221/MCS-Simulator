import * as THREE from 'three';
import { createWorld } from './world.js';
import { createAtmosphere } from './atmosphere.js';
import { Player, CameraRig } from './player.js';
import { Input } from './input.js';
import { createGuide } from './guide.js';
import { outfits, lookFor, createPortrait } from './outfits.js';
import { createNetwork } from './network.js';
import { createPeers } from './peers.js';
import { createRun } from './run.js';
import { paintIcons } from './icons.js';

const $ = id => document.getElementById(id);
const bind = (id, fn) => $(id).addEventListener('click', fn);
const all = q => [...document.querySelectorAll(q)];
const panel = $('panel');
const views = [
  {name:'School Field', eye:[37,18,37], target:[-23,8,-33]},
  {name:'The White Bridges', eye:[46,12,25], target:[-16,3,-15]},
  {name:'School House', eye:[19,9,-14], target:[-17,8,-46]},
];
function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('mcs-campus-v1-' + key)) ?? fallback; }
  catch { return fallback; }
}
function save(key,value) {
  try { localStorage.setItem('mcs-campus-v1-' + key, JSON.stringify(value)); } catch { /* Storage is optional. */ }
}
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'),3200);
}
function boot() {
  const scene = new THREE.Scene();
  const world = createWorld(scene);
  const renderer = new THREE.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance'});
  const coarse = matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.65));
  renderer.shadowMap.enabled = !coarse;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const camera = new THREE.PerspectiveCamera(47,1,.11,1100);
  const atmosphere = createAtmosphere(scene,renderer);
  const input = new Input($('scene'));
  input.allowLock = false;
  const initialOutfit = read('outfit',0);
  let outfit = Number.isInteger(initialOutfit) && outfits[initialOutfit] ? initialOutfit : 0;
  const player = new Player(world,lookFor(outfit));
  scene.add(player.object);
  const rig = new CameraRig(camera,world);
  rig.dist = 5.1;
  rig.pitch = .22;
  function place(x,z,yaw) {
    player.place(x,z,world.heightAt(x,z),yaw + Math.PI);
    rig.yaw = yaw;
    rig.update(player);
  }
  function atStart() {
    player.setRiding(false);
    place(world.spawn.x,world.spawn.z,world.spawn.yaw);
  }
  atStart();
  const peers = createPeers(scene, world);
  let room = {state:'offline',count:0};
  let joining = false;
  const network = createNetwork({
    onStatus(info) { room=info; joining = info.state === 'connecting' || info.state === 'reconnecting'; updateRoom(); },
    onPlayers(list) {
      if (joining && list.some(p => Math.hypot(p.x-player.pos.x,p.z-player.pos.z) < 1)) {
        // Stagger arrivals so they can see each other even before anyone moves.
        for (let i=0; i<24; i++) {
          const theta = i * 2.4, r = 1.8 + .19*i;
          const x = player.pos.x + r*Math.cos(theta), z = player.pos.z + r*Math.sin(theta);
          if (world.collides(x,z) || list.some(p => Math.hypot(p.x-x,p.z-z) < 1.2)) continue;
          place(x,z,rig.yaw);
          broadcast();
          break;
        }
      }
      peers.set(list);
    },
  });
  let screen = 'title', openSection = null, viewIndex = 0, orbit = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const storedVisits = read('visited',[]);
  const visited = new Set(Array.isArray(storedVisits) ? storedVisits : []);
  let portrait = null, light = 'day', photo = false;
  const best = read('best',null);
  const run = createRun(scene,world,toast,v => save('best',v),Number.isFinite(best) ? best : null);
  const guide = createGuide(world,p => {
    run.stop();
    enter(false);
    const yaw = p.id === 'pavilion' ? Math.PI : 0;
    place(p.x,p.z,yaw);
    updateHud();
    toast(p.name);
  });

  function updateRoom() {
    const online = room.state === 'online';
    const pending = ['connecting','reconnecting'].includes(room.state);
    const active = online || pending;
    $('session-label').textContent = online ? room.count + ' online' : pending ? 'Connecting…' : 'Solo';
    $('session').querySelector('.dot').classList.toggle('online',online);
    $('solo').setAttribute('aria-pressed',String(!active));
    $('shared').setAttribute('aria-pressed',String(active));
    const message = {offline:'Explore on your own, or join the shared campus.',connecting:'Joining the shared campus…',reconnecting:'Reconnecting to the shared campus…',online:room.count === 1 ? 'You are the first explorer here.' : room.count + ' explorers are on campus.',full:'The shared campus is full. You can try again or continue solo.',unavailable:'Multiplayer is unavailable on this host. You can keep exploring solo.'};
    $('room-status').textContent = message[room.state];
    if (room.state === 'unavailable' || room.state === 'full') toast(message[room.state]);
  }
  function setLight(key) {
    light = ['morning','day','evening'].includes(key) ? key : 'day';
    atmosphere.setTime(light);
    all('[data-time]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.time === light)));
    save('light',light);
  }
  function adjustInput() {
    input.enabled = screen === 'play' && !panel.open;
    input.reset();
    $('touch').hidden = !(coarse && input.enabled);
  }
  function closePanel() { if (panel.open) panel.close(); openSection = null; adjustInput(); }
  function showPanel(section) {
    openSection = section;
    for (const s of ['guide','character','settings']) $(s+'-section').hidden = s !== section;
    panel.classList.toggle('wide',section === 'guide');
    if (!panel.open) panel.showModal();
    adjustInput();
    if (section === 'guide') guide.refresh(screen === 'play' ? player.pos : null, player.yaw, visited);
    if (section === 'character') {
      portrait ||= createPortrait($('avatar-canvas'));
      portrait(outfit);
    }
    if (section === 'settings') {
      updateRoom();
      $('start-run').lastChild.textContent = run.active ? ' End run' : ' Landmark run';
      $('start-run').title = run.best === null ? 'Visit three checkpoints' : 'Personal best ' + (run.best/1000).toFixed(1) + ' s';
    }
  }
  function enter(shared) {
    screen = 'play';
    closePanel();
    $('landing').hidden = true;
    $('hud').hidden = false;
    player.object.visible = true;
    rig.update(player);
    adjustInput();
    if (shared) { broadcast(); network.connect(); }
  }
  function title() {
    screen = 'title';
    closePanel();
    $('hud').hidden = true;
    $('landing').hidden = false;
    run.stop();
    network.disconnect();
    atStart();
    rig.first = false;
    player.object.visible = false;
    $('enter').focus({preventScroll:true});
  }
  function selectView(delta) {
    viewIndex = (viewIndex + delta + views.length) % views.length;
    orbit = 0;
    $('view-name').textContent = views[viewIndex].name;
    $('view-count').textContent = '0'+(viewIndex+1)+' / 0'+views.length;
  }
  function nextOutfit(id) {
    outfit = id;
    save('outfit',id);
    player.avatar.setLook(lookFor(id));
    all('#outfits button').forEach((b,i) => b.setAttribute('aria-pressed',String(i===id)));
    portrait?.(id);
    broadcast();
  }
  for (const [i,[name,color]] of outfits.entries()) {
    const b = document.createElement('button'), swatch=document.createElement('span');
    swatch.className = 'swatch'; swatch.style.backgroundColor = color;
    b.append(swatch,name);
    b.setAttribute('aria-pressed',String(i===outfit));
    b.addEventListener('click',() => nextOutfit(i));
    $('outfits').append(b);
  }
  function action(a) {
    if (screen !== 'play' || panel.open) return;
    switch(a) {
      case 'menu': showPanel('settings'); break;
      case 'map': showPanel('guide'); break;
      case 'act': case 'bike': player.setRiding(!player.riding); toast(player.riding?'On your bike':'Back on foot'); break;
      case 'view': rig.first = !rig.first; break;
      case 'photo': photo = true; break;
      case 'run': if (run.active) {run.stop(); toast('Run ended');} else run.start(); break;
    }
  }
  input.onAction = action;
  bind('enter',() => enter(false));
  bind('join-title',() => enter(true));
  bind('solo',() => network.disconnect());
  bind('shared',() => { broadcast(); network.connect(); });
  bind('next',() => selectView(1));
  bind('previous',() => selectView(-1));
  bind('session',() => showPanel('settings'));
  bind('settings-button',() => showPanel('settings'));
  bind('return-title',title);
  bind('start-run',() => { closePanel(); action('run'); });
  bind('save-photo',() => { closePanel(); photo = true; });
  all('.guide-open').forEach(b => b.addEventListener('click',() => showPanel('guide')));
  all('.character-open').forEach(b => b.addEventListener('click',() => showPanel('character')));
  all('.close').forEach(b => b.addEventListener('click',closePanel));
  all('[data-time]').forEach(b => b.addEventListener('click',() => setLight(b.dataset.time)));
  panel.addEventListener('close',() => {openSection=null;adjustInput();});
  panel.addEventListener('click',e => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closePanel();
  });
  addEventListener('keydown',e => { if (!e.defaultPrevented && !e.repeat && panel.open && e.code === 'KeyM' && openSection === 'guide') { e.preventDefault(); closePanel(); } });
  function updateHud() {
    let nearest = world.landmarks[0], distance = Infinity;
    for (const p of world.landmarks) {
      const d = Math.hypot(p.x-player.pos.x,p.z-player.pos.z);
      if (d < distance) { nearest=p; distance=d; }
    }
    $('place').textContent = nearest.name;
    if (distance < 5.5 && !visited.has(nearest.id)) {
      visited.add(nearest.id); save('visited',[...visited]);
      toast('Discovered · ' + nearest.name);
    }
    guide.drawMini(player.pos,player.yaw);
  }
  function broadcast() {
    network.update({x:player.pos.x,y:player.pos.y,z:player.pos.z,yaw:player.yaw,moving:input.enabled && player.speed>.15,bike:player.riding,avatar:outfit});
  }
  function snapshot() {
    photo = false;
    renderer.domElement.toBlob(blob => {
      if (!blob) { toast('This browser could not save the photo.'); return; }
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'mcs-oxford-'+Date.now()+'.png'; document.body.append(a);
      a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),10000);
      toast('Campus photo saved');
    },'image/png');
  }
  const eye = new THREE.Vector3(), target = new THREE.Vector3();
  function flyover(dt) {
    const view=views[viewIndex];
    if (!reduced.matches && !panel.open) orbit += dt*.055;
    eye.fromArray(view.eye);
    target.fromArray(view.target);
    const angle = Math.sin(orbit)*.10, dx=eye.x-target.x, dz=eye.z-target.z;
    eye.x = target.x+dx*Math.cos(angle)+dz*Math.sin(angle);
    eye.z = target.z+dz*Math.cos(angle)-dx*Math.sin(angle);
    camera.position.copy(eye);
    camera.lookAt(target);
  }
  function resize() {
    const w=innerWidth,h=innerHeight;
    renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
    if (openSection === 'character') portrait?.(outfit);
  }
  resize();
  addEventListener('resize',resize);
  setLight(read('light','day'));
  updateRoom();
  player.object.visible=false;
  let last=performance.now(), hudIn=0;
  function frame(now) {
    const elapsed = Math.max(0,(now-last)/1000), dt=Math.min(.06,elapsed);
    last=now;
    if (screen==='title') flyover(dt);
    else {
      if (!panel.open) {
        const [dx,dy]=input.takeLook();
        rig.look(dx,dy,false);
        rig.yaw += (Number(input.keys.has('KeyQ'))-Number(input.keys.has('KeyE')))*1.8*dt;
        const zoom=input.takeWheel(); if(zoom) rig.zoom(zoom);
        player.update(dt,input,rig.yaw);
        rig.update(player);
        run.update(elapsed,player.pos);
        hudIn-=dt;
        if (hudIn<=0) { updateHud(); hudIn=.14; }
      }
      broadcast();
      peers.update(dt,player.pos);
    }
    atmosphere.update(dt,screen==='title'?target:player.pos);
    renderer.render(scene,camera);
    if (photo) snapshot();
    requestAnimationFrame(frame);
  }
  flyover(0);
  renderer.render(scene,camera);
  $('enter').disabled=false;
  $('loading').textContent='';
  requestAnimationFrame(frame);
}
paintIcons();
try { boot(); }
catch (error) {
  console.error(error);
  $('loading').textContent='The 3D view needs WebGL 2. Enable hardware acceleration or open the simulator in a WebGL-capable browser.';
  $('enter').disabled=true;
  for (const b of all('#landing button')) b.disabled=true;
}
