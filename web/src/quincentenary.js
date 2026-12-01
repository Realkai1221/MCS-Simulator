// The existing Quinn Building, shown in Oxford 25/02092/FUL, plates 8, 10, 15 and 18–19.
import {ShapeUtils,Vector2} from 'three';
import {ringArea,ringOf} from './geom.js';

export const QUINN_ID='w130878971';
const brick='#b39069', reveal='#826244', joinery='#713f41', glass='#71909c';
const roof='#63676c', gutter='#414548', cill='#ad967e';

// Cross-sections in metres above the footprint's 60.042 m ODN terrain foundation.
// The drawing registers the long street pitch to the mapped eave. The EA survey
// independently resolves the alternating four slopes and the .3 m ridge step.
const roadCrest=6.92, courtCrest=13.00;
const roadPeak=8.218, courtPeak=8.523;
const roadHeight=v=>roadPeak-(v<roadCrest ? .79 : .72)*Math.abs(v-roadCrest);
const courtHeight=v=>courtPeak-.767*Math.abs(v-courtCrest);
const valley=(roadPeak+.72*roadCrest-courtPeak+.767*courtCrest)/(.72+.767);

function splitFace(face,cut,sign) {
  const clipped=[];
  for(let i=0;i<face.length;i++) {
    const a=face[i], b=face[(i+1)%face.length];
    const da=(a[1]-cut)*sign, db=(b[1]-cut)*sign;
    if(da>=0) clipped.push(a);
    if(da*db<0) clipped.push([a[0]+(b[0]-a[0])*da/(da-db),cut]);
  }
  return clipped;
}

export function fitsQuinnOutline(record) {
  return record?.id===QUINN_ID && record.r?.length===1 && record.r[0].length===24;
}

