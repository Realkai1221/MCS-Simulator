// St Hilda’s Hall (Cowley House, its attached wings and the Kathleen Major Library).
// See data/st-hildas-hall.md for the survey, photographs and registration datum.
export const HILDAS_HALL_ID = 'r12605133';

// Reference axes from the library's mapped north wall. u runs toward Cowley
// Place, v south along the building, and y is relative to its terrain foundation.
const angle=Math.atan2(1.7,13.5), c=Math.cos(angle), s=Math.sin(angle);
function point(u,v,y) { return [-27.8+c*u-s*v,y,29.6+s*u+c*v]; }

function hallGeometry(art) {
  const face=(points,colour,material='plain')=>art.surface(points.map(p=>point(...p)),colour,material);
  const box=(u,v,y,w,d,h,colour,material='plain')=>{
    art.box(...point(u,v,y),w,h,d,colour,[0,-angle,0],material);
  };
  const beam=(a,b,w,d,colour)=>art.beam(point(...a),point(...b),w,d,colour);
  function wall(a,b,low,high,colour) {
    face([[...a,low],[...b,low],[...b,high],[...a,high]],colour,'masonry');
  }
  // In the local plan each exterior edge has its building on the left.
  function facade(a,b) {
    const du=b[0]-a[0], dv=b[1]-a[1], len=Math.hypot(du,dv);
    const tu=du/len,tv=dv/len,yaw=-angle-Math.atan2(dv,du);
    function at(t,h,n=0) { return [a[0]+du*t+tv*n,a[1]+dv*t-tu*n,h]; }
    function block(t,h,w,height,d,offset,col,material='plain') {
      art.box(...point(...at(t,h,offset)),w,height,d,col,[0,yaw,0],material);
    }
    return {len,at,block};
  }
  function window(a,b,t,y,w,h,opts={}) {
    const panel=facade(a,b),{block,at,len}=panel;
    const {trim='#d7d2bf',cols=2,rows=2,arch=false,shutters=false}=opts;
    const glass=opts.glass??'#425965', recess='#655e50';
    const archH=arch ? (arch==='pointed' ? w*.62 : w*.46) : 0;
    const foot=y-h/2, spring=y+h/2-archH, rectH=spring-foot;
    const centre=(foot+spring)/2;
    block(t,centre,w+.14,rectH+.12,.065,.025,recess);
    block(t,centre,w,rectH,.065,.065,trim);
    block(t,centre,w-.14,rectH-.15,.040,.112,glass,'glass');
    for(let i=1;i<rows;i++) block(t,foot+i*rectH/rows,w-.12,i===Math.ceil(rows/2) ? .056 : .036,.028,.147,trim);
    for(let i=1;i<cols;i++) block(t+(i/cols-.5)*w/len,centre,.047,rectH-.10,.028,.147,trim);
    block(t,foot-.06,w+.23,.105,.20,.057,'#c2bdab');
    if(shutters) for(const sign of [-1,1]) {
      const atT=t+sign*w*.76/len;
      block(atT,centre,w*.43,rectH,.07,.045,'#a7b0aa');
      for(let i=1;i<9;i++) block(atT,foot+i*rectH/9,w*.35,.034,.035,.091,'#85948e');
    }
    if(!arch) return;
    const edge=(n)=>{
      const x=(n-.5)*w;
      const f=arch==='pointed' ? Math.sin(Math.PI*(.5-Math.abs(n-.5)))**.72*(1-.38*Math.abs(2*n-1)) :
        Math.sqrt(Math.max(0,1-(2*n-1)**2));
      return [x,spring+archH*f];
    };
    for(let i=0;i<12;i++) {
      const [x0,h0]=edge(i/12),[x1,h1]=edge((i+1)/12);
      const z0=t+x0/len,z1=t+x1/len;
      face([at(z0,spring,.11),at(z1,spring,.11),at(z1,h1,.11),at(z0,h0,.11)],glass,'glass');
      const outer=(x,h)=>at(t+x*(1+.23/w)/len,h+.11,.115);
      face([at(z0,h0,.115),at(z1,h1,.115),outer(x1,h1),outer(x0,h0)],opts.archColours?.[i%opts.archColours.length]??trim);
    }
    block(t,spring,w,.055,.035,.144,trim);
  }
  return {point,face,box,beam,wall,facade,window};
}

const slate='#56585b', stone='#c9bea0', buff='#a79572', red='#a26349';
const pale='#dedbca', threshold=-1.34;

