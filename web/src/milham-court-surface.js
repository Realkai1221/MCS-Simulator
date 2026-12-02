import * as THREE from 'three';
import {ringOf} from './geom.js';
import {frameOf} from './world-data.js';
import {carParkAggregateMap} from './school-car-park-finishes.js';

const lerp=(a,b,t)=>a+(b-a)*t;
const elevation=.035;

export function hasMilhamApron(venue) {
  return venue?.r?.[0]?.length===8;
}

// Shade the sports lines into the coating. Filtering their width in screen
// space keeps a 50 mm stripe visible at a distance without a raised paint mesh.
const courtShader=`
  varying vec4 vTennis;
  varying vec2 vApron;
  uniform vec3 courtBlue, courtGreen, tennisPaint, netballPaint;
  uniform sampler2D coatedGrain;

  float boxEdge(vec2 p,vec2 halfSize) {
    vec2 d=abs(p)-halfSize;
    return length(max(d,0.))+min(max(d.x,d.y),0.);
  }
  float lineInk(float distanceToMiddle,float width,float pixel) {
    return clamp((.5*(width+pixel)-abs(distanceToMiddle))/pixel,0.,min(1.,width/pixel));
  }
  float tennisRules(vec2 p,vec2 h,float pixel) {
    vec2 q=abs(p);
    float side=h.y*.75;
    float ink=lineInk(boxEdge(p,h),.055,pixel);
    ink=max(ink,lineInk(q.x-h.x,.075,pixel)*step(q.y,h.y));
    ink=max(ink,lineInk(q.y-side,.050,pixel)*step(q.x,h.x));
    ink=max(ink,lineInk(q.x-6.40,.050,pixel)*step(q.y,side));
    float centre=max(step(q.x,6.40),step(h.x-.20,q.x)*step(q.x,h.x));
    return max(ink,centre*lineInk(p.y,.05,pixel));
  }
  float netballRules(vec2 p,float pixel) {
    vec2 q=abs(p);
    float ink=lineInk(boxEdge(p,vec2(7.625,15.25)),.05,pixel);
    ink=max(ink,lineInk(q.y-15.25/3.,.05,pixel)*step(q.x,7.625));
    ink=max(ink,lineInk(length(p)-.45,.05,pixel));
    float goalArc=length(vec2(p.x,15.25-q.y))-4.90;
    return max(ink,lineInk(goalArc,.05,pixel)*step(q.y,15.25));
  }
`;

function coatedSurface() {
  const mat=new THREE.MeshLambertMaterial({depthTest:false,depthWrite:false});
  mat.customProgramCacheKey=()=>'milham-coated-courts-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.coatedGrain={value:carParkAggregateMap()};
    for (const [name,colour] of Object.entries({
      courtBlue:'#5e83a8',courtGreen:'#768967',tennisPaint:'#f4f1e7',netballPaint:'#e1b551'
    })) shader.uniforms[name]={value:new THREE.Color(colour)};
    shader.vertexShader='attribute vec4 tennisMetres; attribute vec2 apronMetres;\nvarying vec4 vTennis; varying vec2 vApron;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvTennis=tennisMetres; vApron=apronMetres;');
    shader.fragmentShader=courtShader+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float pixel=max(.002,max(fwidth(vTennis.x),fwidth(vTennis.y)));
      float blue=1.-smoothstep(-.5*pixel,.5*pixel,boxEdge(vTennis.xy,vTennis.zw));
      vec3 coating=mix(courtGreen,courtBlue,blue);
      // Three netball layouts can be read on the blue and green aerial.
      float station=vApron.x<3.75 ? -5.2 : (vApron.x<21.7 ? 12.7 : 30.7);
      vec2 netball=vec2(vApron.x-station,vApron.y-.35);
      float yellow=netballRules(netball,pixel);
      float white=tennisRules(vTennis.xy,vTennis.zw,pixel);
      float grain=texture2D(coatedGrain,vApron/.55).r-.5;
      float fleck=texture2D(coatedGrain,vApron.yx/2.6).r-.5;
      float wash=sin(vApron.x*.37+sin(vApron.y*.53))*sin(vApron.y*.27-vApron.x*.21);
      coating*=1.+.52*grain+.095*fleck+.020*wash;
      float tooth=.965+.17*grain;
      diffuseColor.rgb=mix(mix(coating,netballPaint*tooth,yellow),tennisPaint*tooth,white);
    `);
  };
  return mat;
}

// Give each marked rectangle its own metre coordinates all the way through
// its adjoining run-off. Coincident boundary vertices belong to different
// strips so no triangle interpolates between two courts' markings.
export function createMilhamCourtSurface(venue,courts,ground) {
  if (!hasMilhamApron(venue) || !courts?.length) return null;
  const corners=ringOf(venue.r[0]);
  const f=frameOf(corners), east=Math.cos(f.angle)<0 ? -1 : 1;
  const c=east*Math.cos(f.angle),s=east*Math.sin(f.angle);
  const along=([x,z])=>(x-f.x)*c+(z-f.z)*s;
  const across=([x,z])=>-(x-f.x)*s+(z-f.z)*c;
  corners.sort((a,b)=>across(a)-across(b));
  const [nw,ne]=corners.slice(0,2).sort((a,b)=>along(a)-along(b));
  const [sw,se]=corners.slice(2).sort((a,b)=>along(a)-along(b));
  const west=(along(nw)+along(sw))*.5, eastEnd=(along(ne)+along(se))*.5;
  const frames=courts.map(court=>frameOf(ringOf(court.r[0]))).sort((a,b)=>
    along([a.x,a.z])-along([b.x,b.z]));
  const stations=frames.map(court=>(along([court.x,court.z])-west)/(eastEnd-west));
  const positions=[],tennis=[],apron=[],indices=[];
  const rows=Math.ceil(f.width/1.8);
  let from=0;
  for (const [i,court] of frames.entries()) {
    const end=i+1===frames.length ? 1 : (stations[i]+stations[i+1])*.5;
    const cols=Math.max(1,Math.ceil((end-from)*f.length/1.8));
    const cx=Math.cos(court.angle),sz=Math.sin(court.angle);
    const start=positions.length/3;
    for (let col=0;col<=cols;col++) {
      const u=lerp(from,end,col/cols);
      const nx=lerp(nw[0],ne[0],u),nz=lerp(nw[1],ne[1],u);
      const sx=lerp(sw[0],se[0],u),szEnd=lerp(sw[1],se[1],u);
      for (let row=0;row<=rows;row++) {
        const t=row/rows,x=lerp(nx,sx,t),z=lerp(nz,szEnd,t);
        const dx=x-court.x,dz=z-court.z;
        positions.push(x,ground(x,z)+elevation,z);
        tennis.push(dx*cx+dz*sz,-dx*sz+dz*cx,court.length/2,court.width/2);
        apron.push(along([x,z]),across([x,z]));
        if (row<rows && col<cols) {
          const a=start+col*(rows+1)+row, b=a+rows+1;
          indices.push(a,a+1,b,b,a+1,b+1);
        }
      }
    }
    from=end;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('tennisMetres',new THREE.Float32BufferAttribute(tennis,4));
  geometry.setAttribute('apronMetres',new THREE.Float32BufferAttribute(apron,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh=new THREE.Mesh(geometry,coatedSurface());
  mesh.name='Milham Ford all-weather surface';
  mesh.receiveShadow=true;
  mesh.renderOrder=-96;
  return mesh;
}
