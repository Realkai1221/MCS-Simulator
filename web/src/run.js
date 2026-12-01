import * as THREE from 'three';

const seconds = ms => (ms / 1000).toFixed(1) + ' s';
export function createRun(scene, world, notify, save, best) {
  const stages = ['white-bridges', 'school-house', 'pavilion'].map(id => world.landmarks.find(p => p.id === id));
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, .13, 8, 40), new THREE.MeshBasicMaterial({color:0xe3aa48}));
  ring.rotation.x = -Math.PI / 2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.055, .055, 4, 6), new THREE.MeshLambertMaterial({color:0x8d3446}));
  pole.position.y = 2;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.45, .8), new THREE.MeshBasicMaterial({color:0x95394a, side:THREE.DoubleSide}));
  flag.position.set(.72, 3.5, 0);
  group.add(ring,pole,flag);
  scene.add(group);
  let step = -1, elapsed = 0, previous = -1;
  const hud = document.querySelector('#race');
  function target() {
    const p = stages[step];
    group.position.set(p.x, world.heightAt(p.x,p.z)+.16,p.z);
    document.querySelector('#race-place').textContent = p.name;
  }
  function stop() {
    step = -1;
    hud.hidden = true;
    group.visible = false;
  }
  function start() {
    elapsed = 0;
    step = 0;
    previous = -1;
    group.visible = true;
    hud.hidden = false;
    target();
    notify('Landmark run started. Follow the burgundy flags.');
  }
  function update(dt, position) {
    if (step < 0) return;
    elapsed += dt * 1000;
    group.rotation.y += dt;
    const p = stages[step];
    const d = Math.hypot(position.x - p.x, position.z - p.z);
    if (d < 3.1) {
      step++;
      if (step === stages.length) {
        const record = best === null || elapsed < best;
        if (record) { best = elapsed; save(best); }
        stop();
        notify('Run complete in ' + seconds(elapsed) + (record ? ' · Personal best!' : ' · Best ' + seconds(best)));
        return;
      }
      target();
      notify('Next stop · ' + stages[step].name);
    }
    if (Math.floor(elapsed / 100) !== previous) {
      previous = Math.floor(elapsed / 100);
      const next = stages[step];
      document.querySelector('#race-info').textContent = (step + 1) + ' of ' + stages.length + ' · ' + Math.round(Math.hypot(position.x-next.x,position.z-next.z)) + ' m · ' + seconds(elapsed);
    }
  }
  stop();
  return {start,stop,update,get active(){return step >= 0;},get target(){return stages[step] ?? null;},get best(){return best;}};
}
