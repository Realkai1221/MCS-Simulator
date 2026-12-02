import {rgb} from './geom.js';
import {parkingLayout} from './parking-layout.js';

const paint=rgb('#dbd8cd'), rise=.064;

// Pen paths in a unit-height signwriter's alphabet, with round bowls and flat ends.
const digits=[
  [[[.30,.97],[.46,.93],[.54,.78],[.55,.55],[.53,.22],[.44,.075],[.29,.035],[.12,.09],[.055,.24],[.045,.53],[.06,.78],[.13,.92],[.30,.97]]],
  [[[.10,.77],[.31,.96],[.31,.05]],[[.10,.05],[.51,.05]]],
  [[[.05,.74],[.11,.89],[.26,.96],[.41,.94],[.52,.83],[.54,.72],[.48,.57],[.32,.41],[.06,.14],[.05,.055],[.55,.055]]],
  [[[.07,.86],[.23,.96],[.40,.94],[.51,.85],[.52,.72],[.45,.60],[.30,.52],[.18,.51]],[[.28,.52],[.44,.48],[.53,.37],[.53,.21],[.45,.09],[.30,.035],[.13,.07],[.055,.15]]],
  [[[.43,.04],[.43,.96],[.36,.96],[.05,.36],[.56,.36]]],
  [[[.52,.94],[.11,.94],[.085,.55],[.24,.60],[.40,.58],[.52,.47],[.55,.30],[.51,.15],[.39,.055],[.23,.04],[.065,.13]]],
  [[[.49,.88],[.38,.96],[.23,.94],[.11,.82],[.055,.63],[.055,.31],[.10,.13],[.23,.045],[.39,.055],[.51,.16],[.54,.31],[.49,.44],[.38,.53],[.24,.55],[.09,.49]]],
  [[[.045,.94],[.54,.94],[.32,.53],[.19,.24],[.15,.045]]],
  [[[.29,.53],[.15,.59],[.075,.70],[.09,.84],[.18,.94],[.30,.97],[.44,.93],[.51,.82],[.51,.71],[.43,.61],[.29,.53],[.13,.44],[.055,.31],[.065,.18],[.16,.075],[.30,.035],[.45,.08],[.54,.20],[.53,.34],[.45,.45],[.29,.53]]],
  [[[.51,.54],[.36,.46],[.21,.46],[.085,.56],[.055,.71],[.09,.85],[.19,.94],[.33,.965],[.47,.89],[.535,.76],[.54,.41],[.49,.21],[.40,.09],[.26,.035],[.11,.10]]],
];

function normal(a,b) {
  const x=b[0]-a[0],y=b[1]-a[1],length=Math.hypot(x,y);
  return [-y/length,x/length];
}

// Joined strokes use two triangles per segment, including on measured ground.
function stroke(details,point,path,width) {
  const last=path.length-1,closed=path[0][0]===path[last][0] && path[0][1]===path[last][1];
  const edges=path.slice(1).map((p,i)=>normal(path[i],p));
  let previous;
  for(let i=0;i<path.length;i++) {
    const a=i?edges[i-1]:closed?edges.at(-1):edges[0];
    const b=i<last?edges[i]:closed?edges[0]:edges.at(-1);
    const scale=width*.5/Math.max(.38,1+a[0]*b[0]+a[1]*b[1]);
    const dx=(a[0]+b[0])*scale,dy=(a[1]+b[1])*scale,[x,y]=path[i];
    const pair=[point(x-dx,y-dy),point(x+dx,y+dy)];
    if(previous) {
      details.t(...previous[0],...pair[0],...pair[1],rise,paint);
      details.t(...previous[0],...pair[1],...previous[1],rise,paint);
    }
    previous=pair;
  }
}

function number(details,point,value) {
  const text=String(value),height=.34,advance=.73,total=.60+advance*(text.length-1);
  for(let i=0;i<text.length;i++) {
    const glyph=(x,y)=>point((x+i*advance-total*.5)*height,(y-.5)*height);
    for(const path of digits[Number(text[i])]) stroke(details,glyph,path,.127);
  }
}

