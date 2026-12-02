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

// Plate 8 shows a narrow soldier head and a pitched brick sill around each
// two-light sash. Their upright bed joints differ from the running brickwork.
function brickCasement(face,panel,L,R,B,T) {
  const mortar='#93806c', seal='#493536', frame='#8a4c4e';
  const palette=['#9e7e5f','#a38667','#987b60','#aa8d6d','#9f8368'];
  const count=Math.round((R-L+.06)/.077), pitch=(R-L+.06)/count;
  panel(L-.03,R+.03,T,T+.207,.007,mortar);
  panel(L-.03,R+.03,B-.15,B-.028,.072,mortar);
  face([[L-.03,B-.028,.072],[R+.03,B-.028,.072],[R+.03,B+.014,-.09],[L-.03,B+.014,-.09]],mortar);
  for(let j=0;j<count;j++) {
    const a=L-.03+j*pitch+.0035,b=a+pitch-.007;
    panel(a,b,T+.008,T+.203,.010,palette[(j*7+1)%palette.length]);
    const colour=palette[(j*3+Math.floor(j/5))%palette.length];
    panel(a,b,B-.144,B-.033,.075,colour);
    face([[a,B-.025,.075],[b,B-.025,.075],[b,B+.017,-.09],[a,B+.017,-.09]],colour);
  }
  const mid=(L+R)/2;
  panel(L,R,B,T,-.11,seal);
  for(const [a,b,leftRail,rightRail,tint] of [[L,mid,.066,.033,glass],[mid,R,.033,.066,'#6d8793']]) {
    panel(a+leftRail+.010,b-rightRail-.010,B+.113,T-.091,-.097,tint,'glass');
    panel(a,b,B+.012,B+.10,-.077,frame);
    panel(a,b,T-.078,T-.010,-.077,frame);
    panel(a,a+leftRail,B+.10,T-.078,-.077,frame);
    panel(b-rightRail,b,B+.10,T-.078,-.077,frame);
  }
  panel(mid-.034,mid+.034,B+.021,T-.019,-.069,frame);
  panel(L+.012,R-.012,T-.057,T-.020,-.067,'#895456');
}

function ridgeTiles(art,pt,start,end,crest,y) {
  const length=end-start, count=Math.round(length/.45);
  const tile=['#73675b','#786a5e','#6e6358','#73665c'];
  for(let i=0;i<count;i++) {
    const a=start+length*i/count,b=a+length/count-.007;
    const hood=u=>[[-.145,-.072],[-.086,.047],[0,.083],[.086,.047],[.145,-.072]]
      .map(([v,h])=>pt(u,y+h,crest+v));
    const p=hood(a),q=hood(b);
    for(let j=1;j<p.length;j++)
      art.surface([p[j-1],q[j-1],q[j],p[j]],tile[i%tile.length]);
    if(i===0)art.surface(p,'#554f48');
    if(i===count-1)art.surface(q,'#554f48');
  }
}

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
  ridgeTiles(art,pt,streetNorth[0]-.11,streetSouth[0]+.05,roadCrest,roadPeak);
  ridgeTiles(art,pt,wingNorth[0]-.11,wingSouth[0]+.05,courtCrest,courtPeak);
  art.beam(pt(northValley[0],roadHeight(valley),valley),pt(southValley[0],roadHeight(valley),valley),.10,.17,gutter);

  function elevation(n,height,crest,windows) {
    const start=local[n],end=local[(n+1)%local.length];
    const eaveBays=n===0 || n===4, gable=n===11 || n===9;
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
      if(!eaveBays && !gable && n!==8)art.beam(on(left,top(left),.06),on(right,top(right),.06),.135,.14,gutter);
    }
    for(const {left:L,right:R,sill:B,head:T} of openings) {
      const D=-.11;
      face([[L,B,0],[L,T,0],[L,T,D],[L,B,D]],reveal,'brick');
      face([[R,B,D],[R,T,D],[R,T,0],[R,B,0]],reveal,'brick');
      face([[L,T,D],[L,T,0],[R,T,0],[R,T,D]],reveal);
      if(gable || n===8) {
        brickCasement(face,panel,L,R,B,T);
        continue;
      }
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
    if(gable) {
      // The small lip turns the slate finish over the end wall; the head of
      // each ridge tile remains visible from the forecourt.
      for(const [a,b] of [[0,summit],[summit,len]]) {
        face([[a,top(a),0],[b,top(b),0],[b,top(b),.115],[a,top(a),.115]],roof);
        face([[a,top(a),.115],[b,top(b),.115],[b,top(b)-.065,.115],[a,top(a)-.065,.115]],'#544f4a');
      }
    }
    if(n===8) {
      // On the long court elevation the slate projects past the upper
      // casements, casting a deep narrow shadow on the brick below.
      const out=.275, drop=.767*out;
      face([[0,top(0),0],[len,top(len),0],[len,top(len)-drop,out],[0,top(0)-drop,out]],roof);
      face([[0,top(0)-drop-.086,out],[len,top(len)-drop-.086,out],
        [len,top(len)-drop-.086,0],[0,top(0)-drop-.086,0]],'#746957');
      face([[0,top(0)-drop,out],[len,top(len)-drop,out],
        [len,top(len)-drop-.09,out],[0,top(0)-drop-.09,out]],'#46403b');
      art.beam(on(0,top(0)-drop-.042,out+.031),on(len,top(len)-drop-.042,out+.031),.094,.091,'#3b3b39');
    }
    // PD-0020 identifies rainwater pipes at the re-entrant forecourt corner,
    // the street recess, and twice on the southern stretch of the street eave.
    const drains=n===10?[.15]:n===2?[.16]:n===4?[len*.335,len*.704]:[];
    for(const s of drains) {
      const topY=top(s)-.14, depth=n===4 ? setback+.04 : .11;
      const colour='#464541';
      art.beam(on(s,topY,depth),on(s,topY-.19,.076),.085,.085,colour);
      const [x,,z]=on(s,0,.076);
      art.add('round',x,(topY-.19-.16)/2,z,.043,topY-.19+.16,.043,colour);
      for(let y=.38;y<topY-.2;y+=1.46)art.add('round',x,y,z,.05,.052,.05,'#655f55');
    }
  }

  // The northwest drawing gives the offset ground-floor window and the
  // crest-centred upper window. The shorter gable has a vertically stacked pair.
  const roadWindows=len=>[[len-3.50,1.22,2.96,1.47],[len-roadCrest,4.13,2.96,1.28]];
  const courtWindow=gardenNorth[1]-courtCrest;
  const courtGable=[[courtWindow,1.22,2.96,1.47],[courtWindow,4.13,2.96,1.28]];
  const courtyard=[];
  for(const s of [2.1,6.33,10.65,14.78]) {
    courtyard.push([s,3.69,2.84,1.45],[s,1.08,2.78,1.50]);
  }
  const panels=[
    [[5.47,1.24,3.35,1.31]],[],[[1.73,3.58,2.86,1.80]],[],
    [[2.8,.85,2.70,1.43],[7.57,.85,2.70,1.43]],[[4.85,1.04,2.85,1.55],[6.87,4.06,2.84,1.54]],
    [],[[3.12,1.05,2.72,1.57],[3.12,3.73,2.70,1.48]],courtyard,courtGable,[],
    roadWindows(Math.hypot(mainNorth[0]-streetNorth[0],mainNorth[1]-streetNorth[1])),
  ];
  for(let n=0;n<local.length;n++) {
    const rear=n===7 || n===8 || n===9;
    elevation(n,rear?courtHeight:roadHeight,rear?courtCrest:roadCrest,panels[n]);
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
