import * as THREE from 'three';
import {ringOf} from './geom.js';
import {frameOf} from './world-data.js';

// The six surveyed pitch polygons are the marked courts (roughly 24 × 11 m).
export function drawMilhamFord(scene, art, data, ground) {
  const venue = data.mapFeatures?.find(f => f.id === 'milham-ford');
  const ids = new Set(venue?.courtIds);
  const netPositions = [], netUV = [], barriers = [];
  for (const court of data.areas.filter(a => ids.has(a.id))) {
    const frame = frameOf(ringOf(court.r[0])), l = frame.length/2, w = frame.width/2;
    const c = Math.cos(frame.angle), s = Math.sin(frame.angle);
    const at = (u,v,h) => {
      const x=frame.x+u*c-v*s, z=frame.z+u*s+v*c;
      return [x,ground(x,z)+h,z];
    };
    const paint = (u,v,uu,vv) => art.beam(at(u,v,.16),at(uu,vv,.16),.056,.025,'#eceadf');
    // Subdivide the surface so that the baselines and net follow the surveyed ground.
    for (let u = -l; u < l; u += 3) {
      const end = Math.min(u+3,l);
      art.surface([at(u,-w,.125),at(end,-w,.125),at(end,w,.125),at(u,w,.125)],'#598878');
      for(const v of [-w,-w*.75,w*.75,w]) paint(u,v,end,v);
    }
    for (const end of [-1,1]) {
      paint(end*l,-w,end*l,w);
      paint(end*6.40,-w*.75,end*6.40,w*.75);
      paint(0,0,end*6.40,0);
      paint(end*l,0,end*(l-.20),0);
    }
    const reach = w+.45, top = v => .125+.914+.155*(v/reach)**2;
    for (let i=0; i<8; i++) {
      const va=-reach+2*reach*i/8, vb=va+2*reach/8;
      const a=at(0,va,.17), b=at(0,vb,.17), d=at(0,va,top(va)), e=at(0,vb,top(vb));
      for (const [point,v,height] of [[a,va,0],[b,vb,0],[e,vb,top(vb)-.17],[a,va,0],[e,vb,top(vb)-.17],[d,va,top(va)-.17]]) {
        netPositions.push(...point); netUV.push(v,height);
      }
      art.beam(d,e,.034,.045,'#e4e1cf');
    }
    for (const v of [-reach,reach]) art.beam(at(0,v,.1),at(0,v,1.26),.07,.07,'#475754');
    barriers.push([[[-.07,-reach],[.07,-reach],[.07,reach],[-.07,reach]].map(([u,v])=>{
      const [x,,z] = at(u,v,0);
      return [x,z];
    })]);
  }
  if (!netPositions.length) return barriers;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(netPositions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(netUV,2));
  const material = new THREE.MeshBasicMaterial({color:0x364849,side:THREE.DoubleSide,transparent:true,depthWrite:false});
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 netMetres;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n netMetres=uv;');
    shader.fragmentShader = 'varying vec2 netMetres;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p=netMetres/.045, width=max(fwidth(p),vec2(.03));
      vec2 strand=1.-smoothstep(vec2(.02),vec2(.04)+width,abs(fract(p+.5)-.5));
      float fade=smoothstep(.15,.75,max(width.x,width.y));
      diffuseColor.a = mix(max(strand.x,strand.y)*.85,.25,fade);`);
  };
  const net = new THREE.Mesh(geometry,material);
  net.name='Milham Ford tennis nets';
  scene.add(net);
  return barriers;
}