function woodwardWing(art,m) {
  // The 1860s wing projects on both elevations. On the lawn Cooper added
  // straight-headed sashes above the older two-storey polychrome canted bay.
  const west=[[.15,25.18],[-.66,26.64],[-.66,31.54],[.24,33.14]];
  const east=[[10.65,26.17],[13.88,26.17],[13.91,33.63],[11,33.69]];
  for(const side of [west.slice().reverse(),east]) {
    for(let i=1;i<side.length;i++) {
      const a=side[i-1],b=side[i],f=m.facade(a,b);
      m.wall(a,b,threshold,12.91,buff);
      for(const h of [.35,4.56,5.01,8.92,12.82]) {
        f.block(.5,h,f.len+.02,h===8.92 ? .28 : .12,.16,.035,h===8.92?stone:'#928368');
      }
      if(side===east) {
        if(i===2) {
          for(const h of [1.64,2.96,4.72,5.08,6.14,7.88,8.74,9.67,11.73])
            f.block(.5,h,f.len,.14,.055,.034,red,'masonry');
          for(const t of [.25,.72]) {
            m.window(a,b,t,3.0,.97,1.53,{cols:2,rows:2,arch:'pointed',trim:stone,archColours:[red,stone]});
            m.window(a,b,t,7.15,1.08,2.02,{cols:1,rows:2,arch:'round',trim:stone,archColours:[red,stone]});
            m.window(a,b,t,10.83,1.04,1.69,{cols:2,rows:2,trim:pale});
          }
        }
        continue;
      }
      for(const h of [1.06,2.07,3.22,3.92,5.48,6.91,7.92,8.25]) {
        f.block(.5,h,f.len,.095,.045,.029,red,'masonry');
      }
      const broad=f.len>4, n=broad?3:1;
      for(let k=0;k<n;k++) {
        const t=(k+.5)/n;
        const w=broad?1.12:.91;
        m.window(a,b,t,2.41,w,3.15,{cols:1,rows:1,arch:'pointed',trim:stone,archColours:[red,stone]});
        m.window(a,b,t,6.82,w*.91,2.45,{cols:1,rows:2,arch:'pointed',trim:'#b6a586',archColours:[red,'#d1bfa1']});
      }
      const upperCount=broad?2:1;
      for(let j=0;j<upperCount;j++) m.window(a,b,(j+.5)/upperCount,10.92,1.05,1.82,{cols:2,rows:3,trim:pale});
    }
  }
  // The Cowley photograph shows a stone oriel on the short southern return,
  // with paired arched lights above it and bands of red brick in the spandrels.
  const ret=m.facade(east[2],east[3]);
  for(const h of [1.65,3.45,4.50,5.47,7.50,8.0,9.55,11.76]) ret.block(.5,h,ret.len,.11,.06,.046,red,'masonry');
  for(const [y,h,w] of [[7.14,1.72,.81],[10.94,1.32,.73]]) {
    for(const t of [.31,.69]) m.window(east[2],east[3],t,y,w,h,{cols:1,rows:2,arch:'round',trim:stone,archColours:[red,stone]});
  }
  const oriel=[[13.78,33.64],[13.45,34.21],[11.58,34.20],[11.20,33.65]];
  for(let i=1;i<oriel.length;i++) {
    const a=oriel[i-1],b=oriel[i];
    m.wall(a,b,1.18,4.98,stone);
    m.window(a,b,.5,3.14,i===2?1.44:.41,2.39,{cols:i===2?3:1,rows:2,trim:pale});
    const f=m.facade(a,b);
    for(const h of [1.21,4.88]) f.block(.5,h,f.len+.06,.14,.13,.03,'#9b917b');
    m.face([[...a,4.98],[...b,4.98],[12.60,33.48,5.96]],slate,'slate');
  }
  // A narrow slated weathering course traces the bay between its arched storeys.
  for(let i=0;i<west.length-1;i++) {
    const f=m.facade(west[i+1],west[i]);
    m.face([f.at(0,4.52,.22),f.at(1,4.52,.22),f.at(1,4.89),f.at(0,4.89)],slate,'slate');
  }
  // Hipped transverse roof. The library connector runs part-way down the
  // northern slope in a pair of valleys, all visible in the surface model.
  const e=12.89, h=15.55, a=[1.85,29.45,h],b=[10.6,29.61,h];
  for(let i=0;i<west.length-1;i++) m.face([[...west[i],e],[...west[i+1],e],a],slate,'slate');
  m.face([[...west[3],e],[...east[2],e],b,a],'#575b60','slate');
  m.face([[...east[2],e],[...east[1],e],b],slate,'slate');
  m.face([[...west[0],e],[...east[1],e],b,a],'#606167','slate');
  const north=[[3.35,25.482,12.72],[5.85,25.717,15.49],[7.45,25.868,15.49],[9.15,26.029,12.72]];
  const middle=north.map(([u,,y])=>[u,29.4,y]);
  for(let i=1;i<4;i++) m.face([north[i-1],north[i],middle[i],middle[i-1]],'#626267','slate');
  m.beam(a,b,.09,.09,'#777370');
  m.box(2.3,26.6,14.59,1.12,.81,4.58,'#9c866d','masonry');
  m.box(2.3,26.6,16.9,1.21,.91,.14,'#827865');
  for(const u of [1.98,2.60]) art.add('round',...point(u,26.6,17.16),.13,.41,.13,'#976d57');
}

