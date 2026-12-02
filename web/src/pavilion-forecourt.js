import {ringOf} from './geom.js';

// The 2022 field photographs show wheeled cricket covers on flags,
// immediately in front of the spectator terrace. Dimensions are fitted to the
// mapped pavilion frontage. See data/christ-church-pavilion.md.
export function drawPavilionForecourt(ground,summer,data,terrain) {
  const record=data.buildings?.find(b=>b.id==='w130879257');
  if(!record) return [];
  const corners=ringOf(record.r[0].slice(0,8));
  const [a,b]=corners.sort((a,b)=>b[0]-a[0]).slice(0,2).sort((a,b)=>a[1]-b[1]);
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
  // u runs from scoreboard to clock; v points out onto the playing field.
  const xy=(u,v)=>[a[0]+u*ux+v*uz,a[1]+u*uz-v*ux];
  const floor=(u,v,h)=>{
    const [x,z]=xy(u,v);
    return [x,terrain.height(x,z)+h,z];
  };
  const depth=5.06, first=-.38, last=length+.38;
  const flagColours=['#c0b8a4','#bcb6a6','#c1baaa','#b6b1a2','#c5beae'];
  const rows=7, cols=Math.round((last-first)/.76), pitch=(last-first)/cols;
  function flag(u0,u1,v0,v1,h,tint) {
    ground.surface([floor(u0,v0,h),floor(u1,v0,h),floor(u1,v1,h),floor(u0,v1,h)],tint);
  }
  for(let col=0;col<cols;col++) {
    const u=first+col*pitch;
    for(let row=0;row<rows;row++) {
      const v=row*depth/rows, end=(row+1)*depth/rows;
      flag(u,u+pitch,v,end,.054,'#908d80');
      flag(u+.005,u+pitch-.005,v+.005,end-.005,.057,flagColours[(row*3+col+Math.floor(col/4))%5]);
    }
  }

  const obstacles=[], cartPitch=length/4;
  const canvas=['#297d79','#398a81','#2d7976','#38837c'];
  const middle=3.22, radius=1.48, rise=.66, railHeight=.31;
  const yaw=Math.atan2(ux,uz);
  for(let i=0;i<4;i++) {
    const left=i*cartPitch+.17,right=(i+1)*cartPitch-.17, span=right-left;
    const base=(floor(left,middle,.057)[1]+floor(right,middle,.057)[1])/2;
    const at=(u,v,y)=>{
      const [x,z]=xy(u,v);
      return [x,base+y,z];
    };
    const cloth=(u,theta,lift=0)=>{
      // A slight hollow between each pair of supporting hoops gives the
      // tensioned canvas the shallow scallops visible on the real covers.
      const sag=.035*Math.sin(Math.PI*3*(u-left)/span)**2;
      return at(u,middle+radius*Math.sin(theta),railHeight+(rise-sag)*Math.cos(theta)+lift);
    };
    const steel='#9caaa7', rim='#536966', tyre='#343e3d';
    for(const side of [-1,1]) {
      const v=middle+side*radius;
      summer.beam(at(left,v,.265),at(right,v,.265),.065,.09,steel);
      // Small diagonal ties lace the canvas hem onto the aluminium chassis.
      for(let j=0;j<11;j++) {
        const u=left+(j+.3)*span/11;
        summer.beam(cloth(u,side*1.51,.004),at(u+.12,v,.235),.015,.015,'#6c7973');
      }
      for(const u of [left+.64,right-.64]) {
        const [x,y,z]=floor(u,v-side*.065,.057);
        summer.add('round',x,y+.108,z,.108,.075,.108,tyre,[0,yaw,Math.PI/2,'YXZ']);
        summer.add('round',x,y+.108,z,.053,.083,.053,steel,[0,yaw,Math.PI/2,'YXZ']);
        summer.beam([x,y+.11,z],at(u,v-side*.065,.255),.035,.035,rim);
      }
    }
    for(const u of [left,right]) {
      summer.beam(at(u,middle-radius,.265),at(u,middle+radius,.265),.065,.09,steel);
    }

    // Three hoops along each trolley. Intermediate vertices also define the
    // fabric hollow, and the two hanging end curtains close the half barrel.
    const strips=12, facets=10;
    for(let k=0;k<facets;k++) {
      const t0=Math.PI*(k/facets-.5),t1=Math.PI*((k+1)/facets-.5);
      for(let j=0;j<strips;j++) {
        const u0=left+span*j/strips,u1=left+span*(j+1)/strips;
        summer.surface([cloth(u0,t0),cloth(u0,t1),cloth(u1,t1),cloth(u1,t0)],canvas[i]);
      }
      for(const u of [left,right]) {
        summer.surface([cloth(u,t0),cloth(u,t1),at(u,middle+radius*Math.sin(t1),.25),
          at(u,middle+radius*Math.sin(t0),.25)],canvas[i]);
      }
    }
    // A dark underside also gives the tarpaulin and its wheels a shared shadow.
    summer.box(...at((left+right)/2,middle,.283),radius*1.98,.034,span-.06,rim,[0,yaw,0]);

    // A loose hose lies across the canvas, turning back on itself towards
    // the front lip. Its sampled path stays on the curved, hollowed surface.
    const hose=i===2?'#728b62':'#c2bf69';
    let prev;
    for(let j=0;j<=48;j++) {
      const t=j/48, angle=t*Math.PI*2.7+i*.6;
      const u=left+span*(.26+.42*t+.22*Math.sin(angle));
      const theta=.35+.82*Math.cos(angle)+.20*Math.sin(t*Math.PI);
      const pt=cloth(u,theta,.019);
      if(prev) summer.beam(prev,pt,.031,.031,hose);
      prev=pt;
    }
    obstacles.push([[xy(left,middle-radius),xy(right,middle-radius),
      xy(right,middle+radius),xy(left,middle+radius)]]);
  }
  return obstacles;
}
