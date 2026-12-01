import {centroidOf, ringOf} from './geom.js';

export const DANBY_GATEWAY_ID = 'w112185735';

// Local x runs east along the decorated north elevation. Local z runs south
// through the arch. The mapped footprint is oblique to both map axes.
const opening = 1.535, spring = 3.76, gateDepth = .83;
const ashlar = '#cfbd9f', pale = '#ddcbae', moulding = '#d5c3a6';
const cut = '#bba991', worn = '#baaa91', statueStone = '#cfbda2', iron = '#343935';

function gatewayFrame(record) {
  const ring = ringOf(record.r[0]);
  const centre = centroidOf(ring);
  // Select the extremes on each end of the surveyed facade. Averaging the
  // two long edges removes the small taper of the rounded map coordinates.
  const diagonal = ([x,z]) => .87*x + .495*z;
  const side = [...ring].sort((a,b) => diagonal(a) - diagonal(b));
  const west = side[0], east = side.at(-1);
  const westCorners = ring.filter(p => diagonal(p) < diagonal(west) + .23);
  const eastCorners = ring.filter(p => diagonal(p) > diagonal(east) - .23);
  const north = pts => pts.reduce((a,b) => a[1] < b[1] ? a : b);
  const south = pts => pts.reduce((a,b) => a[1] > b[1] ? a : b);
  const wn = north(westCorners), ws = south(westCorners), en = north(eastCorners), es = south(eastCorners);
  const dx = (en[0] + es[0] - wn[0] - ws[0]) / 2, dz = (en[1] + es[1] - wn[1] - ws[1]) / 2;
  const width = Math.hypot(dx,dz), ux = dx / width, uz = dz / width;
  const depth = ((ws[1] + es[1] - wn[1] - en[1])*ux - (ws[0] + es[0] - wn[0] - en[0])*uz) / 2;
  const site = (x,z) => [centre[0] + ux*x - uz*(z-depth/2), centre[1] + uz*x + ux*(z-depth/2)];
  return {site, width, depth, yaw:-Math.atan2(uz,ux)};
}

// The gates sit at the north mouth. Leave the space behind them open; the
// visitor path runs outside the building to the east, through a separate door.
export function danbyGroundPolygons(record) {
  if (record?.id !== DANBY_GATEWAY_ID) return [];
  const {site,width,depth} = gatewayFrame(record), h = width/2;
  const rect = (l,r,n,s) => [[[l,n],[r,n],[r,s],[l,s]].map(([x,z])=>site(x,z))];
  // The movement sampler needs a wider strip than the slender iron rails.
  return [rect(-h,-opening,.04,depth),rect(opening,h,.04,depth),
    rect(-opening,opening,gateDepth-.13,gateDepth+.13)];
}

// A small set of cut capitals for the three inscriptions in the cornice.
// Each two-digit point is a column and row on the letter's 4-by-6 grid.
const capitals = {
  A:['06 20 46','14 34'], B:['06 00 30 41 42 33 03','33 44 45 36 06'],
  C:['41 30 10 01 05 16 36 45'], D:['00 30 41 45 36 06 00'],
  E:['40 00 06 46','03 33'], G:['41 30 10 01 05 16 36 45 43 23'],
  H:['00 06','40 46','03 43'], I:['00 40','20 26','06 46'],
  L:['00 06 46'], M:['06 00 23 40 46'], N:['06 00 46 40'], O:['10 30 41 45 36 16 05 01 10'],
  P:['06 00 30 41 42 33 03'], R:['06 00 30 41 42 33 03','23 46'],
  S:['41 30 10 01 02 13 33 44 45 36 16 05'], T:['00 40','20 26'],
  V:['00 26 40'], X:['00 46','40 06'], '&':['46 02 11 21 32 03 05 16 36 44'],
};

