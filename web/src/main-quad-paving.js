// Existing hardscape in Walters & Cohen drawing 2308-PD-0020. Dimensions are
// fitted to the playable building faces. See data/main-quad-paving.md.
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

const flags=['#a5a298','#ada99f','#a8a59a','#afaca2','#a5a399'].map(c=>rgb(c));
const border=['#9b9a92','#a19e96','#9d9a92'].map(c=>rgb(c));
const concrete=['#a09c92','#aaa599','#a7a397'].map(c=>rgb(c));

// Leave narrow flush joints open to the asphalt below. Close the last module
// against the edge of the surveyed strip even when the wall ends mid-course.
function course(builder, at, start, end, inner, outer, pitch, offset, palette, row) {
  const gap=.008;
  let index=0;
  for(let u=start-offset; u<end; u+=pitch) {
    const a=Math.max(start,u)+gap, b=Math.min(end,u+pitch)-gap;
    if(b>a) {
      const color=palette[(index*3+row*7+Math.floor(index/5))%palette.length];
      panel(builder,at,a,inner+gap,b,outer-gap,.052,color);
    }
    index++;
  }
}

function flagsAndEdging(builder, at, start,end, inner,outer) {
  const edge=.18, rows=Math.max(1,Math.round((outer-inner-edge)/.60));
  const depth=(outer-inner-edge)/rows;
  for(let row=0;row<rows;row++) {
    const v=inner+row*depth;
    course(builder,at,start,end,v,v+depth,.90,(row%2)*.45,flags,row);
  }
  course(builder,at,start,end,outer-edge,outer,.82,0,border,2);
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
  // This long flagged strip turns around the end of Colin Sanders and meets
  // the Richard Record frontage. Trim the west end to the existing bay backs.
  const sanders=wallFrame([26.2,139.1],[70.6,113]);
  flagsAndEdging(details,sanders,-3.35,50.65,.03,1.59);
  flagsAndEdging(details,(u,v)=>sanders(-v,u),-7.47,.03,0,3.35);

  // Paved recess on the return of Science beside the long teaching wing.
  const science=wallFrame([53.8,92.2],[60.8,104.3]);
  flagsAndEdging(details,(u,v)=>science(u,-v),1.03,4.12,.025,2.92);

  // Short concrete apron recorded against the north-east face of the 1928
  // Building. Its two large pours and the smaller end slab differ from flags.
  const oldSchool=wallFrame([19.6,68.3],[18.6,80.7]);
  panel(details,oldSchool,6.76,.03,10.18,1.68,.052,concrete[0]);
  panel(details,oldSchool,10.20,.03,11.94,1.68,.052,concrete[1]);
  panel(details,oldSchool,6.76,1.70,10.18,2.22,.052,concrete[2]);

  cover(details,33.45,88.28,.37,.65,.52);
  cover(details,44.54,109.89,.33,.70,.56);
  cover(details,31.69,70,.99,.62,.45);
}
