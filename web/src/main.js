import * as THREE from 'three';
import { createWorld } from './world.js';
import { loadTerrain } from './terrain.js';
import { updateGlazing } from './world-art.js';
import { Env, londonMonth, seasonFor } from './env.js';
import { createTimeControls } from './time-controls.js';
import { Player, CameraRig } from './player.js';
import { Input } from './input.js';
import { createGuide } from './guide.js';
import { createAerialExplorer } from './aerial-explorer.js';
import { outfits, lookFor, createPortrait } from './outfits.js';
import { createNetwork } from './network.js';
import { createPeers } from './peers.js';
import { createRun } from './run.js';
import { paintIcons } from './icons.js';

const $ = id => document.getElementById(id);
const bind = (id, fn) => $(id).addEventListener('click', fn);
const all = q => [...document.querySelectorAll(q)];
const panel = $('panel');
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
async function boot() {
  const [response,terrain] = await Promise.all([fetch('./data/world.json'), loadTerrain()]);
  if (!response.ok) throw new Error('Could not load the Oxford map (' + response.status + '). Reload to retry.');
  const data = await response.json();
  const coarse = matchMedia('(pointer: coarse)').matches;
  const quality = coarse ? 'low' : 'high';
  const gardenView = ['#junior-school-garden','#junior-playground'].includes(location.hash);
  const season = location.hash==='#christ-church-football' ? 'winter' : read('season',gardenView?'spring':'summer');
  const effectiveSeason = key => key === 'live' ? seasonFor(londonMonth()) : key;
  const renderer = new THREE.WebGLRenderer({canvas:$('scene'),antialias:!coarse,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse ? 1.15 : 1.6));
  renderer.shadowMap.enabled = !coarse;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const world = createWorld(scene, data, {quality, season:effectiveSeason(season), terrain});
  const views = world.views;
  const camera = new THREE.PerspectiveCamera(53,1,.18,3200);
  const env = new Env(scene,renderer,{quality});
  env.weatherMode = read('weather','clear');
  const clock = createTimeControls(env,read,save);
  $('weather').value = env.weatherMode;
  $('weather').addEventListener('change', event => {
    env.weatherMode = event.target.value;
    save('weather',env.weatherMode);
    clock.refresh();
  });
  $('season').value = season;
  $('season').addEventListener('change', event => {
    world.setSeason(effectiveSeason(event.target.value));
    save('season',event.target.value);
    // A seasonal net can be erected where someone was standing.
    if (world.collides(player.pos.x,player.pos.z)) place(...world.freeSpot(player.pos.x,player.pos.z),rig.yaw);
  });
  const input = new Input($('scene'));
  input.allowLock = true;
  const initialOutfit = read('outfit',0);
  let outfit = Number.isInteger(initialOutfit) && outfits[initialOutfit] ? initialOutfit : 0;
  const player = new Player(world,lookFor(outfit));
  scene.add(player.object);
  const rig = new CameraRig(camera,world);
  rig.dist = 6.5;
  rig.pitch = .22;
  function place(x,z,yaw=rig.yaw,pitch=rig.pitch) {
    player.place(x,z,world.heightAt(x,z),yaw + Math.PI);
    rig.yaw = yaw;
    rig.pitch = pitch;
    rig.update(player);
  }
  function atStart() {
    player.setRiding(false);
    place(world.spawn.x,world.spawn.z,world.spawn.yaw,world.spawn.pitch);
  }
  function placeAtView(view) {
    if (!view.arrival) return atStart();
    const [x,z]=world.freeSpot(...view.arrival);
    place(x,z,Math.atan2(x-view.lookAt[0],z-view.lookAt[1]),view.pitch);
  }
  atStart();
  const peers = createPeers(scene, world);
  let room = {state:'offline',count:0};
  let joining = false, remotePlayers = [];
  let preferOnline = read('online',true) !== false;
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
      remotePlayers = list;
      peers.set(list);
    },
  });
  let screen = 'title', openSection = null, viewIndex = 0, orbit = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const storedVisits = read('visited',[]);
  const visited = new Set(Array.isArray(storedVisits) ? storedVisits.map(id=>id==='junior-playground'?'the-spit':id) : []);
  let portrait = null, photo = false;
  const best = read('oxford-route-best',null);
  const run = createRun(scene,world,toast,v => save('oxford-route-best',v),Number.isFinite(best) ? best : null);
  const flyoverHash=/^#flyover(?:\/([a-z0-9-]+))?$/;
  let flightOrigin=null;
  const flight=createAerialExplorer(world,camera,{cancel:()=>leaveFlight(true),land:landFromFlight});
  const guide = createGuide(world,p => {
    run.stop();
    enter(false);
    place(p.x,p.z,p.yaw,p.pitch);
    updateHud();
    toast(p.name);
  },p=>openFlight(p,true));

  function openFlight(point,fromMap=false) {
    if (screen==='flight') return;
    flightOrigin={screen,fromMap};
    screen='flight';
    closePanel();
    $('landing').hidden=true;
    $('hud').hidden=true;
    camera.fov=53; camera.updateProjectionMatrix();
    flight.show(point.x,point.z,fromMap?0:rig.yaw,fromMap?'Back to map':flightOrigin.screen==='play'?'Back to game':'Title screen');
    broadcast();
  }
  function leaveFlight(reopen,clearLink=true) {
    if (screen!=='flight') return;
    const origin=flightOrigin;
    flightOrigin=null;
    flight.hide();
    flight.controller.restoreProjection(camera);
    if(clearLink && flyoverHash.test(location.hash)) history.replaceState(history.state,'',location.pathname+location.search);
    if (origin.screen==='play') enter(false);
    else {
      screen='title';
      $('landing').hidden=false;
      player.object.visible=false;
      adjustInput();
      flyover(0);
      $('enter').focus({preventScroll:true});
    }
    if (reopen && origin.fromMap) {
      guide.focusAt(flight.controller.focus.x,flight.controller.focus.z);
      showPanel('guide');
    }
  }
  function landFromFlight() {
    if (screen!=='flight') return;
    const spot=flight.landing();
    if (!spot) { toast('Aim at open ground to start walking.'); return; }
    const join=flightOrigin.screen==='title' && preferOnline;
    run.stop();
    leaveFlight(false);
    player.setRiding(false);
    place(...spot,flight.controller.yaw);
    enter(join);
    updateHud();
    broadcast();
  }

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
  function adjustInput() {
    input.enabled = screen === 'play' && !panel.open;
    input.reset();
    if (!input.enabled) input.releaseLock();
    $('touch').hidden = !(coarse && input.enabled);
  }
  function closePanel() { if (panel.open) panel.close(); openSection = null; adjustInput(); }
  function showPanel(section) {
    openSection = section;
    for (const s of ['guide','character','settings','time']) $(s+'-section').hidden = s !== section;
    panel.classList.toggle('wide',section === 'guide');
    if (!panel.open) panel.showModal();
    adjustInput();
    if (section === 'guide') guide.refresh(screen === 'play' ? player.pos : null, player.yaw, visited,rig.yaw,run.target,remotePlayers);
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
  let mouseCaptured = false;
  document.addEventListener('pointerlockchange', () => {
    const wasCaptured = mouseCaptured;
    mouseCaptured = document.pointerLockElement === $('scene');
    if (wasCaptured && !mouseCaptured && screen === 'play' && !panel.open) showPanel('settings');
  });
  function enter(shared) {
    screen = 'play';
    camera.fov=60; camera.updateProjectionMatrix();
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
    camera.fov=53; camera.updateProjectionMatrix();
    closePanel();
    $('hud').hidden = true;
    $('landing').hidden = false;
    run.stop();
    network.disconnect();
    atStart();
    selectView(-viewIndex);
    rig.first = false;
    player.object.visible = false;
    $('enter').focus({preventScroll:true});
  }
  function selectView(delta) {
    viewIndex = (viewIndex + delta + views.length) % views.length;
    orbit = 0;
    $('view-name').textContent = views[viewIndex].name;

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
      case 'north': guide.toggleNorth(); break;
      case 'time': showPanel('time'); break;
      case 'act': case 'bike': player.setRiding(!player.riding); toast(player.riding?'On your bike':'Back on foot'); break;
      case 'view': rig.first = !rig.first; break;
      case 'photo': photo = true; break;
      case 'run': if (run.active) {run.stop(); toast('Run ended');} else run.start(); break;
    }
  }
  input.onAction = action;
  bind('enter',() => enter(preferOnline));
  bind('join-title',() => {preferOnline=true; save('online',true); enter(true);});
  bind('solo',() => {preferOnline=false; save('online',false); network.disconnect();});
  bind('shared',() => { preferOnline=true; save('online',true); broadcast(); network.connect(); });
  function browseView(delta) {
    selectView(delta);
    placeAtView(views[viewIndex]);
  }
  bind('next',() => browseView(1));
  bind('previous',() => browseView(-1));
  bind('session',() => showPanel('settings'));
  bind('settings-button',() => showPanel('settings'));
  bind('return-title',title);
  bind('start-run',() => { closePanel(); action('run'); });
  bind('save-photo',() => { closePanel(); photo = true; });
  bind('explore-overhead',()=>openFlight(player.pos));
  all('.guide-open').forEach(b => b.addEventListener('click',() => showPanel('guide')));
  all('.character-open').forEach(b => b.addEventListener('click',() => showPanel('character')));
  all('.close').forEach(b => b.addEventListener('click',closePanel));
  for (const id of ['clock','title-time','settings-time']) bind(id,() => showPanel('time'));
  panel.addEventListener('close',() => {openSection=null;adjustInput();});
  panel.addEventListener('click',e => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) closePanel();
  });
  addEventListener('keydown',e => { if (!e.defaultPrevented && !e.repeat && panel.open && ((e.code === 'KeyM' && openSection === 'guide') || (e.code === 'KeyT' && openSection === 'time'))) { e.preventDefault(); closePanel(); } });
  function updateHud() {
    let nearest = world.landmarks[0], distance = Infinity;
    for (const p of world.landmarks) {
      const d = Math.hypot(p.x-player.pos.x,p.z-player.pos.z);
      if (d < distance) { nearest=p; distance=d; }
    }
    const location = world.placeAt?.(player.pos.x, player.pos.z);
    const area = world.zoneAt?.(player.pos.x, player.pos.z);
    const name = distance < 16 ? nearest.name : location || area || 'Oxford';
    $('place').textContent = name;
    $('mm-location').textContent = name;
    $('zone').textContent = area && area !== name ? area : 'Oxford';
    if (distance < 5.5 && !visited.has(nearest.id)) {
      visited.add(nearest.id); save('visited',[...visited]);
      toast('Discovered · ' + nearest.name);
    }
    guide.drawMini(player.pos,player.yaw,rig.yaw,run.target,remotePlayers);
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
    if (!reduced.matches && !panel.open) orbit += dt*.045;
    const framing=camera.aspect<1 && view.portrait ? view.portrait : view;
    eye.fromArray(framing.eye);
    target.fromArray(framing.target);
    // Narrow streets and the riverbank have a clear arc for viewing the facade.
    const angle = view.arc===undefined ? orbit : view.arc*Math.sin(orbit);
    const dx=eye.x-target.x, dz=eye.z-target.z;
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
  selectView(0);
  updateRoom();
  player.object.visible=false;
  let last=performance.now(), hudIn=0, clockIn=0;
  function frame(now) {
    const elapsed = Math.max(0,(now-last)/1000), dt=Math.min(.06,elapsed);
    last=now;
    if (screen==='title') flyover(dt);
    else if (screen==='flight') {
      flight.update(dt);
      if (flightOrigin.screen==='play') {
        broadcast();
        peers.update(dt,flight.controller.focus);
      }
    }
    else {
      if (!panel.open) {
        const [dx,dy]=input.takeLook();
        rig.look(dx,dy,false);
        rig.yaw += (Number(input.keys.has('KeyQ'))-Number(input.keys.has('KeyF')))*1.8*dt;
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
    const focus=screen==='flight'?flight.controller.focus:screen==='title'?target:player.pos;
    env.update(dt,focus,camera);
    if(screen==='flight') {
      // Preserve weather contrast at the ground as the map camera pulls back.
      const clearance=Math.max(0,camera.position.distanceTo(focus)-75);
      scene.fog.near+=clearance;
      scene.fog.far+=clearance;
    }
    world.setNight(env.night);
    updateGlazing(env);
    world.river.update(dt,env,renderer,scene,camera,world.waterLevel ?? .03,
      !coarse && !panel.open && (screen!=='flight'||flight.controller.distance<140));
    clockIn -= elapsed;
    if (clockIn <= 0) {
      clock.refresh();
      if (openSection === 'guide') guide.refresh(screen === 'play' ? player.pos : null, player.yaw,visited,rig.yaw,run.target,remotePlayers);
      clockIn = 1;
    }
    renderer.render(scene,camera);
    if (photo) snapshot();
    requestAnimationFrame(frame);
  }
  flyover(0);
  renderer.render(scene,camera);
  $('loading').hidden=!!terrain.bounds;
  if (!terrain.bounds) $('loading').textContent='Elevation data unavailable. Exploring on level ground.';
  document.querySelector('.entry-actions').hidden=false;
  $('title-time').hidden=false;
  $('join-title').hidden=false;
  function openSharedView() {
    // Existing playground links now open the street-facing Junior School scene.
    const hash=location.hash.replace(/^(#(?:flyover\/)?)junior-playground$/, '$1junior-school-garden');
    const flightLink=hash.match(flyoverHash);
    if (flightLink) {
      const id=flightLink[1];
      const destination=id && (world.data.mapFeatures?.find(p=>p.id===id) || world.landmarks.find(p=>p.id===id));
      const start=destination || (screen==='play'?player.pos:world.landmarks.find(p=>p.id==='white-bridges')||world.spawn);
      if (screen==='flight') flight.controller.start(start.x,start.z,0);
      else openFlight(start);
      return;
    }
    if (screen==='flight') leaveFlight(false,false);
    if (location.hash === '#map' || location.hash === '#aerial') {
      showPanel('guide');
      if (location.hash === '#aerial') guide.setAerial(true);
    } else {
      const football=location.hash==='#christ-church-football';
      const id=football?'christ-church-sports-ground':hash.slice(1);
      const index=views.findIndex(view=>view.id===id);
      if (index<0) return;
      if (panel.open) closePanel();
      if (football && $('season').value!=='winter') {
        $('season').value='winter';
        world.setSeason('winter');
      }
      placeAtView(views[index]);
      if (screen === 'title') selectView(index-viewIndex);
    }
  }
  addEventListener('hashchange', openSharedView);
  openSharedView();
  requestAnimationFrame(frame);
}
paintIcons();
boot().catch(error => {
  console.error(error);
  $('loading').hidden=false;
  $('loading').textContent=error.message.includes('WebGL') ? 'WebGL 2 is required. Enable hardware acceleration or try another browser.' : 'The Oxford world could not start. ' + error.message;
  $('enter').disabled=true;
  for (const b of all('#landing button')) b.disabled=true;
});
