// The 1913 cricket pavilion on the School Field island. Model coordinates
// run from the centre of the field elevation toward the river at the rear.
import {ringOf, pointInRing} from './geom.js';
import {seededRandom} from './world-art.js';

export const SCHOOL_FIELD_PAVILION_ID='w191317781';
export const SCHOOL_FIELD_SCOREBOX_ID='w904311982';
const front=[-136.5,148.0];
const span=Math.hypot(8.6,6.6), c=8.6/span, s=-6.6/span, yaw=-Math.atan2(s,c);
const site=(u,v)=>[front[0]+u*c-v*s,front[1]+u*s+v*c];
const local=([x,z])=>[(x-front[0])*c+(z-front[1])*s,-(x-front[0])*s+(z-front[1])*c];
const world=([u,h,v])=>{const [x,z]=site(u,v); return [x,h,z];};
const white='#e5e4d7', trim='#f0ece1', grey='#b8bbb0', brick='#ad6a4e';
const floor=.58, stairs=1.12, gap=.93, back=1.96, eave=3.43, ridge=6.53;
const lerp=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
const rect=(u,v,x,z)=>[[u,v],[x,v],[x,z],[u,z]];

function plan(record) {
  const ring=ringOf(record.r[0]).map(local);
  // Match the surveyed outline at the shoulders of the narrower rear range;
  // OSM may start elsewhere, reverse the ring or add points along an edge.
  const controls=[[-5.4,0],[5.4,0],[5.45,7.84],[4.53,7.89],[4.44,12.61],
    [-4.62,12.59],[-4.69,7.75],[-5.47,7.78]];
  const points=controls.map(([u,v])=>ring.reduce((best,p)=>
    Math.hypot(p[0]-u,p[1]-v)<Math.hypot(best[0]-u,best[1]-v) ? p : best));
  const [a,b,d,,,,,h]=points;
  const atBack=(near,far)=>lerp(near,far,(back-near[1])/(far[1]-near[1]));
  const left=atBack(a,h), right=atBack(b,d);
  return {points,room:[left,right,...points.slice(2)],porch:[a,b,right,left]};
}

function railBounds(porch) {
  const l=porch[0][0], r=porch[1][0];
  return [[l,.01,-gap,.13],[gap,.01,r,.13],[l,.01,l+.11,back],[r-.11,.01,r,back],
    [-gap-.055,-stairs,-gap+.045,.06],[gap-.045,-stairs,gap+.055,.06]];
}

export function schoolFieldPavilionGround(record,base) {
  if(record?.id!==SCHOOL_FIELD_PAVILION_ID) return {
    obstacles:record?.id===SCHOOL_FIELD_SCOREBOX_ID ? [record.r.map(ringOf)] : [],
    heightAt:()=>undefined, blocksRail:()=>false
  };
  const {room,porch}=plan(record), rails=railBounds(porch);
  const shapes=[room,...rails.map(bounds=>rect(...bounds))];
  const obstacles=shapes.map(shape=>[shape.map(([u,v])=>site(u,v))]);
  function blocksRail(x,z,r=.32) {
    const [u,v]=local([x,z]);
    if(v < -stairs-r || v > back+r || Math.abs(u) > span/2+r+.15) return false;
    return rails.some(([l,n,right,south])=>{
      const dx=Math.max(l-u,0,u-right), dz=Math.max(n-v,0,v-south);
      return dx*dx+dz*dz <= r*r;
    });
  }
  function heightAt(x,z) {
    const [u,v]=local([x,z]);
    if(v < -stairs || v > back || Math.abs(u) > span/2+.10) return undefined;
    if(v<0 && Math.abs(u)<=gap)
      return base+floor*(Math.min(3,Math.floor((v+stairs)*4/stairs))+1)/4;
    return pointInRing(u,v,porch) ? base+floor : undefined;
  }
  return {obstacles,heightAt,blocksRail};
}

