import * as THREE from 'three';
import {FlatBuilder, rgb, ringOf} from './geom.js';
import {frameOf} from './world-data.js';
import {groundMaterial} from './ground-material.js';
import {turfMaterial} from './playing-turf.js';

export const hardCourtIds=new Set(['w925232317','w925232318','w925232319']);
export const grassCourtIds=new Set(Array.from({length:11},(_,i)=>'w'+(925232323+i)));
export const netballId='w925232320';

function courtPoint(frame) {
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  return (u,v)=>[frame.x+u*c-v*s,frame.z+u*s+v*c];
}

function rectangle(at,l,w) {
  return [[at(-l,-w),at(l,-w),at(l,w),at(-l,w)]];
}

function tennisLines(paint,frame) {
  const at=courtPoint(frame),l=frame.length/2,w=frame.width/2,white=rgb('#e9e9da');
  const line=(u,v,uu,vv,width=.052)=>paint.ribbon([at(u,v),at(uu,vv)],width,.059,white,false);
  for(const v of [-w,-w*.75,w*.75,w]) line(-l,v,l,v);
  for(const end of [-1,1]) {
    line(end*l,-w,end*l,w,.085);
    line(end*6.4,-w*.75,end*6.4,w*.75);
    line(end*l,0,end*(l-.12),0);
  }
  line(-6.4,0,6.4,0);
}

function netballLines(paint,frame) {
  const at=courtPoint(frame),l=frame.length/2,w=frame.width/2,ochre=rgb('#d9ca8c');
  const line=pts=>paint.ribbon(pts,.052,.057,ochre,false);
  line([...rectangle(at,l,w)[0],at(-l,-w)]);
  for(const sign of [-1,1]) {
    line([at(sign*l/3,-w),at(sign*l/3,w)]);
    line(Array.from({length:41},(_,i)=>{
      const theta=Math.PI*(i/40-.5);
      return at(sign*(l-4.9*Math.cos(theta)),4.9*Math.sin(theta));
    }));
  }
  line(Array.from({length:25},(_,i)=>at(.45*Math.cos(i*Math.PI/12),.45*Math.sin(i*Math.PI/12))));
}

function addSurface(group,builder,material,order,name) {
  if(!builder.p.length) return;
  const mesh=builder.mesh(material,order);
  mesh.name=name;
  mesh.frustumCulled=true;
  group.add(mesh);
  return mesh;
}

function grassFinish() {
  const material=turfMaterial('tennis-lawn'),compile=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    compile(shader);
    shader.vertexShader='attribute vec2 courtMetres; varying vec2 metresOnCourt;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmetresOnCourt=courtMetres;');
    shader.fragmentShader='varying vec2 metresOnCourt;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        vec2 p=abs(metresOnCourt);
        float stripe=smoothstep(-.23,.23,cos(metresOnCourt.x*1.32));
        float fromBase=(p.x-11.35)/1.1;
        float baseline=exp(-fromBase*fromBase)*(1.-smoothstep(2.1,4.4,p.y));
        diffuseColor.rgb=mix(diffuseColor.rgb*(.94+.08*stripe),vec3(.32,.31,.16),baseline*.52);`);
  };
  return material;
}

export function courtPlatforms(courts) {
  const frames=courts.map(record=>({id:record.id,...frameOf(ringOf(record.r[0]))}));
  const platforms=[frames.filter(f=>f.id!=='w925232319'),frames.filter(f=>f.id==='w925232319')];
  return platforms.filter(p=>p.length).map(platform=>{
    const outline=platform.flatMap(f=>rectangle(courtPoint(f),f.length/2,f.width/2)[0]);
    const frame={...platform[0]};
    frame.x=platform.reduce((sum,f)=>sum+f.x,0)/platform.length;
    frame.z=platform.reduce((sum,f)=>sum+f.z,0)/platform.length;
    const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
    const halfLength=Math.max(...outline.map(([x,z])=>Math.abs((x-frame.x)*c+(z-frame.z)*s)))+5.5;
    const halfWidth=Math.max(...outline.map(([x,z])=>Math.abs(-(x-frame.x)*s+(z-frame.z)*c)))+2.7;
    return {frame,halfLength,halfWidth};
  });
}

// Keep the position and orientation of every mapped pitch. Only the western
// pair share a run-off, the fast court east of them has its own platform.
export function drawCourtFinishes(group,courts,terrain,{grass=false,netball}={}) {
  if(!courts.length && !netball) return;
  const measured=terrain.bounds?terrain:null;
  const base=new FlatBuilder(measured,3),finish=new FlatBuilder(measured,2.5);
  // Thin paint strokes need longitudinal samples too when crossing the DTM.
  const paint=new FlatBuilder(measured,2.5),metres=[];
  const frames=courts.map(record=>({id:record.id,...frameOf(ringOf(record.r[0]))}));
  if(!grass) {
    for(const {frame,halfLength,halfWidth} of courtPlatforms(courts)) {
      base.poly(rectangle(courtPoint(frame),halfLength,halfWidth),.040,rgb('#547854'));
    }
  }
  for(const frame of frames) {
    const at=courtPoint(frame),l=frame.length/2,w=frame.width/2;
    const first=finish.p.length;
    finish.poly(rectangle(at,l+(grass?1.8:0),w+(grass ? .45 : 0)),.048,
      rgb(grass?'#859e60':frame.id==='w925232319'?'#567e5d':'#608460'));
    if(grass) {
      const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
      for(let i=first;i<finish.p.length;i+=3) {
        const dx=finish.p[i]-frame.x,dz=finish.p[i+2]-frame.z;
        metres.push(dx*c+dz*s,-dx*s+dz*c);
      }
    }
  }
  if(netball) netballLines(paint,frameOf(ringOf(netball.r[0])));
  for(const frame of frames) tennisLines(paint,frame);
  const type=grass?'lawn':'all-weather';
  if(base.p.length) addSurface(group,base,groundMaterial('court'),-89,'Christ Church all-weather run-offs');
  if(finish.p.length) {
    const mesh=addSurface(group,finish,grass?grassFinish():turfMaterial('synthetic-courts'),-88,'Christ Church '+type+' surfaces');
    if(grass) mesh.geometry.setAttribute('courtMetres',new THREE.Float32BufferAttribute(metres,2));
  }
  addSurface(group,paint,groundMaterial('court'),-87,'Christ Church '+type+' court markings');
}