/** Draw the two exterior faces into the caller's terrain-aligned makeArt batch. */
export function drawDanbyGateway(art, record, baseY=0) {
  if (record?.id !== DANBY_GATEWAY_ID) return false;
  const {site,width,depth,yaw} = gatewayFrame(record);
  const half = width/2, bay = half*.666, pilasterSpacing = half*.225;
  const point = ([x,y,z]) => { const [wx,wz]=site(x,z); return [wx,y+baseY,wz]; };
  const surface = (pts,color,material='plain') => art.surface(pts.map(point),color,material);
  const box = (l,r,b,t,n,s,color,mat='plain') => art.box(...point([(l+r)/2,(b+t)/2,(n+s)/2]),
    r-l,t-b,s-n,color,[0,yaw,0],mat);
  const cylinder = (x,y,z,r,h,color,mat='plain') =>
    art.add('round',...point([x,y,z]),r,h,r,color,[0,yaw,0],mat);

  // Vermiculated bands alternate with smooth courses. Short pale raised
  // marks on the rough face remain readable where the pilasters face away
  // from the sun. Only the exposed portion of each drum needs geometry.
  function drum(x, bottom, height, radius, rough, seed) {
    const at=(a,y,r)=>[x+r*Math.sin(a),y,.39-r*Math.cos(a)];
    const start=-1.98, sweep=3.96, n=9;
    for(let k=0;k<n;k++) {
      const a=start+sweep*k/n, b=start+sweep*(k+1)/n, top=bottom+height;
      surface([at(a,bottom,radius),at(b,bottom,radius),at(b,top,radius),at(a,top,radius)],rough?worn:ashlar);
      if(rough) {
        for(const y of [bottom,top]) surface([at(a,y,radius),at(b,y,radius),
          at(b,y,radius-.034),at(a,y,radius-.034)],worn);
      }
    }
    if(!rough) return;
    for(let i=0;i<15;i++) {
      const phase=(i+1)*2.39996+seed, a=-1.48+(i%5)*.70+.14*Math.sin(phase);
      const y=bottom+height*(.19+.28*Math.floor(i/5)+.075*Math.cos(phase));
      const r=radius+.005, dy=.022*Math.cos(phase), run=.095+.035*Math.sin(phase);
      surface([at(a-run,y-dy,r),at(a,y+.023,r+.002),
        at(a+run,y+dy+.011,r),at(a+run,y+dy-.01,r),at(a,y+.002,r+.002)],
        i%3?'#ccbaa0':'#a99781');
    }
  }

  // Extruded semicircular opening. Each segment has an actual stone soffit;
  // a viewer can see out of the rear arch and between every iron upright.
  function arch(cx, radius, base, top, front, back, color, n=16) {
    const arc = k => [cx + radius*Math.cos(Math.PI*k/n), base + radius*Math.sin(Math.PI*k/n)];
    for (let k=0;k<n;k++) {
      const [x,y]=arc(k), [u,v]=arc(k+1);
      for (const d of [front,back]) surface([[x,y,d],[u,v,d],[u,top,d],[x,top,d]],color);
      surface([[x,y,front],[u,v,front],[u,v,back],[x,y,back]],cut);
    }
  }
  function wedge(cx,y,radius,outer,a,b,d,back,color,mat='plain') {
    const at=(r,t,z)=>[cx+Math.cos(t)*r,y+Math.sin(t)*r,z];
    const front=[at(radius,a,d),at(outer,a,d),at(outer,b,d),at(radius,b,d)];
    surface(front,color,mat);
    for(let k=0;k<4;k++) {
      const p=front[k], q=front[(k+1)%4];
      surface([p,q,[q[0],q[1],back],[p[0],p[1],back]],color,mat);
    }
  }

  // Roof slopes, pediment and projecting raking mouldings. Each front side
  // bay has its own pediment standing proud of the main one.
  function gable(cx, span, bottom, peak, n, s, roof) {
    for (const d of [n,s]) {
      surface([[cx-span,bottom,d],[cx+span,bottom,d],[cx,peak,d]],ashlar);
      const outer = d === n ? d-.045 : d+.045;
      for (const u of [-span,span]) {
        surface([[cx+u,bottom,outer],[cx,peak,outer],[cx,peak-.145,outer],[cx+u,bottom-.145,outer]],pale);
        surface([[cx+u,bottom-.16,outer],[cx,peak-.16,outer],[cx,peak-.205,outer],[cx+u,bottom-.205,outer]],cut);
      }
    }
    for (const u of [-span,span]) surface([[cx+u,bottom,n],[cx,peak,n],[cx,peak,s],[cx+u,bottom,s]],roof);
    surface([[cx-span,bottom,n],[cx+span,bottom,n],[cx+span,bottom,s],[cx-span,bottom,s]],ashlar);
  }

  // Curved niche shell recessed behind the columns. A half-dome closes the
  // round head. The darkening towards its back is visible in overcast light.
  function niche(x,floor,r,head,front,sink,color) {
    const n=10, profile=(i,a)=>[x+r*Math.cos(i*Math.PI/n)*Math.cos(a),
      head+r*Math.sin(a), front+sink*Math.sin(i*Math.PI/n)*Math.cos(a)];
    for(let i=0;i<n;i++) {
      const a=profile(i,0), b=profile(i+1,0);
      surface([[a[0],floor,a[2]],[b[0],floor,b[2]],b,a],color);
      for(let j=0;j<3;j++) {
        const lo=j*Math.PI/6, hi=(j+1)*Math.PI/6;
        const patch=[profile(i,lo),profile(i+1,lo),profile(i+1,hi)];
        if(j<2) patch.push(profile(i,hi));
        surface(patch,color);
      }
    }
  }

  function royalFigure(cx, base, d, rightHand, bust=false) {
    // Tapered sections form head, cuirass and draped cloth. All coordinates
    // are local to the statue; the two full figures have different stances.
    function form(sections, color, n=8) {
      const ring = ([x,y,z,rx,rz])=>Array.from({length:n},(_,k)=>{
        const a=2*Math.PI*k/n;
        return [cx+x+rx*Math.cos(a),base+y,d+z+rz*Math.sin(a)];
      });
      let lower=ring(sections[0]);
      for(const section of sections.slice(1)) {
        const upper=ring(section);
        for(let i=0;i<n;i++) {
          const j=(i+1)%n;
          surface([lower[i],lower[j],upper[j],upper[i]],color);
        }
        lower=upper;
      }
      surface(lower,color);
    }
    const headY=bust?.39:1.55, headX=bust?-.012:rightHand*.022;
    form([[headX,headY-.085,0,.075,.073],[headX,headY+.025,0,.069,.066]],statueStone);
    form([[headX,headY,0,.074,.085],[headX,headY+.09,-.04,.118,.105],
      [headX,headY+.20,-.02,.124,.11],[headX,headY+.265,0,.091,.089],
      [headX,headY+.28,0,.049,.052]],statueStone);
    form([[headX,headY+.055,.058,.11,.068],[headX,headY+.19,.045,.134,.10],
      [headX,headY+.265,.026,.105,.088]],worn);
    surface([[cx+headX-.03,base+headY+.16,d-.124],[cx+headX,base+headY+.075,d-.17],
      [cx+headX+.035,base+headY+.10,d-.124]],pale);
    if(bust) {
      form([[0,0,0,.15,.105],[0,.105,0,.25,.14],[0,.30,.012,.31,.135],[0,.42,0,.125,.10]],statueStone);
      surface([[cx-.22,base+.32,d-.087],[cx+.095,base+.395,d-.105],
        [cx+.17,base+.24,d-.145],[cx-.15,base+.11,d-.14]],pale);
      return;
    }
    for(const leg of [-1,1]) {
      const shift=leg*rightHand;
      form([[leg*.125,.035,-.07,.073,.125],[leg*.12,.14,.015,.058,.062],
        [leg*.15,.42,.035*shift,.077,.077],[leg*.12,.62,.018*shift,.071,.073],
        [leg*.11,.82,.026,.114,.10]],statueStone);
    }
    form([[0,.67,0,.235,.16],[.024,.81,0,.219,.15],[0,1.025,0,.155,.135],
      [0,1.28,0,.216,.157],[0,1.42,.01,.255,.15],[0,1.51,0,.11,.11]],statueStone);
    for(const side of [-1,1]) {
      const elbow=side*rightHand>0?.34:.265;
      const handY=side*rightHand>0?1.26:.93;
      form([[side*(elbow-.065),handY-.041,-.105,.044,.05],[side*(elbow-.07),handY+.035,-.098,.058,.057],
        [side*elbow,1.17,.012,.072,.075],
        [side*.22,1.4,.026,.095,.10]],statueStone);
    }
    // Stone cloak falling from one shoulder in pleats, crossing the torso.
    const s=rightHand, cape=(x,y,z)=>[cx+s*x,base+y,d+z];
    surface([cape(-.16,1.47,-.12),cape(-.23,1.39,-.132),cape(.14,1.067,-.162),
      cape(.22,1.16,-.13)],pale);
    const fold=[[-.18,.71,-.19],[-.055,.65,-.235],[.02,.73,-.178],[.11,.61,-.194],
      [.18,.53,-.141],[.26,s>0?.31:.55,-.075],[.28,s>0?.45:.65,.052]];
    for(let k=1;k<fold.length;k++) surface([cape(.17,1.085,-.15),cape(...fold[k-1]),cape(...fold[k])],
      k%2?pale:ashlar);
  }

  function inscription(word,cx,y,span,z) {
    const count=[...word].reduce((sum,c)=>sum+(c===' '?2.5:5.3),0);
    const sx=span/count, sy=.158/6, weight=.018;
    let cursor=cx+span/2;
    for (const c of word) {
      for (const path of capitals[c] || []) {
        let last;
        for(const [u,v] of path.split(' ')) {
          const pt=[cursor-u*sx,y-v*sy];
          if(last) {
            const dx=pt[0]-last[0], dy=pt[1]-last[1], len=Math.hypot(dx,dy);
            const a=-dy*weight/(2*len), b=dx*weight/(2*len);
            surface([[last[0]+a,last[1]+b,z],[pt[0]+a,pt[1]+b,z],
              [pt[0]-a,pt[1]-b,z],[last[0]-a,last[1]-b,z]],'#887a68');
          }
          last=pt;
        }
      }
      cursor-=(c===' '?2.5:5.3)*sx;
    }
  }

  function cartouche(cx,y,z,scale) {
    const at=(x,h,d)=>[cx+x*scale,y+h*scale,z+d*scale];
    surface([at(-.27,.2,0),at(.27,.2,0),at(.22,-.12,0),at(0,-.31,0),at(-.22,-.12,0)],cut);
    const boss=at(0,-.025,-.092);
    for(const sign of [-1,1]) {
      surface([boss,at(sign*.21,.154,-.024),at(sign*.17,-.105,-.025),at(0,-.244,-.024)],moulding);
      surface([at(sign*.205,.13,0),at(sign*.28,.31,-.01),at(sign*.39,.27,-.035),
        at(sign*.32,.19,-.02)],pale);
      surface([at(sign*.26,.05,-.012),at(sign*.34,-.036,-.035),at(sign*.25,-.188,-.02)],moulding);
    }
    surface([at(-.155,.215,-.01),at(-.22,.33,-.025),at(-.08,.30,-.02),at(0,.405,-.04),
      at(.08,.30,-.02),at(.22,.33,-.025),at(.155,.215,-.01)],pale);
  }

  // The rear is quieter dressed stone, with two tiers of paired empty
  // niches and the five conspicuous spreading stones above the opening.
  const rear=depth-.36, face=.54, lintel=6.02;
  for (const sign of [-1,1]) {
    const l=sign<0?-half:opening, r=sign<0?-opening:half;
    box(l,r,-.42,lintel,.88,rear-.22,ashlar,'masonry');
    const jamb=opening*sign;
    surface([[jamb,-.42,rear-.23],[jamb,lintel,rear-.23],[jamb,lintel,rear],[jamb,-.42,rear]],cut);
    for (const u of [bay-.54,bay+.54]) {
      for (const [floor,head] of [[.28,2.76],[4.22,6.04]]) {
        niche(sign*u,floor,.445,head,rear,-.25,cut);
        box(sign*u-.48,sign*u+.48,floor-.11,floor,rear-.06,rear+.04,moulding);
      }
    }
    box(l,r,-.42,.25,rear-.24,rear+.14,cut);
    box(l,r,3.44,3.66,rear-.25,rear+.15,worn,'rubble');
  }
  arch(0,opening,spring,lintel,face,rear,ashlar);
  for(let i=0;i<13;i++) {
    const a=i*Math.PI/13+.005, b=(i+1)*Math.PI/13-.005;
    wedge(0,spring,opening,i===6?1.99:1.86,a,b,i%2?.424:.37,.56,
      i%2?ashlar:worn,i%2?'plain':'rubble');
  }
  for(let i=1;i<=5;i++) {
    const a=i*Math.PI/6;
    wedge(0,spring,opening,2.64,a-.085,a+.085,rear+.055,rear-.03,worn,'rubble');
  }
  box(-half,half,lintel,6.69,.72,rear-.29,ashlar);
  gable(0,half+.09,6.67,9.08,.66,rear+.18,'#a99d87');
  // Rear central tablet and smaller projecting pediment sit in front of
  // the broad main gable. The niches rise into the eaves at either side.
  box(-half,half,6.5,6.70,rear-.29,rear+.16,moulding);
  box(-2.35,2.35,6.65,7.37,rear+.025,rear+.26,ashlar);
  box(-2.43,2.43,7.36,7.47,rear+.025,rear+.33,moulding);
  gable(0,2.49,7.47,8.6,rear-.27,rear+.33,'#b1a58d');

  for (const sign of [-1,1]) {
    const x=sign*bay, r=.59, low=2.99, head=4.75;
    const l=sign<0?-half:opening, end=sign<0?-opening:half;
    box(l,end,-.42,low,.37,.91,ashlar,'masonry');
    box(l,x-r,low,5.65,face,.91,ashlar);
    box(x+r,end,low,5.65,face,.91,ashlar);
    arch(x,r,head,5.65,face,.89,ashlar,10);
    niche(x,low,r,head,face,.30,cut);
    box(x-.56,x+.56,low-.095,low+.03,.32,.73,moulding);
    box(x-.45,x+.45,low+.03,low+.12,.40,.81,worn);
    box(x-.56,x+.56,1.58,2.25,.325,.41,worn,'rubble');
    royalFigure(x,low+.12,.575,sign);
    for(const u of [x-pilasterSpacing,x+pilasterSpacing]) {
      for(const [b,t,radius] of [[-.42,.17,.415],[.17,.23,.446],[.23,.32,.39],
        [.32,.88,.365],[.88,.98,.425],[.98,1.07,.38],[1.07,1.15,.403],[1.15,1.28,.35]]) {
        if(t<=.88) box(u-radius,u+radius,b,t,.39-radius,.90,moulding);
        else cylinder(u,(b+t)/2,.39,radius,t-b,moulding);
      }
      const levels=13, band=(5.55-1.28)/levels;
      for(let j=0;j<levels;j++) {
        const rough=j%2===0, taper=.025*j/levels;
        drum(u,1.28+j*band,band,(rough?.341:.315)-taper,rough,j+u);
      }
      for(const [b,t,rad] of [[5.55,5.62,.322],[5.62,5.7,.355],[5.7,5.78,.38]]) {
        cylinder(u,(b+t)/2,.39,rad,t-b,moulding);
      }
      box(u-.39,u+.39,5.77,5.87,-.005,.90,moulding);
      box(u-.33,u+.33,5.87,6.16,.07,.90,ashlar);
    }
    const span=pilasterSpacing+.50;
    box(x-span,x+span,5.98,6.11,.10,.89,cut);
    box(x-span-.045,x+span+.045,6.11,6.22,.035,.91,moulding);
    box(x-span,x+span,6.22,6.62,.025,.91,pale);
    box(x-span-.07,x+span+.07,6.62,6.73,-.05,.92,moulding);
    gable(x,span+.11,6.72,7.76,-.05,1.37,'#b6aa94');
    cartouche(x,7.04,-.062,.54);
    inscription(sign>0?'GLORIAE DEI OPT MAX':'IN VSVM ACAD & REIPVB',x,6.51,span*1.81,.018);
  }
  box(-1.75,1.75,6.11,6.20,.48,.88,cut);
  box(-1.78,1.78,6.2,6.66,.44,.88,pale);
  inscription('HONORI CAROLI REGIS',0,6.51,3.03,.43);

  // Recessed central bust and a pair of small armorial cartouches in the tympanum.
  niche(0,6.67,.54,7.70,.22,.25,cut);
  for(let i=0;i<10;i++) wedge(0,7.70,.54,.62,i*Math.PI/10,(i+1)*Math.PI/10,.18,.63,moulding);
  for(const sign of [-1,1]) {
    box(sign*.58-.04,sign*.58+.04,6.66,7.70,.18,.67,moulding);
    cartouche(sign*1.27,7.34,.56,1.43);
  }
  box(-.28,.28,6.68,6.79,.24,.61,moulding);
  royalFigure(0,6.80,.34,1,true);

  // A pair of low iron leaves. The arch and its axial garden view remain
  // visible above the gate and through the narrow vertical sections.
  for(const sign of [-1,1]) {
    const mid=sign*opening/2;
    for(const y of [.10,1.36]) box(mid-opening/2,mid+opening/2,y-.035,y+.035,gateDepth-.025,gateDepth+.025,iron);
    for(let k=0;k<12;k++) {
      const u=sign*(.026+k*(opening-.06)/11);
      const h=k===0?1.65:1.48;
      box(u-.017,u+.017,.06,h,gateDepth-.018,gateDepth+.018,iron);
      art.add('tip',...point([u,h+.041,gateDepth]),.037,.092,.037,iron,[0,yaw,0]);
    }
  }
  return true;
}
