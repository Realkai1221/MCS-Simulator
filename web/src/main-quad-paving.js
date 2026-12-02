// Existing hardscape in Walters & Cohen drawing 2308-PD-0020. Dimensions are
// fitted to the playable building faces. See data/main-quad-paving.md.
import {Uint8BufferAttribute} from 'three';
import {rgb} from './geom.js';

// Local coordinates are metres along a mapped wall and out into the playground.
function wallFrame(start, end) {
  const dx=end[0]-start[0], dz=end[1]-start[1], length=Math.hypot(dx,dz);
  return (u,v)=>[start[0]+(dx*u+dz*v)/length, start[1]+(dz*u-dx*v)/length];
}

function panel(builder, at, u0,v0,u1,v1, height, color) {
  const a=at(u0,v0), b=at(u1,v0), c=at(u1,v1), d=at(u0,v1);
  builder.t(...a,...b,...c,height,color);
  builder.t(...a,...c,...d,height,color);
}

const flags=['#b0ada2','#b9b6a9','#b3b1a8','#aca99e','#bcb8aa','#b3afa6'].map(c=>rgb(c));
const warmStone=['#c3bbab','#beb9aa','#c7c1b3','#c0bbae'].map(c=>rgb(c));
const border=['#99998f','#a8a79a','#a19e94','#a6a599'].map(c=>rgb(c));
const mortar=rgb('#86867d'), arris=rgb('#b9b6aa');
const finishes=new WeakMap();

// A continuous mortar bed fills both the cut ends and the joints. One light
// edge per flag suggests a worn arris without opening black gaps onto asphalt.
function stoneCourse(builder, at, start,end, inner,outer, pitch,offset, palette,row) {
  panel(builder,at,start,inner,end,outer,.049,mortar);
  for(let index=0,u=start-offset;u<end;index++,u+=pitch) {
    const a=Math.max(start,u)+.007,b=Math.min(end,u+pitch)-.007;
    if(b-a<.025)continue;
    const color=palette[(index*7+row*3+Math.floor(index/3))%palette.length];
    panel(builder,at,a,inner+.007,b,outer-.007,.052,color);
    panel(builder,at,a,outer-.019,b,outer-.007,.053,arris);
  }
}

function flagField(builder,at,start,end,inner,outer,pitch=.90,stacked=false) {
  const rows=Math.max(1,Math.round((outer-inner)/.63)),depth=(outer-inner)/rows;
  for(let row=0;row<rows;row++) {
    const v=inner+row*depth;
    stoneCourse(builder,at,start,end,v,v+depth,pitch,stacked?0:(row%2)*pitch/2,
      stacked?warmStone:flags,row);
  }
}

// Outer edge of Big School's existing walk and the straight yard boundary.
// Fit cut stones into this narrow taper, leaving the hall's steps to its model.
function northInfill(builder) {
  const sections=[
    [[17.65,66.48],[17.43,66.50]],[[19.42,66.36],[19.604,68.299]],
    [[20.991,66.251],[21.477,66.881]],[[24.705,64.368],[24.749,64.408]],
    [[28.047,61.880],[28.196,61.801]],
  ];
  const mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const distance=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
  for(let i=1;i<sections.length;i++) {
    const [a,b]=sections[i-1],[c,d]=sections[i];
    const length=(distance(a,c)+distance(b,d))/2,depth=(distance(a,b)+distance(c,d))/2;
    const at=(u,v)=>mix(mix(a,c,u/length),mix(b,d,u/length),v/depth);
    flagField(builder,at,0,length,0,depth,.78);
  }
}

function concreteApron(builder,at) {
  // PD-0020 shows a transverse division spanning the whole pour, then a
  // longitudinal division ending at it. Both sections reach the outside edge.
  const joints=rgb('#827f74'),lip=rgb('#b7b2a4');
  panel(builder,at,6.52,.025,11.70,2.05,.049,joints);
  panel(builder,at,6.532,.038,9.689,1.159,.054,rgb('#ada99d'));
  panel(builder,at,6.532,1.181,9.689,2.037,.054,rgb('#b9b4a6'));
  panel(builder,at,9.711,.038,11.688,2.037,.054,rgb('#afa99c'));
  panel(builder,at,6.54,2.013,9.68,2.036,.055,lip);
  panel(builder,at,9.72,2.013,11.68,2.036,.055,lip);

  // The same survey labels this separate small rectangle in the tarmac concrete.
  panel(builder,at,9.87,6.17,11.07,6.89,.049,joints);
  panel(builder,at,9.885,6.185,11.055,6.875,.053,rgb('#a6a397'));
}