// Uppercase road lettering, in cap-height units. The narrower I and wider M
// preserve the compact word lengths shown at the ends of the minibus bays.
const letters={
  M:[.89,[[[.05,.04],[.05,.96]],[[.05,.92],[.45,.40],[.84,.92]],[[.84,.96],[.84,.04]]]],
  C:[.69,[[[.64,.83],[.52,.94],[.34,.96],[.18,.91],[.08,.75],[.05,.50],[.08,.25],[.19,.09],[.35,.04],[.52,.07],[.64,.18]]]],
  S:[.55,[[[.50,.85],[.39,.94],[.23,.96],[.10,.88],[.06,.74],[.10,.62],[.22,.54],[.39,.47],[.48,.38],[.50,.24],[.44,.11],[.31,.04],[.16,.065],[.045,.15]]]],
  I:[.13,[[[.065,.04],[.065,.96]]]],
  N:[.66,[[[.05,.04],[.05,.96]],[[.05,.92],[.61,.08]],[[.61,.04],[.61,.96]]]],
  B:[.62,[[[.05,.04],[.05,.96],[.31,.96],[.46,.92],[.54,.82],[.55,.70],[.49,.59],[.37,.52],[.05,.52]],
    [[.34,.52],[.47,.49],[.55,.40],[.57,.27],[.53,.14],[.42,.065],[.29,.04],[.05,.04]]]],
  U:[.67,[[[.05,.96],[.05,.28],[.08,.16],[.19,.065],[.33,.04],[.47,.065],[.58,.16],[.62,.28],[.62,.96]]]],
  E:[.56,[[[.52,.96],[.05,.96],[.05,.04],[.52,.04]],[[.05,.53],[.43,.53]]]],
  O:[.77,[[[.39,.96],[.57,.91],[.68,.76],[.72,.51],[.69,.28],[.58,.11],[.40,.04],[.22,.07],[.10,.21],[.05,.45],[.07,.70],[.17,.87],[.28,.94],[.39,.96]]]],
  L:[.56,[[[.05,.96],[.05,.04],[.52,.04]]]],
  Y:[.69,[[[.04,.96],[.345,.52],[.65,.96]],[[.345,.52],[.345,.04]]]],
};

function minibusLegend(details) {
  // On the existing survey the words occupy three separate stretches of the
  // aisle. MCS is nearest bay 2 and ONLY nearest bay 5; each faces the verge.
  const words=[
    {text:'MCS',slot:4,shift:1.03,depth:3.56},
    {text:'MINIBUSES',slot:3,shift:.38,depth:3.53},
    {text:'ONLY',slot:2,shift:-.70,depth:3.51},
  ];
  const height=.57,spacing=.196;
  for(const {text,slot,shift,depth} of words) {
    const {x,z,yaw}=parkingLayout.spaces[1][slot];
    const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
    const width=Array.from(text).reduce((sum,id)=>sum+letters[id][0]+spacing,-spacing);
    let along=shift-width*height*.5;
    for(const id of text) {
      const [advance,paths]=letters[id];
      const point=(u,v)=>{
        const t=along+u*height,n=depth+(v-.5)*height;
        return [x+dx*n-dz*t,z+dz*n+dx*t];
      };
      for(const path of paths) stroke(details,point,path,.108);
      along+=(advance+spacing)*height;
    }
  }
}

function wheelchair(details,point) {
  // The familiar seated figure faces right, with an open wheel behind the seat.
  const arc=[];
  for(let i=0;i<=16;i++) {
    const angle=(105+273*i/16)*Math.PI/180;
    arc.push([-.105+.33*Math.cos(angle),-.12+.33*Math.sin(angle)]);
  }
  stroke(details,point,arc,.09);
  stroke(details,point,[[-.125,.30],[-.11,.10],[-.075,-.025],[.17,-.025],[.33,-.31],[.44,-.25]],.102);
  stroke(details,point,[[-.11,.155],[.15,.155]],.077);
  const head=point(-.14,.435),rim=point(-.14+.10,.435);
  details.disc(...head,Math.hypot(rim[0]-head[0],rim[1]-head[1]),rise,paint,10);
}

// Order follows parkingLayout; the survey only labels two spaces on the short return.
// Offsets are metres from the vehicle centres towards each row's open mouths.
const numberedRows=[
  {labels:[30,29,28,27,26,25,24,23,22,21,20,19],offset:2.1,facing:1},
  {labels:[7,6,5,4,3,2,1],offset:2.70,facing:-1},
  {labels:[18,17,16,15,14,13,12,11,10,9],offset:1.86,facing:-1},
  {labels:[null,32,null,null,35],offset:1.54,facing:1},
];

export function addBayStencils(details) {
  for(const [row,{labels,offset,facing}] of numberedRows.entries()) {
    for(const [slot,value] of labels.entries()) {
      if(value===null) continue;
      const {x,z,yaw}=parkingLayout.spaces[row][slot],fx=Math.sin(yaw),fz=Math.cos(yaw);
      const frame=distance=>(u,v)=>[x-fx*distance+facing*(-fz*u+fx*v),
        z-fz*distance+facing*(fx*u+fz*v)];
      number(details,frame(value===21?.60:offset),value);
      if(value===21) wheelchair(details,frame(1.70));
    }
  }
  minibusLegend(details);
}
