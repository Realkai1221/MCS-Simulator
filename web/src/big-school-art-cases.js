// Three enamelled display cases on the Iffley Road side of Big School.
// Original paper compositions: a river bend, a sunlit arch and stained glass.
const blue='#365b87', lip='#233f61', paper='#f6efdb';

function poster(art,point,index) {
  const fill=(polygon,colour,lift=.003)=>art.surface(polygon.map(([x,y])=>point(x,y,lift)),colour);
  const rect=(x,y,w,h,colour,lift)=>fill([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],colour,lift);
  const band=(xs,ys,thickness,colour)=>{
    for(let i=1;i<xs.length;i++)fill([[xs[i-1],ys[i-1]],[xs[i],ys[i]],
      [xs[i],ys[i]+thickness],[xs[i-1],ys[i-1]+thickness]],colour,.005);
  };
  const disk=(x,y,r,colour)=>fill(Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12;return [x+r*Math.cos(a),y+r*Math.sin(a)];
  }),colour,.006);
  const left=-.32,width=.64;
  rect(left,-.36,width,.75,[ '#729c9d','#cb784f','#355675' ][index]);
  if(index===0) {
    disk(.12,.23,.10,'#f2c76f');
    const xs=[-.32,-.22,-.10,0,.15,.25,.32];
    const ys=[-.13,-.095,-.11,-.17,-.20,-.15,-.14];
    for(const [level,tint] of [[.11,'#dbe5ca'],[.01,'#588480'],[-.085,'#335f70']])
      band(xs,ys.map(v=>v+level),.06,tint);
  } else if(index===1) {
    for(const [r,tint] of [[.25,'#eec677'],[.17,'#b85343'],[.095,'#795466']]) {
      const lift=.006+(.25-r)*.024;
      rect(-r,-.36,2*r,.37,tint,lift);
      const arch=Array.from({length:17},(_,i)=>[r*Math.cos(i*Math.PI/16),.01+r*Math.sin(i*Math.PI/16)]);
      fill(arch,tint,lift);
    }
  } else {
    const colours=['#e6ac52','#6f9d9c','#c16660','#94afb2'];
    for(let col=0;col<3;col++)for(let row=0;row<3;row++) {
      const x=-.30+col*.21,y=-.34+row*.23;
      fill([[x,y+.02],[x+.18,y+.21],[x+.025,y+.22]],colours[(row+col*2)%4],.004);
      fill([[x+.19,y+.01],[x+.19,y+.16],[x+.045,y+.015]],colours[(row*2+col+1)%4],.004);
    }
  }
  rect(-.32,-.426,.29,.016,'#53565b',.004);
  rect(-.32,-.46,.43,.009,'#8d8c80',.004);
}

export function drawBigSchoolArtCases(art,route,terrain) {
  for(const [index,station] of [29.85,31.30,32.75].entries()) {
    const [x,z]=route.at(station,-1.48),[ex,ez]=route.at(station+.05,-1.48);
    const len=Math.hypot(ex-x,ez-z),dx=(ex-x)/len,dz=(ez-z)/len;
    const base=terrain.height(x,z);
    const point=(u,y,out)=>[x-dx*u+dz*out,base+y,z-dz*u-dx*out];
    const box=(u,y,out,w,h,d,tint)=>art.box(...point(u,y,out),w,h,d,tint,[0,-Math.atan2(dz,dx),0]);
    box(0,.73,-.025,.085,.83,.08,lip);
    box(0,1.29,.029,.94,1.21,.093,blue);
    box(0,1.29,.078,.881,1.15,.018,lip);
    box(0,1.29,.091,.850,1.123,.014,paper);
    poster(art,(u,v,n)=>point(u,v+1.29,.100+n),index);
    // The blue cap projects enough to catch a slim highlight above the print.
    box(0,1.903,.035,.96,.028,.115,'#577cac');
  }
}