// Small painted lettering on the scorebox and clock dormer. The strokes are
// coplanar triangles rather than a font or a texture download.
const letters={
  A:['14 20 34','13 33'],B:['04 00 20 31 22 02','22 33 24 04'],
  C:['30 10 01 03 14 34'],D:['04 00 20 31 33 24 04'],E:['30 00 04 34','02 22'],
  I:['10 30','20 24','14 34'],K:['00 04','30 02 34'],L:['00 04 34'],
  M:['04 00 12 22 30 34'],N:['04 00 34 30'],O:['10 20 31 33 24 14 03 01 10'],
  R:['04 00 20 31 22 02','12 34'],S:['30 10 01 12 22 33 24 04'],
  T:['00 40','20 24'],V:['00 14 24 30'],W:['00 04 22 34 40'],
  1:['01 10 14','04 24'],9:['22 01 10 20 31 33 24 14'],3:['00 30 12 32 33 24 04']
};

export function drawSchoolFieldPavilion(art,record) {
  if(![SCHOOL_FIELD_PAVILION_ID,SCHOOL_FIELD_SCOREBOX_ID].includes(record.id)) return false;
  const surface=(p,col,mat)=>art.surface(p.map(world),col,mat);
  const box=(u,h,v,w,ht,d,col,mat)=>art.box(...world([u,h,v]),w,ht,d,col,[0,yaw,0],mat);
  const beam=(a,b,w,d,col)=>art.beam(world(a),world(b),w,d,col);
  const wall=(a,b,lo,hi,col,mat)=>surface([[a[0],lo,a[1]],[b[0],lo,b[1]],[b[0],hi,b[1]],[a[0],hi,a[1]]],col,mat);
  const panel=(l,r,lo,hi,v,col,mat)=>wall([l,v],[r,v],lo,hi,col,mat);
  function textAt(str,mid,y,v,h,col) {
    const k=h/4, total=(str.length*4.8-1.8)*k;
    for(let i=0;i<str.length;i++) for(const line of letters[str[i]]||[]) {
      const pts=line.split(' ').map(d=>[mid+total/2-(i*4.8+Number(d[0]))*k,y-Number(d[1])*k]);
      for(let j=1;j<pts.length;j++) {
        const [x0,y0]=pts[j-1],[x1,y1]=pts[j], len=Math.hypot(x1-x0,y1-y0);
        const nx=(y1-y0)/len*k*.22, ny=-(x1-x0)/len*k*.22;
        surface([[x0-nx,y0-ny,v],[x1-nx,y1-ny,v],[x1+nx,y1+ny,v],[x0+nx,y0+ny,v]],col);
      }
    }
  }

  if(record.id===SCHOOL_FIELD_SCOREBOX_ID) {
    const p=ringOf(record.r[0]).map(local);
    const height=v=>3.05-.13*Math.min(6,Math.max(0,v-.55))-.025*Math.max(0,v-6.55);
    const middle=p.reduce(([u,v],[x,z])=>[u+x/p.length,v+z/p.length],[0,0]);
    for(let i=0;i<p.length;i++) {
      const a=p[i],b=p[(i+1)%p.length];
      const at=([u,v],h)=>[u,h,v];
      surface([at(a,-.15),at(b,-.15),at(b,height(b[1])),at(a,height(a[1]))],'#353938','timber');
      surface([at(a,height(a[1])+.035),at(b,height(b[1])+.035),at(middle,height(middle[1])+.035)],'#51524b');
      beam(at(a,height(a[1])),at(b,height(b[1])),.055,.08,'#32352f');
    }
    // The sign faces the square on the first, broader section of the hut.
    const f=Math.min(...p.map(a=>a[1]))-.018, mid=8.37;
    panel(mid-1.70,mid+1.70,.18,2.98,f,'#2b3032');
    textAt('MCSCC',mid,2.92,f-.008,.16,'#deded1');
    for(const [str,u,h] of [['BAT',mid+1.12,2.64],['TOTAL',mid,2.64],['BAT',mid-1.12,2.64],
      ['WKTS',mid+1.06,1.85],['OVERS',mid-1.03,1.85],['LAST MAN',mid+.86,1.07],['INNS',mid-1.02,1.07]]) {
      textAt(str,u,h,f-.008,.115,'#dcded2');
      panel(u-.28,u+.28,h-.48,h-.20,f-.012,'#22282a');
    }
    return true;
  }

  const {points,room,porch}=plan(record);
  const [,,,e,f,g,h]=points;
  const left=porch[0][0]+.07, right=porch[1][0]-.07;
  const bay=(right-left)/5;
  const fascia='#dfded0', glass='#6d8284';
  for(let i=0;i<room.length;i++) wall(room[i],room[(i+1)%room.length],-.23,eave,brick,'brick');
  surface(porch.map(([u,v])=>[u,floor,v]),'#96978a','timber');
  for(const [i,j] of [[0,1],[1,2],[3,0]]) wall(porch[i],porch[j],-.16,floor,grey,'timber');
  for(let j=1;j<4;j++) box(0,j*floor/4,.004,span-.08,.018,.015,'#939a90');
  for(let i=0;i<4;i++) {
    const start=-stairs+i*stairs/4, y=(i+1)*floor/4;
    box(0,y/2,start+stairs/8,gap*2,y,stairs/4,'#a3977d');
    box(0,y-.018,start+.018,gap*2,.036,.042,'#b1a688');
  }
  // Recessed, glazed field elevation with a central blue door and white
  // timber mullions. Bay openings correspond to the five arches of the porch.
  for(let i=0;i<5;i++) {
    const u=left+bay*(i+.5), width=i===2?1.41:1.50, lo=i===2?floor+.025:1.18;
    panel(u-width/2-.06,u+width/2+.06,lo-.06,3.18,back-.009,white);
    panel(u-width/2,u+width/2,lo,3.12,back-.022,i===2?'#536d78':glass,i===2?'timber':'glass');
    if(i===2) panel(u-.54,u+.54,lo+.84,2.59,back-.033,glass,'glass');
    else {
      for(const fraction of [-.25,0,.25])
        box(u+width*fraction,(lo+3.12)/2,back-.041,.031,3.12-lo,.035,trim);
      for(const y of [1.81,2.35]) box(u,y,back-.041,width,.028,.035,trim);
    }
    box(u,2.72,back-.044,width,.055,.042,trim);
  }

  // Rail, hand-cut spandrels, and an open central flight. Both angled side
  // returns are visible in public photographs.
  function rail(u0,v0,u1,v1,y0,y1,top=.91) {
    const len=Math.hypot(u1-u0,v1-v0), count=Math.max(2,Math.round(len/.13));
    beam([u0,y0+top,v0],[u1,y1+top,v1],.075,.085,white);
    beam([u0,y0+.12,v0],[u1,y1+.12,v1],.055,.07,grey);
    for(let i=1;i<count;i++) {
      const t=i/count, y=y0+(y1-y0)*t;
      box(u0+(u1-u0)*t,y+(top+.12)/2,v0+(v1-v0)*t,.045,top-.12,.045,white);
    }
  }
  for(let i=0;i<=5;i++) {
    const u=left+i*bay, v=.074;
    box(u,(floor+eave)/2,v,.12,eave-floor,.13,trim);
    box(u,.34,v,.17,.61,.17,white);
    if(i===5) break;
    const high=eave-.13;
    const profile=[[.05,high-.44],[.09,high-.21],[.18,high-.15],[.5,high-.01],[.82,high-.15],[.91,high-.21],[.95,high-.44]];
    for(let j=1;j<profile.length;j++) {
      const [t0,h0]=profile[j-1],[t1,h1]=profile[j];
      surface([[u+t0*bay,high+.012,v-.06],[u+t1*bay,high+.012,v-.06],
        [u+t1*bay,h1,v-.06],[u+t0*bay,h0,v-.06]],white);
    }
    if(i!==2) {
      rail(u+.04,v,u+bay-.04,v,floor,floor);
      box(u+bay/2,floor+.94,v-.09,.81,.14,.16,'#696a55','timber');
      box(u+bay/2,floor+1.037,v-.09,.76,.075,.145,'#65734e');
    }
  }
  for(const side of [left,right]) {
    rail(side,.08,side,back,floor,floor);
    const sideArch=[[.08,2.81],[.21,3.02],[.99,3.22],[1.82,3.01],[back,2.82]];
    for(let j=1;j<sideArch.length;j++) {
      const [v0,h0]=sideArch[j-1],[v1,h1]=sideArch[j];
      surface([[side,eave,v0],[side,eave,v1],[side,h1,v1],[side,h0,v0]],white);
    }
  }
  for(const u of [-gap,gap]) {
    rail(u,-stairs+.03,u,.06,.035,floor);
    box(u,.53,-stairs+.04,.09,1.00,.09,white);
  }
  box(0,eave-.075,.015,span+.19,.17,.18,fascia);
  // Window and door seen on the rear brick range. The end elevation has
  // two matching gables, also resolved as two ridges by the 1 m survey.
  function sideWindow(x,v,y,wid,ht,side) {
    box(x,y,v,.08,ht+.10,wid+.12,white);
    box(x+side*.048,y,v,.035,ht,wid,'#84908d','glass');
    box(x+side*.073,y,v,.035,ht,.035,white);
  }
  sideWindow((e[0]+f[0])/2,10.08,2.12,1.44,.63,1);
  sideWindow((h[0]+g[0])/2,10.54,2.16,1.44,.63,-1);
  // The 1998 photograph shows a plain joinery panel beside the high window.
  const sideWall=lerp(e,f,(8.65-e[1])/(f[1]-e[1]))[0];
  box(sideWall+.02,1.15,8.65,.055,2.30,.94,'#b5ac90');
  box(sideWall+.059,1.11,8.65,.032,2.18,.81,'#79684e','timber');
  for(const u of [left,right]) box(u,1.65,7.77,.07,3.31,.075,'#5a5145');
  for(const u of [-2.27,2.13]) {
    panel(u-.57,u+.57,1.68,2.35,12.65,white);
    panel(u-.52,u+.52,1.73,2.30,12.664,glass,'glass');
    box(u,2.02,12.68,.037,.58,.027,trim);
  }

  const random=seededRandom(1913);
  function sheet(l,r,L,R,col,rows) {
    const tip=L.every((n,i)=>n===R[i]);
    surface(tip?[l,r,L]:[l,r,R,L],col,'slate');
    for(let i=1;i<rows;i++) {
      const t=i/rows, P=lerp(l,L,t), Q=lerp(r,R,t);
      const a=lerp(l,L,t+.017),b=lerp(r,R,t+.017);
      for(const p of [P,Q,a,b]) p[1]+=.009;
      surface([P,Q,b,a],i%4===0?'#806957':'#876a59');
      // Broken groups of ochre and moss-darkened tiles follow the courses.
      const count=Math.round(Math.hypot(Q[0]-P[0],Q[2]-P[2])*.38);
      for(let j=0;j<count;j++) {
        const x=random()*.91, w=.028+.06*random(), dt=.45/rows;
        const pa=lerp(P,Q,x),pb=lerp(P,Q,x+w);
        const ta=lerp(lerp(l,L,t+dt),lerp(r,R,t+dt),x),tb=lerp(lerp(l,L,t+dt),lerp(r,R,t+dt),x+w);
        ta[1]+=.012;tb[1]+=.012;pa[1]+=.003;pb[1]+=.003;
        surface([pa,pb,tb,ta],random()<.45?'#787654':'#a08065');
      }
    }
  }
  const east=right+.18,west=left-.18, nose=-.12, tail=7.98, rv=3.98;
  const roofPt=(u,y,v)=>[u,y,v], W=roofPt(west,eave,nose),E=roofPt(east,eave,nose);
  const B=roofPt(east,eave,tail),D=roofPt(west,eave,tail);
  const lR=roofPt(-1.84,ridge,rv),rR=roofPt(1.84,ridge,rv);
  sheet(W,E,lR,rR,'#885f50',19); sheet(E,B,rR,rR,'#926b54',19);
  sheet(B,D,rR,lR,'#825d4a',19); sheet(D,W,lR,lR,'#8f6955',19);
  for(const [a,b] of [[W,lR],[D,lR],[lR,rR],[E,rR],[B,rR]])
    beam(a,b,.095,.12,'#916b4f');
  for(const [a,b] of [[W,E],[E,B],[B,D],[D,W]]) beam(a,b,.075,.092,fascia);

  const uL=h[0]-.105,uR=e[0]+.105, rear=(f[1]+g[1])/2+.12, mid=(uL+uR)/2;
  const rearProfile=[[uL,eave],[(uL+mid)/2,5.32],[mid,eave+.025],[(uR+mid)/2,5.32],[uR,eave]];
  const join=y=>tail-(y-eave)/(ridge-eave)*(tail-rv);
  for(let i=0;i<rearProfile.length-1;i++) {
    const [u,y]=rearProfile[i],[x,Y]=rearProfile[i+1];
    const [low,lo,hi,H]=y<Y?[u,y,x,Y]:[x,Y,u,y];
    sheet([low,lo,rear],[low,lo,join(lo)],[hi,H,rear],[hi,H,join(H)],'#95705a',12);
    surface([[u,eave,12.60],[u,y,12.60],[x,Y,12.60],[x,eave,12.60]]
      .filter((p,j,all)=> j===0 || !p.every((v,k)=>v===all[j-1][k])),brick,'brick');
    beam([u,y,rear],[x,Y,rear],.087,.10,trim);
  }
  for(const [u,y] of [rearProfile[1],rearProfile[3]]) beam([u,y,rear],[u,y,join(y)],.085,.10,'#92714e');

  // Clock dormer. Its cheeks run into the sloping field-side roof plane.
  const clockV=-.045, half=1.03, bottom=eave+.012, shoulder=4.24, peak=5.23;
  surface([[-half,bottom,clockV],[half,bottom,clockV],[half,shoulder,clockV],
    [0,peak,clockV],[-half,shoulder,clockV]],trim);
  for(const sign of [-1,1]) {
    const u=half*sign, atRoof=y=>nose+(y-eave)*(rv-nose)/(ridge-eave);
    surface([[u,bottom,clockV],[u,shoulder,clockV],[u,shoulder,atRoof(shoulder)]],white);
    sheet([u,shoulder,clockV-.07],[u,shoulder,atRoof(shoulder)],
      [0,peak,clockV-.07],[0,peak,atRoof(peak)],'#8e6b54',7);
    beam([u,shoulder,clockV-.08],[0,peak,clockV-.08],.081,.095,white);
  }
  function disk(rad,height,v,col) {
    for(let i=0;i<36;i++) {
      const a=i*2*Math.PI/36,b=(i+1)*2*Math.PI/36;
      surface([[0,height,v],[rad*Math.cos(a),height+rad*Math.sin(a),v],[rad*Math.cos(b),height+rad*Math.sin(b),v]],col);
    }
  }
  const cy=4.32;
  disk(.50,cy,clockV-.014,'#526f81'); disk(.396,cy,clockV-.023,'#e1dfc6');
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    beam([.326*Math.sin(a),cy+.326*Math.cos(a),clockV-.03],[.37*Math.sin(a),cy+.37*Math.cos(a),clockV-.03],.018,.018,'#424741');
  }
  beam([0,cy,clockV-.045],[.14,cy+.11,clockV-.045],.026,.026,'#434a43');
  beam([0,cy,clockV-.045],[-.19,cy+.22,clockV-.045],.025,.025,'#434a43');
  textAt('1913',0,3.77,clockV-.016,.164,'#75796e');
  return true;
}
