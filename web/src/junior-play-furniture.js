// Weathered crenellated timber, paired slit windows and a green-rope bridge
// are visible in the school's 2021 playground photograph. Dimensions are fitted
// for the game. All parts use the same local axes as their walkable surfaces.
const timber=['#857966','#928675','#796f60','#978b76','#817766'];
const rail='#746957', endGrain='#a4977f', rope='#26675a', fixings='#90958d';
const x0=-94,z0=-95,c=.96,s=-.28;
const point=(u,v)=>[x0+c*u-s*v,z0+s*u+c*v];
const rotation=[0,-Math.atan2(s,c),0];
const halfWidth=.75, inner=1.50, outer=3.42;
const treadCount=8, steps=6, stepLength=.31;

export function drawJuniorPlayFort(art,terrain) {
  const ground=(u,v)=>terrain.height(...point(u,v));
  const start=-outer-steps*stepLength;
  const lower=ground(start,0)+.03, deck=Math.max(lower+1.03,ground(outer,0)+.9);
  const sag=.235;
  const bridgeTop=u=>deck-sag*(1-(u/inner)**2);
  const boxes=[], rects=[];
  function box(u,y,v,width,height,depth,tint=rail,mat='timber') {
    const [x,z]=point(u,v);
    art.box(x,y,z,width,height,depth,tint,rotation,mat);
  }
  function beam(u0,y0,v0,u1,y1,v1,width,depth,tint) {
    const [a,b]=point(u0,v0),[x,z]=point(u1,v1);
    art.beam([a,y0,b],[x,y1,z],width,depth,tint);
  }
  function solid(a,b,left,right) {
    boxes.push([[point(a,left),point(b,left),point(b,right),point(a,right)]]);
  }
  function floor(a,b,left,right,h) {rects.push([a,b,left,right,h]);}
  function platform(a,b) {
    const count=10,width=(b-a)/count;
    for(let i=0;i<count;i++) box(a+(i+.5)*width,deck-.046,0,width-.005,.092,2*halfWidth,timber[i%5]);
    floor(a,b,-halfWidth,halfWidth,deck);
    for(const v of [-halfWidth,halfWidth]) {
      box((a+b)/2,deck-.143,v,b-a,.18,.108,rail);
      solid(a,b,v-.045,v+.045);
      for(const u of [a,b]) {
        const base=ground(u,v)-.04, top=deck+(a>0?1.60:1.08);
        box(u,(top+base)/2,v,.125,top-base,.125);
        box(u,top+.012,v,.144,.024,.144,endGrain);
      }
    }
  }
  platform(-outer,-inner);
  platform(inner,outer);

  // Upright boards make the stepped parapet. Split two boards into jambs,
  // sill and head so the paired lights show sky and trees through real holes.
  for(const v of [-halfWidth,halfWidth]) {
    const count=13,width=(outer-inner)/count;
    for(let i=0;i<count;i++) {
      const u=-outer+(i+.5)*width;
      const top=deck+(Math.floor(i/2)%2===0?1.33:1.07);
      const tint=timber[(3*i+1)%5], low=deck+.012;
      function piece(x,w,b,t) { box(x,(t+b)/2,v,w,t-b,.078,tint); }
      if(i===5||i===7) {
        const sill=deck+.21, head=deck+.77,slot=.087, jamb=(width-slot)/2;
        piece(u,width-.004,low,sill);
        piece(u,width-.004,head,top);
        for(const side of [-1,1]) piece(u+side*(slot+jamb)/2,jamb-.002,sill,head);
      } else piece(u,width-.004,low,top);
      box(u,top+.009,v,width-.002,.018,.092,endGrain);
    }
  }

  // The photograph shows a timber canopy edge above the right-hand landing.
  // The unseen end is a shallow pitched shelter in the game model.
  const mid=(inner+outer)/2, rightLength=outer-inner;
  for(const v of [-halfWidth,halfWidth]) {
    for(let i=0;i<10;i++) box(inner+(i+.5)*rightLength/10,deck+.40,v,
      rightLength/10-.006,.80,.075,timber[(i+1)%5]);
    box(mid,deck+.82,v,rightLength+.03,.08,.095);
  }
  box(outer,deck+.48,0,.085,.96,2*halfWidth,timber[0]);
  solid(outer-.045,outer+.045,-halfWidth,halfWidth);
  const shade='#514c42',eave=deck+1.68,ridge=eave+.29;
  function vertex(u,y,v) {
    const [x,z]=point(u,v);
    return [x,y,z];
  }
  for(const sign of [-1,1]) {
    const edge=sign*(halfWidth+.14);
    for(let i=0;i<11;i++) {
      const a=inner-.16+i*(rightLength+.32)/11,b=a+(rightLength+.32)/11;
      art.surface([vertex(a,eave,edge),vertex(b,eave,edge),vertex(b,ridge,0),vertex(a,ridge,0)],
        i%3===0?'#645c4d':shade,'timber');
    }
    box(mid,eave-.03,edge,rightLength+.32,.073,.067,rail);
    for(const u of [inner-.15,outer+.15]) beam(u,eave-.035,edge,u,ridge-.035,0,.057,.065,rail);
  }

  // Eight separate timber treads hang at the same levels as the green rope.
  const length=2*inner/treadCount, railing=halfWidth-.075, top=deck+1.04;
  for(const sign of [-1,1]) {
    const v=sign*railing;
    box(0,top,v,2*inner,.126,.092,rail);
    solid(-inner,inner,v-.035,v+.035);
    let previous=-inner;
    for(let i=0;i<treadCount;i++) {
      const u=-inner+(i+.5)*length,h=bridgeTop(u);
      beam(previous,bridgeTop(previous)-.055,v,u,h-.055,v,.035,.035,rope);
      box(u,(top+h)/2,v,.032,top-h,.032,rope,'plain');
      for(const y of [top-.11,h+.055]) box(u,y,v,.052,.068,.052,fixings,'plain');
      previous=u;
    }
    beam(previous,bridgeTop(previous)-.055,v,inner,deck-.055,v,.035,.035,rope);
  }
  for(let i=0;i<treadCount;i++) {
    const a=-inner+i*length,b=a+length,h=bridgeTop((a+b)/2);
    box((a+b)/2,h-.045,0,length-.023,.09,2*railing+.07,timber[(i+1)%5]);
    floor(a,b,-railing,railing,h);
  }

  // A stepped end gives the avatar a continuous approach up to the deck.
  for(let i=0;i<steps;i++) {
    const a=start+i*stepLength, b=a+stepLength, h=lower+(i+1)*(deck-lower)/steps;
    box((a+b)/2,h-.048,0,stepLength-.008,.096,2*halfWidth,timber[(i+2)%5]);
    floor(a,b,-halfWidth,halfWidth,h);
  }
  for(const v of [-halfWidth,halfWidth]) {
    beam(start,lower-.015,v,-outer,deck-.12,v,.09,.15,rail);
    beam(start,lower+.75,v,-outer,deck+.75,v,.075,.08,rail);
    box(start,lower+.36,v,.093,.78,.093);
    solid(start,-outer,v-.045,v+.045);
  }

  return {obstacles:boxes,heightAt(x,z) {
    const dx=x-x0,dz=z-z0;
    if(Math.abs(dx)>6||Math.abs(dz)>3)return;
    const u=c*dx+s*dz, v=-s*dx+c*dz;
    for(const [a,b,left,right,h] of rects) {
      if(u>=a&&u<=b&&v>=left&&v<=right)return h;
    }
  }};
}