function riverFront(m) {
  const westA=[.34,59.52],westB=[.24,33.14],side=m.facade(westA,westB);
  m.wall(westA,westB,threshold,11.84,'#a59778');
  for(const y of [.02,.28,4.93,8.83,11.78]) side.block(.5,y,side.len,.10,.12,.025,'#a59577');
  const t=v=>(59.52-v)/(59.52-33.14);
  // The Palladian lights either side of the canted white bay each have two
  // narrow sidelights and a round-headed centre in a stone surround.
  for(const v of [36.5,46.6]) {
    m.window(westA,westB,t(v),2.24,1.11,2.59,{arch:true,cols:1,rows:2,trim:stone});
    for(const sign of [-1,1]) m.window(westA,westB,t(v+sign*.89),1.98,.50,1.88,{cols:1,rows:1,trim:stone});
    for(const [y,h] of [[6.64,2.03],[10.18,1.40]]) m.window(westA,westB,t(v),y,1.34,h,{cols:1,rows:2});
  }
  const centre=41.64, frontU=-.86;
  const bay=[[.31,centre+2.03],[frontU,centre+1.36],[frontU,centre-1.36],[.29,centre-2.03]];
  for(let i=1;i<bay.length;i++) {
    const a=bay[i-1],b=bay[i],f=m.facade(a,b),mid=i===2;
    m.wall(a,b,threshold,.56,'#a18c6e');
    m.wall(a,b,.56,11.39,'#d7d9cf');
    for(const [y,h] of [[2.22,2.86],[6.44,2.57],[10.05,1.79]]) {
      m.window(a,b,.5,y,mid?2.16:.92,h,{cols:mid?2:1,rows:2,trim:'#e4e4dc'});
    }
    for(const y of [.69,4.03,7.98,11.42]) {
      f.block(.5,y,f.len+.08,.12,.22,.04,'#c4c9c3');
      m.face([f.at(0,y+.02,.17),f.at(1,y+.02,.17),f.at(1,y+.30),f.at(0,y+.30)],slate,'slate');
    }
    m.face([[...a,11.48],[...b,11.48],[.45,centre,12.04]],slate,'slate');
  }
  for(const v of [52.55,57.22]) {
    const gable=[[.32,v+2.24,11.8],[.32,v,14.28],[.32,v-2.24,11.8]];
    m.face(gable,'#a19479','masonry');
    m.beam(gable[0],gable[1],.14,.15,'#817664'); m.beam(gable[1],gable[2],.14,.15,'#817664');
    for(const [y,h] of [[2.24,2.44],[6.55,2],[10.02,1.74]]) {
      m.window(westA,westB,t(v),y,1.19,h,{cols:2,rows:2,trim:'#c9c5b4'});
    }
  }
}

