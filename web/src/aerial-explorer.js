import {AerialCamera} from './aerial-camera.js';
import {bindAerialInput} from './aerial-input.js';
import {createAerialLabels} from './aerial-labels.js';
import {pointInRing,ringOf} from './geom.js';

export function createAerialExplorer(world,camera,{cancel,land}) {
  const byId=id=>document.getElementById(id);
  const canvas=byId('scene'), hud=byId('flight');
  const controller=new AerialCamera(world);
  const controls=bindAerialInput(canvas,controller,{active:()=>!hud.hidden,cancel,land});
  const canvasLabel=canvas.getAttribute('aria-label');
  hud.append(byId('hud').querySelector('.credit').cloneNode(true));
  const labels=createAerialLabels(world,byId('flight-labels'));
  const places=(world.data.mapFeatures || []).flatMap(feature=>feature.polygons.map(rings=>({
    name:feature.name,rings:rings.map(ringOf),
  })));
  let lastX=NaN,lastZ=NaN,untilDescription=0,showNames=true;
  const {focus}=controller;
  const walk=byId('flight-walk');
  function landing() {
    // A roof or river click can use nearby ground; never move the player
    // across the district if there is no walkable surface near the reticle.
    return world.freeSpot(focus.x,focus.z,12);
  }
  function describeFocus() {
    const district=places.find(({rings})=>pointInRing(focus.x,focus.z,rings[0]) &&
      !rings.slice(1).some(hole=>pointInRing(focus.x,focus.z,hole)));
    byId('flight-place').textContent=district?.name ?? world.placeAt(focus.x,focus.z);
    const spot=landing();
    walk.disabled=!spot;
    walk.title=spot?'Walk at the selected location':'Aim at open ground to walk here';
    walk.lastElementChild.textContent=!spot ? 'No landing' :
      Math.hypot(spot[0]-focus.x,spot[1]-focus.z)>.5 ? 'Walk nearby' : 'Walk here';
    lastX=focus.x;lastZ=focus.z;
  }
  function update(dt) {
    controls.update(dt);
    controller.update(camera);
    labels.update(camera,canvas.clientWidth,canvas.clientHeight);
    untilDescription-=dt;
    if (untilDescription<=0 && (lastX!==focus.x || lastZ!==focus.z)) {
      describeFocus();
      untilDescription=.10;
    }
  }
  function show(x,z,yaw,backLabel) {
    controller.start(x,z,yaw);
    lastX=lastZ=NaN;
    untilDescription=0;
    hud.hidden=false;
    byId('flight-back').lastElementChild.textContent=backLabel;
    canvas.classList.add('fly-camera');
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','Interactive 3D campus map');
    canvas.setAttribute('aria-describedby','flight-help');
    canvas.focus({preventScroll:true});
    update(0);
  }
  function hide() {
    hud.hidden=true;
    controls.reset();
    canvas.classList.remove('fly-camera');
    canvas.removeAttribute('tabindex');
    canvas.removeAttribute('aria-describedby');
    canvas.setAttribute('aria-label',canvasLabel);
  }
  byId('flight-back').addEventListener('click',cancel);
  walk.addEventListener('click',land);
  byId('flight-left').addEventListener('click',()=>controller.turn(Math.PI/8));
  byId('flight-right').addEventListener('click',()=>controller.turn(-Math.PI/8));
  byId('flight-in').addEventListener('click',()=>controller.zoom(.78));
  byId('flight-out').addEventListener('click',()=>controller.zoom(1/.78));
  byId('flight-names').addEventListener('click',event=>{
    showNames=!showNames;
    labels.setVisible(showNames);
    event.currentTarget.setAttribute('aria-pressed',String(showNames));
  });
  return {controller,show,hide,update,landing};
}
