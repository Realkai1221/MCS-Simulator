import {seededRandom} from './world-art.js';

const leaves=['#48633e','#557445','#66824d','#748850'];
const bulbLeaves=['#597957','#6f8961','#75946e'];
const flowers=[
  ['#fff4d7','#f4eac8','#e2b947','#c29134'],
  ['#fff1aa','#f2dc84','#edbe4b','#c39138'],
  ['#ffe07d','#edc766','#e8a735','#b48331'],
];
const tau=2*Math.PI;

// A folded leaf with a raised midrib and a drooping tip. Broader leaves
// gather in perennial rosettes; the narrow bulb leaves make upright fans.
function leaf(art,x,y,z,angle,reach,height,width,tint,narrow) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const root=[x,y,z],tip=[x+c*reach,y+height*(narrow?1:.70),z+s*reach];
  const mx=x+c*reach*.48,mz=z+s*reach*.48,my=y+height*(narrow?.65:.91);
  const left=[mx-s*width,my,mz+c*width],right=[mx+s*width,my,mz-c*width];
  const ridge=[mx,my+width*.48,mz];
  art.surface([left,tip,ridge,root],tint);
  art.surface([right,root,ridge,tip],tint);
}

function fan(art,x,y,z,random,high,narrow,spread) {
  const height=(narrow?.25:.20)+.16*random(), phase=random()*tau;
  const palette=narrow?bulbLeaves:leaves;
  const count=high?(narrow?5:7):(narrow?3:5);
  for(let i=0;i<count;i++) {
    const angle=phase+(i+.42*random())*tau/count;
    const reach=spread*(.50+.50*random())*(narrow?.64:1);
    const width=(narrow?.014:spread*.19)*(.75+.35*random());
    leaf(art,x,y,z,angle,reach,height*(.66+.47*random()),width,
      palette[Math.floor(random()*palette.length)],narrow);
  }
}

// A nodding narcissus: six pale tepals and a short flared cup. The heads
// face different azimuths so a bed reads naturally from both sides.
function narcissus(art,x,y,z,angle,h,r,palette,high) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const neck=[x+c*.024,y+h,z+s*.024], head=[x+c*.066,y+h-.018,z+s*.066];
  const skew=.008;
  art.surface([[x-s*skew,y,z+c*skew],[x+s*skew,y,z-c*skew],
    [neck[0]+s*skew,neck[1],neck[2]-c*skew],[neck[0]-s*skew,neck[1],neck[2]+c*skew]],'#778751');
  art.surface([[neck[0],neck[1]+skew,neck[2]],[head[0],head[1]+skew,head[2]],
    [head[0],head[1]-skew,head[2]],[neck[0],neck[1]-skew,neck[2]]],'#91a062');
  // right and up span the plane of a slightly upturned face.
  const up=.35, along=Math.sqrt(1-up*up);
  const polar=(a,rad,depth)=>{
    const sideways=Math.cos(a)*rad,vertical=Math.sin(a)*rad;
    return [head[0]-s*sideways+c*(along*depth-up*vertical),head[1]+along*vertical+up*depth,
      head[2]+c*sideways+s*(along*depth-up*vertical)];
  };
  const lip=[];
  for(let i=0;i<6;i++) {
    const a=i*tau/6+.18;
    art.surface([head,polar(a-.46,r*.61,.004),polar(a,r,-.004),
      polar(a+.46,r*.61,.004)],palette[i%2]);
    const edge=polar(a,r*.34,r*.44);
    lip.push(edge);
    if(high) {
      art.surface([polar(a,r*.19,0),polar(a+tau/6,r*.19,0),
        polar(a+tau/6,r*.34,r*.44),edge],palette[2]);
    }
  }
  art.surface(lip,palette[high?3:2]);
}

// Use metre distances along each border so adding points to a curve cannot
// multiply the plants. Each station has its own seed, shared by the two LODs.
export function drawJuniorGardenPlanting(art,terrain,borders,quality='high',bulbArt=art) {
  const high=quality==='high';
  for(const {points,width,kind} of borders) {
    if(points.length<2 || width<=0)continue;
    const bulbs=kind==='bulbs';
    const scatter=seededRandom(Math.imul(Math.round(points[0][0]*100),92821)^Math.round(points[0][1]*100));
    const spread=Math.min(width*.2,bulbs?.20:.29);
    const rows=bulbs?1:Math.max(1,Math.min(4,Math.round(width/.54)));
    let length=0,next=Math.min(.34,width*.34);
    for(let j=1;j<points.length;j++) {
      const [sx,sz]=points[j-1],[ex,ez]=points[j];
      const run=Math.hypot(ex-sx,ez-sz);
      if(run<.001)continue;
      const dx=(ex-sx)/run,dz=(ez-sz)/run;
      while(next<length+run) {
        const at=next-length, seed=Math.floor(scatter()*0xffffffff);
        const step=bulbs?.58+.72*scatter():.44+.26*scatter();
        next+=step;
        if(j===points.length-1 && run-at<spread)continue;
        for(let row=0;row<rows;row++) {
          const rng=seededRandom(seed^Math.imul(row+1,0x46ab2f));
          const side=((row+.24+.52*rng())/rows-.5)*Math.max(0,width-2*spread);
          const station=Math.max(0,Math.min(run,at+(rng()-.5)*.28));
          const x=sx+dx*station-dz*side,z=sz+dz*station+dx*side;
          const y=terrain.height(x,z);
          const flowerPatch=bulbs || rng()<.27;
          const white=rng()<(bulbs?.84:.48);
          const palette=flowers[white?0:rng()<.55?1:2];
          const shape=seededRandom(seed+row*31);
          fan(art,x,y,z,shape,high,flowerPatch,spread);
          if(!flowerPatch)continue;
          const count=bulbs?2+Math.floor(rng()*3):1+Math.floor(rng()*3);
          for(let n=0;n<count;n++) {
            const a=rng()*tau,off=spread*(.25+.45*rng());
            const bx=x+Math.cos(a)*off,bz=z+Math.sin(a)*off;
            narcissus(bulbArt,bx,terrain.height(bx,bz),bz,a+(.5-rng())*.9,
              .25+.18*rng(),.059+.029*rng(),palette,high);
          }
        }
      }
      length+=run;
    }
  }
}