function entranceFront(m,centre) {
  // The original Cowley Place front has a shallow pedimented centrepiece.
  // Its four round-headed blind niches flank a fanlit door and arched sash.
  const streetA=[11.0,33.69],streetB=[11.02,59.49], f=m.facade(streetA,streetB);
  const fraction=v=>(v-streetA[1])/(streetB[1]-streetA[1]);
  const sand='#c5b18e', band='#9c917c', paint='#e5e0d4';
  m.wall(streetA,streetB,threshold,11.86,'#b09e7e');
  for(const h of [1.04,5.05,9.03,11.80]) f.block(.5,h,f.len,.095,.13,.035,band);
  for(const v of [centre-5.04,centre+5.10,52.60,57.30]) {
    for(const [y,h] of [[2.94,2.22],[6.74,2.15],[10.15,1.53]]) {
      m.window(streetA,streetB,fraction(v),y,1.23,h,{cols:2,rows:3});
    }
  }
  for(const v of [52.57,57.25]) {
    const g=[[11.025,v-2.27,11.85],[11.025,v,14.28],[11.025,v+2.27,11.85]];
    m.face(g,'#ac9979','masonry');m.beam(g[0],g[1],.13,.15,band);m.beam(g[1],g[2],.13,.15,band);
  }
  const w=6.1, faceU=12.50, start=[faceU,centre-w/2], end=[faceU,centre+w/2];
  const height=10.68;
  const panel=m.facade(start,end), setback=.25, brick='#b9a27c';
  m.box((faceU-setback+11)/2,centre,(height+threshold)/2,faceU-setback-11,w,height-threshold,brick,'masonry');
  const stoneFace=(x,y,out=0)=>panel.at(.5+x/w,y,out);
  function field(x0,x1,low,high) {
    m.face([stoneFace(x0,low),stoneFace(x1,low),stoneFace(x1,high),stoneFace(x0,high)],brick,'masonry');
  }
  for(const x of [-w/2,w/2]) {
    m.face([stoneFace(x,threshold,-setback),stoneFace(x,threshold),stoneFace(x,height),stoneFace(x,height,-setback)],brick,'masonry');
  }
  m.face([stoneFace(-w/2,height),stoneFace(w/2,height),stoneFace(w/2,height,-setback),stoneFace(-w/2,height,-setback)],band);
  // Leave real openings in the masonry face for the four blind niches.
  const rad=.52;
  field(-w/2,-2.03-rad,threshold,height); field(-2.03+rad,2.03-rad,threshold,height);
  field(2.03+rad,w/2,threshold,height);
  for(const y of [1.16,5.02,9.91,10.57]) panel.block(.5,y,w+.13,.125,.25,.065,band);
  // Recesses have a brighter floor and a shaded, half-round head. A modeled
  // soffit and narrow arch ring keep their depth visible from the pavement.
  function niche(v,base,h) {
    const radius=.52, axis=(v-start[1])/w;
    const spring=base+h-radius;
    const at=(dv,y,offset)=>panel.at(axis+dv/w,y,offset);
    const back=-setback+.012;
    m.face([at(-radius,base,back),at(radius,base,back),at(radius,spring,back),at(-radius,spring,back)],'#bdab89');
    for(const dv of [-radius,radius]) m.face([at(dv,base),at(dv,spring),at(dv,spring,back),at(dv,base,back)],sand);
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
      const arc=(ang,r,n)=>at(Math.cos(ang)*r,spring+Math.sin(ang)*r,n);
      m.face([at(0,spring,back),arc(a,radius,back),arc(b,radius,back)],'#ae9978');
      m.face([arc(a,radius,back),arc(b,radius,back),arc(b,radius,.06),arc(a,radius,.06)],sand);
      m.face([arc(a,radius,0),arc(b,radius,0),at(radius*Math.cos(b),base+h),at(radius*Math.cos(a),base+h)],brick,'masonry');
      m.face([arc(a,radius,.11),arc(b,radius,.11),arc(b,radius+.09,.11),arc(a,radius+.09,.11)],'#cfbf9e');
    }
    for(const sign of [-1,1]) panel.block(axis+sign*(radius+.045)/w,(base+spring)/2,.095,spring-base,.14,.079,sand);
    panel.block(axis,base,1.21,.12,.17,.074,stone);
  }
  for(const off of [-2.03,2.03]) {
    for(const [lo,hi] of [[threshold,.42],[4.05,5.57],[8.48,height]]) field(off-rad,off+rad,lo,hi);
    niche(centre+off,.42,3.63); niche(centre+off,5.57,2.91);
    for(const y of [4.56,9.04]) {
      const t=(centre+off-start[1])/w;
      for(const [rx,ry,n,col] of [[.40,.22,.06,stone],[.30,.15,.072,'#978a70'],[.225,.11,.086,sand]]) {
        const disc=[];
        for(let i=0;i<18;i++) {const a=i*Math.PI/9;disc.push(panel.at(t+rx*Math.cos(a)/w,y+ry*Math.sin(a),n));}
        m.face(disc,col);
      }
    }
  }
  const door=panel;
  m.window(start,end,.5,2.10,1.45,3.79,{cols:1,rows:1,arch:true,trim:stone});
  door.block(.5,1.74,1.37,3.09,.09,.157,paint,'timber');
  for(const y of [.80,1.71,2.63]) for(const dv of [-.34,.34]) {
    door.block(.5+dv/w,y,.52,.51,.030,.219,'#cbc7bc','timber');
    door.block(.5+dv/w,y,.43,.40,.035,.235,'#e0dbd0','timber');
  }
  const doorSpring=3.32;
  for(let i=1;i<6;i++) {
    const a=i*Math.PI/6;
    m.beam(door.at(.5,doorSpring,.18),door.at(.5+.65*Math.cos(a)/w,doorSpring+.60*Math.sin(a),.18),.025,.025,paint);
  }
  m.window(start,end,.5,7.20,1.49,3.53,{cols:2,rows:3,arch:true,trim:stone});
  const sashSpring=7.20+3.53/2-1.49*.46;
  for(const sign of [-1,1]) {
    const start=door.at(.5+sign*.24/w,sashSpring,.16);
    m.beam(start,door.at(.5+sign*.24/w,sashSpring+.35,.16),.030,.029,paint);
    m.beam(door.at(.5+sign*.24/w,sashSpring+.35,.16),
      door.at(.5+sign*.51/w,sashSpring+.49,.16),.029,.029,paint);
  }
  for(const [y,span,rise] of [[4.24,2.74,.83],[10.60,2.95,.61]]) {
    const a=panel.at(.5-span/(2*w),y,.21),b=panel.at(.5+span/(2*w),y,.21),tip=panel.at(.5,y+rise,.21);
    m.face([a,b,tip],'#af9976','masonry');
    m.beam(a,tip,.13,.15,band);m.beam(tip,b,.13,.15,band);
  }
  for(const sign of [-1,1]) {
    const t=.5+sign*.95/w;
    panel.block(t,2.18,.17,3.77,.16,.13,sand);
    panel.block(t,4.08,.26,.16,.22,.15,stone);
  }
  for(const [rx,ry,n,col] of [[.37,.20,.30,stone],[.25,.12,.315,band]]) {
    const oval=[];
    for(let i=0;i<20;i++) {
      const a=i*Math.PI/10;
      oval.push(stoneFace(rx*Math.cos(a),10.72+ry*Math.sin(a),n));
    }
    m.face(oval,col);
  }
  const badge=[[-.16,4.48],[-.16,4.66],[.16,4.66],[.16,4.48],[0,4.36]];
  m.face(badge.map(([x,y])=>stoneFace(x,y,.23)),'#5d6270');
  m.beam(stoneFace(-.115,4.48,.24),stoneFace(0,4.57,.24),.027,.023,stone);
  m.beam(stoneFace(0,4.57,.24),stoneFace(.115,4.48,.24),.027,.023,stone);
  // The frontage/grounds package owns both approach ramps and the stair.
  panel.block(.5,.164,1.65,.08,.33,.13,'#b4a997');
}