export function drawQuincentenary(art,record) {
  if(!fitsQuinnOutline(record)) return false;
  let ring=ringOf(record.r[0]);
  if(ringArea(ring)<0) ring.reverse();
  const north=ring.reduce((best,p,i)=>p[1]<ring[best][1]?i:best,0);
  ring=ring.slice(north).concat(ring.slice(0,north));
  const [x0,z0]=ring[0], [xe,ze]=ring[5];
  const run=Math.hypot(xe-x0,ze-z0), dx=(xe-x0)/run, dz=(ze-z0)/run;
  const local=ring.map(([x,z])=>[(x-x0)*dx+(z-z0)*dz,(z-z0)*dx-(x-x0)*dz]);
  const pt=(u,y,v)=>[x0+dx*u-dz*v,y,z0+dz*u+dx*v];
  const [streetNorth,recessNorth,innerNorth,innerSouth,recessSouth,streetSouth,
    mainReturn,wingSouth,gardenSouth,gardenNorth,wingNorth,mainNorth]=local;
  const southValley=[wingSouth[0],valley], northValley=[wingNorth[0],valley];

  function pitch(outline,crest,height) {
    const tris=ShapeUtils.triangulateShape(outline.map(p=>new Vector2(...p)),[]);
    for(const tri of tris) {
      for(const sign of [-1,1]) {
        const panel=splitFace(tri.map(i=>outline[i]),crest,sign);
        if(panel.length>2) art.surface(panel.map(([u,v])=>pt(u,height(v),v)),roof,'slate');
      }
    }
  }
  pitch([streetNorth,recessNorth,innerNorth,innerSouth,recessSouth,streetSouth,
    mainReturn,wingSouth,southValley,northValley,wingNorth,mainNorth],roadCrest,roadHeight);
  pitch([northValley,southValley,wingSouth,gardenSouth,gardenNorth,wingNorth],courtCrest,courtHeight);

  // The road elevation has paired lights and singles in a common band of
  // grey slate. Each sash stands slightly proud of its folded flashing.
  function rooflight(u,v,width,depth,height) {
    function rectangle(w,d,lift) {
      return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>{
        const t=v+z*d/2; return pt(u+x*w/2,height(t)+lift,t);
      });
    }
    const kerb=rectangle(width+.10,depth+.10,.032);
    const frame=rectangle(width,depth,.11);
    art.surface(rectangle(width+.19,depth+.24,.024),'#858989');
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      art.surface([kerb[i],kerb[j],frame[j],frame[i]],gutter);
    }
    art.surface(frame,'#525c61');
    art.surface(rectangle(width-.075,depth-.09,.12),'#8295a3','glass');
  }
  // PD-0300 shows the five northern lights in elevation. Register these
  // fractions to the mapped northern eave. The roof plan supplies the five
  // lights south of the recess, with a single at its uphill end.
  for(const u of [1.36,2.50,4.81,5.95,9.48,15.61,18.64,19.83,22.52,23.75])
    rooflight(u,3.34,1.00,.90,roadHeight);
  rooflight(10.05,14.36,.88,.87,courtHeight);
  for(const [p,q,v,y] of [[streetNorth[0],streetSouth[0],roadCrest,roadPeak],
    [wingNorth[0],wingSouth[0],courtCrest,courtPeak]])
    art.beam(pt(p,y+.02,v),pt(q,y+.02,v),.12,.12,'#6f6357');
  art.beam(pt(northValley[0],roadHeight(valley),valley),pt(southValley[0],roadHeight(valley),valley),.10,.17,gutter);

  function elevation(start,end,height,crest,windows,eaveBays) {
    const du=end[0]-start[0], dv=end[1]-start[1], len=Math.hypot(du,dv);
    const tu=du/len, tv=dv/len;
    const setback=eaveBays ? .22 : 0;
    const on=(s,y,out=0)=>pt(start[0]+tu*s+tv*(out-setback),y,start[1]+tv*s-tu*(out-setback));
    const top=s=>height(start[1]+s*tv);
    const panel=(u0,u1,y0,y1,offset,colour,mat)=>
      art.surface([on(u0,y0,offset),on(u1,y0,offset),on(u1,y1,offset),on(u0,y1,offset)],colour,mat);
    const face=(p,col,mat)=>art.surface(p.map(([s,y,d])=>on(s,y,d)),col,mat);
    const openings=windows.map(([s,y,w,z])=>({left:s-w/2,right:s+w/2,sill:y,head:y+z}));
    const cuts=new Set([0,len,...openings.flatMap(o=>[o.left,o.right])]);
    const summit=(crest-start[1])/tv;
    if(summit>0 && summit<len) cuts.add(summit);
    const stations=[...cuts].sort((x,y)=>x-y);
    for(let x=1;x<stations.length;x++) {
      const left=stations[x-1],right=stations[x],mid=(left+right)/2;
      let low=-.32;
      for(const o of openings.filter(o=>mid>o.left && mid<o.right).sort((a,b)=>a.sill-b.sill)) {
        panel(left,right,low,o.sill,0,brick,'brick');
        low=o.head;
      }
      art.surface([on(left,low),on(right,low),on(right,top(right)),on(left,top(left))],brick,'brick');
      if(!eaveBays)art.beam(on(left,top(left),.06),on(right,top(right),.06),.135,.14,gutter);
    }
    for(const {left:L,right:R,sill:B,head:T} of openings) {
      const D=-.11;
      face([[L,B,0],[L,T,0],[L,T,D],[L,B,D]],reveal,'brick');
      face([[R,B,D],[R,T,D],[R,T,0],[R,B,0]],reveal,'brick');
      face([[L,T,D],[L,T,0],[R,T,0],[R,T,D]],reveal);
      panel(L,R,B,T,D,joinery);
      panel(L+.06,R-.06,B+.09,T-.075,D+.013,glass,'glass');
      const mid=(L+R)/2;
      panel(mid-.035,mid+.035,B+.06,T-.055,D+.029,joinery);
      panel(L+.04,R-.04,T-.25,T-.213,D+.025,joinery);
      face([[L-.08,B,.065],[R+.08,B,.065],[R+.08,B+.035,D],[L-.08,B+.035,D]],cill);
      panel(L-.08,R+.08,B-.065,B,.065,cill);
    }
    if(eaveBays) {
      // The north-east elevation shows three broad panels between slender
      // uprights beneath a continuous eave. The central panel holds a sash.
      // Draw the soffit and end returns to close the shallow shadow recess.
      const lip=setback+.13;
      face([[0,top(0)+.015,setback],[len,top(len)+.015,setback],
        [len,top(len)-.075,lip],[0,top(0)-.075,lip]],roof,'slate');
      face([[0,top(0)-.18,lip],[len,top(len)-.18,lip],[len,top(len)-.18,0],[0,top(0)-.18,0]],'#9a8f7d');
      face([[0,top(0)-.075,lip],[len,top(len)-.075,lip],[len,top(len)-.18,lip],[0,top(0)-.18,lip]],gutter);
      for(const s of [0,len])
        face([[s,-.32,0],[s,-.32,setback],[s,top(s),setback],[s,top(s),0]],brick,'brick');
      for(const t of [.017,.33,.675,.983]) {
        const s=len*t;
        art.beam(on(s,-.23,setback),on(s,top(s)-.10,setback),.12,.14,'#978d7e');
      }
      for(const y of [.73,.83])art.beam(on(0,y,.05),on(len,y,.05),.08,.055,'#a39786');
    }
  }

  // The northwest drawing gives the offset ground-floor window and the
  // crest-centred upper window. The shorter gable has a vertically stacked pair.
  const roadWindows=len=>[[len-3.10,.90,3.17,1.85],[len-roadCrest,4.05,3.17,1.64]];
  const courtGable=[[3.38,.90,3.08,1.85],[3.38,4.05,3.08,1.64]];
  const courtyard=[];
  for(const s of [2.1,6.33,10.65,14.78]) {
    courtyard.push([s,3.64,2.84,1.50],[s,1.02,2.78,1.56]);
  }
  const panels=[
    [[5.47,1.24,3.35,1.31]],[],[[1.73,3.58,2.86,1.80]],[],
    [[2.8,.85,2.70,1.43],[7.57,.85,2.70,1.43]],[[4.85,1.04,2.85,1.55],[6.87,4.06,2.84,1.54]],
    [],[[3.12,1.05,2.72,1.57],[3.12,3.73,2.70,1.48]],courtyard,courtGable,[],
    roadWindows(Math.hypot(mainNorth[0]-streetNorth[0],mainNorth[1]-streetNorth[1])),
  ];
  for(let n=0;n<local.length;n++) {
    const rear=n===7 || n===8 || n===9;
    elevation(local[n],local[(n+1)%local.length],rear?courtHeight:roadHeight,rear?courtCrest:roadCrest,panels[n],n===0 || n===4);
  }
  // Where the shorter gables project past the valley, only their upper cheek
  // shows above the neighbouring roof. The outer walls continue to grade.
  for(const corner of [wingSouth,wingNorth]) {
    const u=corner[0], v=corner[1];
    art.surface([pt(u,roadHeight(valley),valley),pt(u,roadHeight(v),v),pt(u,courtHeight(v),v)],brick,'brick');
    art.beam(pt(u,courtHeight(v),v),pt(u,courtHeight(valley),valley),.135,.14,gutter);
  }
  return true;
}