// Only the exposed lid is drawn. The small casting, its frame and lifting slots
// sit in a slightly darker reinstatement in the yard tarmac.
function cover(builder, x,z, angle, width, depth) {
  const tx=Math.cos(angle), tz=Math.sin(angle);
  const at=(u,v)=>[x+tx*u-tz*v,z+tz*u+tx*v];
  const half=width/2, side=depth/2;
  panel(builder,at,-half-.13,-side-.12,half+.15,side+.1,.048,rgb('#666963'));
  panel(builder,at,-half,-side,half,side,.053,rgb('#494d49'));
  panel(builder,at,-half+.036,-side+.036,half-.036,side-.036,.056,rgb('#6b6a60'));
  for(const u of [-half*.68,half*.68]) {
    panel(builder,at,u-.038,-.018,u+.038,.018,.059,rgb('#3e423e'));
  }
  // A few cast ribs catch the light when crossing the lid at walking height.
  for(let u=-half+.12;u<half-.09;u+=.11) {
    for(const sideSign of [-1,1]) {
      builder.ribbon([at(u,sideSign*.055),at(u+.038,sideSign*(side-.077))],
        .014,.058,rgb('#838276'),false);
    }
  }
}

export function addMainQuadPaving(details) {
  const start=details.p.length/3;
  // This long flagged strip turns around the end of Colin Sanders and meets
  // the Richard Record frontage. Trim the west end to the existing bay backs.
  const sanders=wallFrame([26.2,139.1],[70.6,113]);
  flagField(details,sanders,-3.35,50.65,.03,1.40);
  stoneCourse(details,sanders,-3.35,50.65,1.40,1.59,.83,0,border,1);
  const turn=(u,v)=>sanders(-v,u);
  flagField(details,turn,-7.47,.03,.025,3.16,.76,true);
  stoneCourse(details,turn,-7.47,.03,3.16,3.35,.83,.17,border,2);

  // The paved recess has a short ramp on one side of its lip. The surface
  // folds into the neighbouring tarmac at the game's existing walking grade.
  const science=wallFrame([53.8,92.2],[60.8,104.3]);
  const recess=(u,v)=>science(u,-v);
  flagField(details,recess,1.03,4.06,.025,3.12,.81);
  stoneCourse(details,recess,2.23,4.06,3.12,3.30,.92,0,border,0);
  northInfill(details);

  const concreteStart=details.p.length/3;
  panel(details,recess,1.03,3.12,2.23,3.85,.049,mortar);
  panel(details,recess,1.043,3.13,2.217,3.837,.053,rgb('#afab9f'));
  const oldSchool=wallFrame([19.6,68.3],[18.6,80.7]);
  concreteApron(details,oldSchool);
  finishes.set(details,{start,concreteStart,end:details.p.length/3});

  cover(details,33.45,88.28,.37,.65,.52);
  cover(details,44.54,109.89,.33,.70,.56);
  cover(details,31.69,70,.99,.62,.45);
}

// Call once on the completed shared path mesh. Only this module's vertex
// ranges receive mineral grain or broom marks; paint and covers keep their
// original material. The whole batch still takes a single draw call.
export function finishMainQuadPaving(details,mesh) {
  const range=finishes.get(details);
  if(!range || mesh.geometry.hasAttribute('quadFinish'))return;
  const kind=new Uint8Array(mesh.geometry.getAttribute('position').count);
  kind.fill(1,range.start,range.concreteStart);
  kind.fill(2,range.concreteStart,range.end);
  mesh.geometry.setAttribute('quadFinish',new Uint8BufferAttribute(kind,1));
  const material=mesh.material,previousCompile=material.onBeforeCompile,previousKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>previousKey+'-quad-stone-concrete';
  material.onBeforeCompile=function(shader,renderer) {
    previousCompile.call(this,shader,renderer);
    shader.vertexShader='attribute float quadFinish; varying float pavingFinish;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npavingFinish=quadFinish;');
    shader.fragmentShader='varying float pavingFinish;\n'+shader.fragmentShader.replace(
      '#include <alphamap_fragment>',`#include <alphamap_fragment>
      if(pavingFinish>.5){
        vec2 metres=groundMetres;
        float pixel=max(fwidth(metres.x),fwidth(metres.y));
        float nearGrain=1.-smoothstep(.009,.035,pixel);
        float weather=patchNoise(metres*.69)-.5;
        float grit=patchNoise(metres*39.)-.5;
        float tone=1.+.10*weather+.19*grit*nearGrain;
        if(pavingFinish>1.5){
          // Broom strokes run across the longer concrete ramp.
          vec2 axis=vec2(-.0804,.9968);
          vec2 brush=vec2(dot(metres,axis)*41.,dot(metres,vec2(axis.y,-axis.x))*2.4);
          tone+=.14*(patchNoise(brush)-.5)*nearGrain+.07*(patchNoise(brush*.22)-.5);
        }else{
          float fleck=smoothstep(.69,.86,patchNoise(metres*92.));
          tone+=.16*fleck*(1.-smoothstep(.004,.017,pixel));
        }
        diffuseColor.rgb=diffuse*vColor.rgb*tone;
      }`);
  };
  material.needsUpdate=true;
}