function historicRoofs(m) {
  // Two longitudinal pitches with a central valley, turning into two short
  // transverse gables before the final southern wing. All levels are metres
  // above the mapped foundation, from the 1 m roof survey.
  const stations=[
    [.24,3.45,5.6,8.15,11].map(u=>[u,33.14+(u-.24)*.49/(13.91-.24),12.89]),
    [[.25,35.12,11.87],[3.45,35.12,11.92],[5.6,35.12,11.89],[8.15,35.12,11.92],[11,35.12,11.87]],
    [[.25,38.05,11.87],[3.45,38.05,13.67],[5.6,38.05,11.77],[8.15,38.05,13.67],[11,38.05,11.87]],
    [[.29,47.03,11.87],[3.45,47.03,13.67],[5.6,47.03,11.77],[8.15,47.03,13.67],[11,47.03,11.87]],
    [[.30,50.18,11.87],[3.45,50.18,11.90],[5.6,50.18,11.77],[8.15,50.18,11.90],[11,50.18,11.87]],
  ];
  for(let i=1;i<stations.length;i++) for(let j=1;j<stations[i].length;j++) {
    const a=stations[i-1],b=stations[i];
    m.face([a[j-1],a[j],b[j],b[j-1]],j%2?slate:'#616065','slate');
  }
  const ridges=[[50.18,11.87],[52.57,14.28],[55.00,11.86],[57.25,14.28],[59.51,11.88]];
  for(let i=1;i<ridges.length;i++) {
    const [v,y]=ridges[i-1],[w,h]=ridges[i];
    m.face([[.28,v,y],[11.05,v,y],[11.05,w,h],[.28,w,h]],i%2?'#5b595d':slate,'slate');
  }
  for(const [u,v,base,w] of [[4.25,39.30,13.10,.9],[7.0,45.3,12.64,1.0],[10.37,57.20,13.75,.70]]) {
    m.box(u,v,base+1.10,w,.59,2.20,'#a18b71','masonry');
    m.box(u,v,base+2.19,w+.15,.70,.16,'#8d7a68');
  }
}

