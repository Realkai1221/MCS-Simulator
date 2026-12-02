import * as THREE from 'three';
import {courtPlatforms} from './christ-church-courts.js';
import {buildingUniforms} from './geom.js';
import {SportsNet} from './sports-net.js';

// Oxford planning approval 14/00822/FUL specifies moss-green mesh and LED
// floodlights with zero upward light. The number and spacing here are estimates.
export function drawChristChurchCourtFixtures(scene,art,courts,terrain) {
  const platforms=courtPlatforms(courts);
  if(!platforms.length) return [];
  const screens=new SportsNet(), lenses=[], obstacles=[];
  const steel='#355441', wire='#446648', zinc='#777e78';
  for(const {frame,halfLength,halfWidth} of platforms) {
    const c=Math.cos(frame.angle), s=Math.sin(frame.angle), yaw=[0,-frame.angle,0];
    const plan=(u,v)=>[frame.x+u*c-v*s,frame.z+u*s+v*c];
    function at(u,v,height) {
      const [x,z]=plan(u,v);
      return [x,terrain.height(x,z)+height,z];
    }
    function footprint(u0,v0,u1,v1) {
      obstacles.push([[plan(u0,v0),plan(u1,v0),plan(u1,v1),plan(u0,v1)]]);
    }

    // Free-ended backstops leave the end corners open for play on both surfaces.
    const span=halfWidth-2.15, bays=Math.ceil(2*span/2.7), top=3.05;
    for(const end of [-1,1]) {
      const u=end*(halfLength+.12);
      for(let bay=0;bay<=bays;bay++) {
        const v=span*(2*bay/bays-1);
        art.beam(at(u,v,.04),at(u,v,top+.045),.08,.08,steel);
        if(bay===bays) continue;
        const next=span*(2*(bay+1)/bays-1);
        screens.panel(at(u,v,.12),at(u,next,.12),at(u,next,top),at(u,v,top),.064,wire);
        for(const h of [.14,1.02,top]) art.beam(at(u,v,h),at(u,next,h),.031,.028,steel);
      }
      footprint(u-.05,-span-.05,u+.05,span+.05);
    }

    // Put the masts on the two outer sidelines, leaving the strip between the
    // platforms open. The standalone eastern fast court faces west into play.
    const other=platforms.find(p=>p.frame!==frame);
    const outside=other ? Math.sign(-(frame.x-other.frame.x)*s+(frame.z-other.frame.z)*c) :
      (frame.id==='w925232319'?1:-1)*Math.sign(-s);
    const v=(outside||1)*(halfWidth+.36);
    for(const end of [-1,1]) {
      const u=end*halfLength*.66, [x,ground,z]=at(u,v,0), height=7.25;
      function mastPoint(du,dv,h) {
        const [px,pz]=plan(u+du,v+dv);
        return [px,ground+h,pz];
      }
      art.box(x,ground+.09,z,.42,.18,.42,'#939384',yaw);
      art.box(x,ground+1.26,z,.15,2.28,.15,zinc,yaw);
      art.box(x,ground+(height+2.36)/2,z,.109,height-2.36,.109,zinc,yaw);
      const armInside=-Math.sign(v)*.51;
      art.beam(mastPoint(0,0,height),mastPoint(0,armInside,height),.09,.09,zinc);
      art.beam(mastPoint(0,0,height-.38),mastPoint(0,armInside*.87,height),.045,.045,zinc);
      const [lx,ly,lz]=mastPoint(0,armInside,height+.075);
      art.box(lx,ly,lz,.74,.15,.45,'#48534e',yaw);
      for(const offset of [-.17,.17]) {
        const lo=armInside-.174, hi=armInside+.174;
        const a=mastPoint(offset-.147,lo,height-.004), b=mastPoint(offset+.147,lo,height-.004);
        const c=mastPoint(offset+.147,hi,height-.004), d=mastPoint(offset-.147,hi,height-.004);
        lenses.push(...a,...b,...c,...a,...c,...d);
      }
      footprint(u-.21,v-.21,u+.21,v+.21);
    }
  }
  screens.finish(scene,'Christ Church ball-stop mesh');

  // All optics share one downward-facing mesh. The sky's day/night transition
  // drives the lenses alongside the existing night materials.
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(lenses,3));
  geometry.computeVertexNormals();
  const material=new THREE.MeshLambertMaterial({color:'#dae2dc'});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uCourtNight=buildingUniforms.uNight;
    shader.fragmentShader='uniform float uCourtNight;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.55,1.66,1.64)*uCourtNight;');
  };
  const optics=new THREE.Mesh(geometry,material);
  optics.name='Christ Church sports floodlight lenses';
  scene.add(optics);
  return obstacles;
}