// The southern crosswing has five entrance bays, a central gable and four attic dormers.
// Heights are relative to the Hall's 58.274 m ODN foundation.
function drawSouthWing(art, model) {
  const {point, face, box, wall} = model;
  const buff='#ad996f', cream='#d6c3a2', brick='#925e4a', red='#88523d';
  const slate='#60636a', flashing='#73777b', eaves=12.03, ridge=15.56;
  const nw=[-5.00,59.5], ne=[15.64,59.42], se=[15.91,67.44], sw=[-4.99,67.66];
  const ridgeV=63.23, mid=5.46;
  function frontV(u) { return sw[1]+(se[1]-sw[1])*(u-sw[0])/(se[0]-sw[0]); }
  function beam(a,b,w,d,colour) { art.beam(point(...a),point(...b),w,d,colour); }
  const frontPt=(u,h,offset=0)=>[u,frontV(u)+offset,h];
  for(const [a,b] of [[ne,se],[se,sw],[sw,nw],[nw,[.30,59.49]],[[11.03,59.45],ne]]) {
    wall(a,b,-1.15,eaves,buff);
  }
  // The two external end gables close the short returns under the east–west ridge.
  wall([.30,59.49],[11.03,59.45],11.77,eaves,buff);
  const leftRidge=[-5.0,ridgeV,ridge], rightRidge=[15.77,ridgeV,ridge];
  for(const [a,b,peak] of [[nw,sw,leftRidge],[se,ne,rightRidge]]) {
    face([[...a,eaves],[...b,eaves],peak],buff,'masonry');
    beam([...a,eaves],peak,.16,.16,red);
    beam(peak,[...b,eaves],.16,.16,red);
  }
  for(const [a,b] of [[nw,ne],[sw,se]]) {
    const dir=a===nw?-1:1;
    const aE=[a[0]-.11,a[1]+.18*dir,eaves+.02], bE=[b[0]+.11,b[1]+.18*dir,eaves+.02];
    face([aE,bE,[rightRidge[0]+.10,ridgeV,ridge],[leftRidge[0]-.10,ridgeV,ridge]],slate,'slate');
    beam(aE,bE,.17,.13,'#66574e');
  }
  beam(leftRidge,rightRidge,.14,.16,'#74716b');

  // The brick strips step out at the five-bay front's corners and between pairs of sashes.
  for(const u of [-4.86,-.38,11.25,15.76]) {
    const v=frontV(u);
    box(u,v+.045,(eaves-.2)/2,.23,.13,eaves+.2,brick,'masonry');
    for(let j=0;j<16;j++) box(u,v+.09,.18+j*.76,.40,.15,.29,brick,'masonry');
  }
  const sash=(a,b,t,y,w,h,opts={})=>model.window(a,b,t,y,w,h,{rows:3,cols:2,...opts});
  function frontSash(u,y,w,h,opts,offset=0) {
    sash([se[0],se[1]+offset],[sw[0],sw[1]+offset],(se[0]-u)/(se[0]-sw[0]),y,w,h,opts);
  }
  for(const u of [-2.75,1.75,8.99,13.65]) {
    for(const y of [4.12,7.00,10.42]) {
      const h=y>10?1.86:2.02;
      box(u,frontV(u)+.047,y+h/2+.135,1.61,.13,.20,red,'masonry');
      frontSash(u,y,1.32,h);
    }
  }
  // The central stair windows sit half a storey below the adjacent rows.
  for(const y of [5.67,8.81]) {
    box(mid,frontV(mid)+.046,y,2.35,.125,2.20,cream,'masonry');
    frontSash(mid,y,1.52,1.69,{rows:2},.117);
  }
  box(mid,frontV(mid)+.085,1.42,2.05,.21,2.47,'#51433c','timber');
  for(const du of [-.46,.46]) box(mid+du,frontV(mid)+.201,1.81,.73,.035,.89,'#485758','glass');
  box(mid,frontV(mid)+.62,2.78,4.97,1.45,.17,'#83756b');
  for(const du of [-1.72,1.72]) {
    beam(frontPt(mid+du,2.13,.07),frontPt(mid+du,2.66,1.18),.085,.085,'#665650');
  }

  // The projecting masonry gable rises from the front wall. Its cross-roof
  // intersects the main slope near the ridge.
  const gableHalf=2.29, gableSpring=13.15, gablePeak=16.30;
  const g0=frontPt(mid-gableHalf,eaves,.085), g1=frontPt(mid+gableHalf,eaves,.085);
  const gl=frontPt(mid-gableHalf,gableSpring,.085), gr=frontPt(mid+gableHalf,gableSpring,.085);
  const gp=frontPt(mid,gablePeak,.085), back=[mid,ridgeV-.18,gablePeak-.34];
  face([g0,g1,gr,gp,gl],buff,'masonry');
  for(const side of [gl,gr]) {
    face([side,gp,back,[side[0],ridgeV+.03,gableSpring]],slate,'slate');
    beam(side,gp,.15,.19,red);
  }
  frontSash(mid,13.28,1.24,2.08,{arch:true},.089);

  function dormer(u,width) {
    const v=frontV(u)-.93,backV=v-2.32, bottom=12.78, top=14.23, half=width/2;
    const a=[u+half,v], b=[u-half,v];
    wall(a,b,bottom,top,'#c6c3b7');
    for(const side of [-1,1]) {
      const x=u+side*half;
      face([[x,v,bottom],[x,v,top],[x,backV,top+.20]],'#6c7074','slate');
    }
    face([[u-half-.10,v+.11,top+.08],[u+half+.10,v+.11,top+.08],
      [u+half+.10,backV,top+.25],[u-half-.10,backV,top+.25]],flashing,'slate');
    sash(a,b,.5,(bottom+top)/2,width-.19,top-bottom-.18,{cols:width>1.5?3:2,rows:2});
  }
  for(const [u,w] of [[-1.80,2.12],[2.05,1.15],[8.82,1.15],[12.45,2.12]]) dormer(u,w);

  // The photo shows tall end stacks and the two narrow stacks flanking the central gable.
  for(const [u,width,top] of [[-4.52,.93,17.02],[3.45,.58,16.84],[7.72,.58,16.93],[15.28,.83,16.96]]) {
    box(u,ridgeV,(14.75+top)/2,width,.66,top-14.75,red,'masonry');
    box(u,ridgeV,top+.03,width+.20,.84,.17,brick,'masonry');
    const count=width>.7?2:1;
    for(let n=0;n<count;n++) box(u+(n-(count-1)/2)*.35,ridgeV,top+.27,.22,.23,.36,'#97694e');
  }

  for(const [a,b,levels] of [[sw,nw,[3.95,7.03,10.40]],[ne,se,[7.03,10.40]]]) {
    for(const t of [.24,.73]) for(const y of levels) sash(a,b,t,y,1.10,1.75);
  }
  for(const [a,b,levels] of [[nw,[.30,59.49],[3.95,7.03,10.4]],[[11.03,59.45],ne,[7.03,10.4]]]) {
    for(const y of levels) sash(a,b,.50,y,1.10,1.75);
  }
}
// Sir Edwin Cooper's 1934–35 library. The 2024 west entrance sits below the reading room.
function drawLibrary(art, model) {
  const {face, box, wall, window, point} = model;
  const brick = '#ad9277', tile = '#95725e', stone = '#d3c9af', sash = '#e4e2d8';
  const slate = '#5b626a', lead = '#777c7e', coping = '#bfb7a4';
  const parapet = 12.83, roofTop = 15.49;
  const nw = [0,0], ne = [13.61,0], projection = [13.57,4.54], elbow = [10.55,4.52];
  const se = [10.65,26.17], sw = [.15,25.18];
  const west = [sw,nw], east = [elbow,se], north = [nw,ne];
  const edges = [north,[ne,projection],[projection,elbow],east,west];
  function beam(a,b,w,d,colour) { art.beam(point(...a),point(...b),w,d,colour); }
  function on(edge,t,h,out = 0) {
    const [[a,b],[c,d]] = edge, len = Math.hypot(c-a,d-b);
    return [a+(c-a)*t+(d-b)*out/len,b+(d-b)*t-(c-a)*out/len,h];
  }
  function sill(edge,t,w,y,out,colour,depth,height) {
    const p = on(edge,t,y,out), alongU = Math.abs(edge[0][0]-edge[1][0])>Math.abs(edge[0][1]-edge[1][1]);
    box(...p,alongU?w:depth,alongU?depth:w,height,colour);
  }
  function glazing(edge,t,y,w,h,options={}) {
    window(...edge,t,y,w,h,{cols:3,rows:4,trim:sash,...options});
  }
  function ring(edge,t,y,r,outer,lower,upper,colour,out=.07) {
    const len = Math.hypot(edge[0][0]-edge[1][0],edge[0][1]-edge[1][1]);
    const vertex = (a,rad) => on(edge,t+Math.cos(a)*rad/len,y+Math.sin(a)*rad,out);
    const n = Math.ceil((upper-lower)/(.125*Math.PI));
    for(let j=0;j<n;j++) {
      const a=lower+(upper-lower)*j/n, b=lower+(upper-lower)*(j+1)/n;
      face([vertex(a,r),vertex(a,outer),vertex(b,outer),vertex(b,r)],colour);
    }
  }
  function oculus(edge,t,y) {
    const len = Math.hypot(edge[0][0]-edge[1][0],edge[0][1]-edge[1][1]);
    const onCircle = (a,r,out) => on(edge,t+r*Math.cos(a)/len,y+r*Math.sin(a),out);
    const glass = Array.from({length:16},(_,i)=>onCircle(i*Math.PI/8,.36,.036));
    face(glass,'#536369','glass');
    ring(edge,t,y,.35,.48,0,2*Math.PI,stone);
    ring(edge,t,y,.11,.145,0,2*Math.PI,sash,.073);
    for(let j=0;j<4;j++) beam(onCircle(Math.PI*(j+.5)/2,.14,.071),onCircle(Math.PI*(j+.5)/2,.36,.071),.022,.023,sash);
  }
  for(const edge of edges) {
    const [a,b] = edge;
    wall(a,b,-1.3,parapet,brick);
    beam([...a,parapet],[...b,parapet],.13,.19,coping);
    const y=9.99;
    face([on(edge,0,y-.19,.03),on(edge,1,y-.19,.03),on(edge,1,y+.16,.03),on(edge,0,y+.16,.03)],stone);
  }
  // West garden front, with the linked, narrower bay immediately south of the six-bay library.
  const westT = v => 1-v/sw[1];
  const bays = [1.78,5.43,9.08,12.73,16.38,20.03];
  for(const [index,v] of bays.entries()) {
    const t=westT(v), endBay=index===0 || index===5;
    const len=Math.hypot(sw[0],sw[1]);
    if(endBay) {
      // Solid pale tympanum above a rectangular sash in a round-headed brick recess.
      const rad=.84, spring=5.71;
      const arch = Array.from({length:13},(_,i)=>on(west,t+rad*Math.cos(i*Math.PI/12)/len,spring+rad*Math.sin(i*Math.PI/12),.048));
      face(arch,stone);
      ring(west,t,spring,rad,rad+.145,0,Math.PI,tile,.079);
      for(const side of [-1,1]) {
        const col=t+side*(rad+.07)/len;
        beam(on(west,col,2.17,.08),on(west,col,spring,.08),.14,.12,tile);
      }
      sill(west,t,2.13,1.84,.19,brick,.46,.47);
      sill(west,t,2.19,2.10,.20,stone,.50,.09);
    }
    glazing(west,t,3.96,1.42,3.51,{rows:7});
    glazing(west,t,8.07,1.40,1.68,{shutters:true});
    glazing(west,t,10.89,1.35,1.68);
    sill(west,t,1.60,11.84,.056,tile,.12,.13);
    // Brick spandrels sit between broad stone lintels at the semi-basement.
    const door=index===4;
    if(door) {
      const entry=westT(v+.54);
      glazing(west,entry,.39,1.73,2.03,{cols:4,rows:4});
      sill(west,entry,.055,.39,.14,sash,.08,2.05);
      const panel=on(west,entry,1.55,.57);
      box(...panel,1.14,2.17,.055,'#a1afb0','glass');
      for(const sign of [-1,1]) {
        const q=entry+sign*.91/len;
        beam(on(west,q,2.41,.02),on(west,q,1.59,.96),.025,.025,lead);
      }
    } else {
      glazing(west,t,.39,1.56,.85,{cols:4,rows:3});
    }
    const lintelHalf=1.11/len;
    face([on(west,t-lintelHalf,.96,.064),on(west,t+lintelHalf,.96,.064),
      on(west,t+lintelHalf+.005,1.47,.064),on(west,t-lintelHalf-.005,1.47,.064)],stone);
  }
  const link=westT(23.74);
  for(const [y,w,h] of [[3.45,.88,1.52],[8.15,.88,1.80],[10.90,.90,1.80]]) glazing(west,link,y,w,h,{cols:2});
  oculus(west,link,6.23);
  for(const v of [3.67,18.19]) {
    const t=westT(v);
    beam(on(west,t,.1,.10),on(west,t,11.86,.10),.08,.085,'#c9cebf');
    sill(west,t,.28,11.80,.13,'#c6c8ba',.22,.28);
  }
  // The front toward Cowley Place has a projecting north bay, a four-bay body and a recessed south bay.
  const eastBays = [ [[ne,projection],.5,true], ...[7.40,11.05,14.70,18.35,23.55].map((v,i)=>[east,(v-elbow[1])/(se[1]-elbow[1]),i===4]) ];
  for(const [edge,t,outer] of eastBays) {
    glazing(edge,t,4.02,1.47,3.50,{rows:7});
    sill(edge,t,1.68,5.85,.05,tile,.15,.17);
    sill(edge,t,.26,5.88,.10,stone,.12,.26);
    if(outer) oculus(edge,t,8.1);
    else glazing(edge,t,8.1,1.42,1.68,{shutters:true});
    glazing(edge,t,10.91,1.36,1.70);
  }
  for(const [i,t] of [.18,.50,.81].entries()) {
    glazing(north,t,4.10,1.48,3.38,{rows:6});
    sill(north,t,1.63,5.87,.065,tile,.14,.15);
    if(i===1) {
      // Shallow segmental head across the centre bay.
      const u=13.61*t;
      face([[u-.88,-.065,5.81],[u+.88,-.065,5.81],[u+.75,-.065,5.99],[u,-.065,6.11],[u-.75,-.065,5.99]],tile);
    }
    glazing(north,t,8.10,1.38,1.63,{shutters:i===1});
    glazing(north,t,10.91,1.33,1.67);
  }

  // The hipped slate perimeter meets a flat roof deck. The narrow roof over the link continues south to Woodward's bay.
  const eave=12.72;
  const main=(v,values)=>[0,.57,3.03,8.82,10.08,10.53].map((u,i)=>[u+.15*v/25.18,v,values[i]]);
  const normal=[eave,13.09,roofTop,roofTop,13.90,eave];
  const sections=[main(0,Array(6).fill(eave)),main(2.72,normal),main(19.45,normal)];
  for(const seam of [false,true]) {
    const us=[.15,3.35,5.85,7.45,9.15,10.65], ys=[eave,eave,roofTop,roofTop,eave,eave];
    sections.push(us.map((u,i)=>[u,seam ? sw[1]+(se[1]-sw[1])*(u-sw[0])/(se[0]-sw[0]) : 22.7,ys[i]]));
  }
  for(let row=1;row<sections.length;row++) {
    for(let i=1;i<sections[row].length;i++) {
      const a=sections[row-1][i-1], b=sections[row-1][i], c=sections[row][i], d=sections[row][i-1];
      face([a,d,c,b],i===3 ? '#74777a':slate,'slate');
    }
  }
  face([[10.53,0,eave],[10.557,4.52,eave],[...projection,eave],[...ne,eave]],lead,'slate');
  function dormer(v,side,front,width=1.73) {
    const rear=front-side*1.53, w=width;
    const lower=13.10, upper=14.24;
    const a=[front,v-side*w/2], b=[front,v+side*w/2];
    wall(a,b,lower,upper,sash);
    glazing([a,b],.5,13.67,w-.20,.98,{cols:4,rows:2});
    for(const z of [v-w/2,v+w/2]) face([[front,z,lower],[front,z,upper],[rear,z,upper+.10]],lead);
    face([[front+side*.08,v-w/2-.06,upper+.05],[front+side*.08,v+w/2+.06,upper+.05],
      [rear,v+w/2+.06,upper+.13],[rear,v-w/2-.06,upper+.13]],lead,'slate');
  }
  for(const side of [-1,1]) for(const v of [9.10,12.73]) dormer(v,side,side<0 ? .72:10.02);
  dormer(23.65,-1,3.73,1.40);
  // The aerial and lawn views show paired banks of buff-brick stacks, with two short terracotta terminals per stack.
  for(const u of [2.76,9.25]) for(const v of [3.75,11.13,18.81]) {
    box(u,v,15.70,1.47,.68,3.40,brick,'masonry');
    box(u,v,17.39,1.56,.78,.13,coping);
    for(const du of [-.35,.35]) box(u+du,v,17.51,.23,.24,.15,'#9c7561');
  }
}

// The caller filters this ID from the generic shell, calls makeArt(group), then
// positions the finished group vertically at foundation(terrain, mappedRing).
export function drawHildasHall(art,record) {
  if(record?.id!==HILDAS_HALL_ID) return false;
  const model=hallGeometry(art);
  drawLibrary(art,model);
  woodwardWing(art,model);
  riverFront(model);
  entranceFront(model,43.01);
  historicRoofs(model);
  drawSouthWing(art,model);
  return true;
}
