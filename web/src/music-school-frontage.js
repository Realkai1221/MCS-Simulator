// Music School's street, lane and Milham elevations, in the existing roof frame.
function roofApron(art, eaveA, eaveB, topA, topB, lights, patina, glass) {
  const length = Math.hypot(eaveB[0]-eaveA[0], eaveB[2]-eaveA[2]);
  const dx = (eaveB[0]-eaveA[0])/length, dz = (eaveB[2]-eaveA[2])/length;
  const along = p => (p[0]-eaveA[0])*dx + (p[2]-eaveA[2])*dz;
  const start = along(topA), end = along(topB);
  // u is horizontal distance along the gutter. t is the rise up the roof
  // expressed as a fraction. Plumb seam lines and casements retain their
  // width where the triangular hip cuts across the top of the pitch.
  function point(u,t,lift=0) {
    const f = (u-start)/(end-start);
    const ex = eaveA[0]+dx*u, ez = eaveA[2]+dz*u;
    return [ex+(topA[0]+(topB[0]-topA[0])*f-ex)*t,
      eaveA[1]+(topA[1]-eaveA[1])*t+lift,
      ez+(topA[2]+(topB[2]-topA[2])*f-ez)*t];
  }
  const opening = (u,half,lo,hi) => [[u-half,lo],[u+half,lo],[u+half,hi],[u-half,hi]];
  const topAt=u=>u<start ? u/start : u>end ? (length-u)/(length-end) : 1;
  // Each metal pan has its own patina. Break it at both casement jambs so
  // there is no sheet behind the glass. The two angled ends follow the hip.
  const seams=[];
  for(let u=.32;u<length-.05;u+=.56)seams.push(u);
  const stations=[0,length,...seams,...lights.flatMap(u=>[u-.405,u+.405])];
  for(const kink of [start,end])if(kink>0 && kink<length)stations.push(kink);
  stations.sort((a,b)=>a-b);
  for(let i=1;i<stations.length;i++) {
    const a=stations[i-1],b=stations[i],mid=(a+b)/2;
    if(b-a<.001)continue;
    const index=Math.max(0,Math.floor((mid-.32)/.56)+1);
    const colour=patina[(index*3+Math.floor(index/4))%patina.length];
    const bands=lights.some(u=>Math.abs(mid-u)<.405)?[[0,.38],[.73,1]]:[[0,1]];
    for(const [lo,hi] of bands) {
      const left=Math.min(hi,topAt(a)),right=Math.min(hi,topAt(b));
      const corners=[point(a,lo),point(b,lo)];
      if(right>lo)corners.push(point(b,right));
      if(left>lo)corners.push(point(a,left));
      if(corners.length>2)art.surface(corners,colour);
    }
  }
  for (const u of lights) {
    const curb = opening(u,.47,.356,.758), pane = opening(u,.372,.394,.716);
    for (let i=0;i<4;i++) {
      const j=(i+1)%4;
      art.surface([point(...curb[i],.014),point(...curb[j],.014),point(...pane[j],.102),
        point(...pane[i],.102)],i===0?'#9ba8a5':'#546463');
    }
    art.surface(pane.map(p=>point(...p,.099)),'#64808b',glass);
    // The lighter sill flashing, narrow side gaskets and projecting head
    // hood have distinct silhouettes in the council's oblique photograph.
    art.surface(opening(u,.466,.320,.357).map(p=>point(...p,.025)),'#a7af9f');
    art.surface(opening(u,.449,.718,.769).map(p=>point(...p,.112)),'#47554f');
    for(const side of [-1,1]) {
      art.beam(point(u+side*.378,.397,.102),point(u+side*.378,.714,.102),.025,.025,'#475858');
    }
  }

  // Standing seams finish under the flashing and stop exactly at the hip.
  // Short, low ribs leave the glazed openings clear even in a grazing view.
  for(const u of seams) {
    const top=topAt(u);
    const interrupted=lights.some(c=>Math.abs(c-u)<.5);
    const runs=interrupted?[[0,Math.min(top,.35)],[.77,top]]:[[0,top]];
    for(const [a,b] of runs) {
      if(b-a>.025)art.beam(point(u,a,.018),point(u,b,.018),.033,.048,'#73877e');
    }
  }
}

// Leave openings in the wall so the reveal, mullions and glazing have
// distinct depths when viewed obliquely along the hedge.
function brickWall(edge,left,right,low,high) {
  edge.slab((left+right)/2,(low+high)/2,-.14,right-left,high-low,.28,'#c6ae8b','brick');
}

function casement(art,edge,u,width,sill,head,lights,paint,glass,blinds=[]) {
  const mid=(sill+head)/2,h=head-sill,l=u-width/2,r=u+width/2;
  const transom=head-h*.23;
  edge.slab(u,mid,-.19,width,h,.048,'#483c38');
  for(let i=0;i<lights;i++) {
    const x=l+(i+.5)*width/lights, sash=width/lights-.075;
    edge.slab(x,mid,-.135,sash,h-.11,.024,'#76898a',glass);
    const drop=(blinds[i]??0)*(transom-sill-.15), high=transom-.055;
    if(drop>.05) {
      // Pale lowered blinds appear behind several red frames in plate 46.
      // The opaque glass material requires their visible faces at the pane.
      const face=(low,top,colour)=>art.surface([
        edge.point(x-sash/2,low,-.118),edge.point(x+sash/2,low,-.118),
        edge.point(x+sash/2,top,-.118),edge.point(x-sash/2,top,-.118)],colour);
      face(high-drop,high,'#b8b7a9');
      for(let y=high-.065;y>high-drop;y-=.065) {
        edge.slab(x,y,-.116,sash,.011,.008,'#96998f');
      }
    }
  }
  for(const jamb of [l+.045,r-.045])edge.slab(jamb,mid,-.087,.09,h,.102,paint);
  for(const y of [sill+.05,head-.05,transom])edge.slab(u,y,-.087,width,.093,.102,paint);
  for(let i=1;i<lights;i++)edge.slab(l+width*i/lights,mid,-.087,.078,h,.102,paint);
  // Two depths of sill form the weathered nose and the shadow of the drip.
  edge.slab(u,sill-.067,.016,width+.12,.046,.26,'#867d6c');
  edge.slab(u,sill-.025,.05,width+.15,.065,.32,'#b8ad96');
}

function recessedWindows(art,edge,top,sill,head,bays,glass) {
  brickWall(edge,0,edge.length,0,sill);
  brickWall(edge,0,edge.length,head,top);
  let last=0;
  for(const [fraction,width,lights,blinds] of bays) {
    const u=edge.length*fraction, l=u-width/2,r=u+width/2;
    brickWall(edge,last,l,sill,head);
    casement(art,edge,u,width,sill,head,lights,'#a64337',glass,blinds);
    last=r;
  }
  brickWall(edge,last,edge.length,sill,head);
}

function courtVerge(art,edge,eaves,deck) {
  // The metal edge follows the short rise to the flat roof. Form the top,
  // downstand and turned-under drip from the same sections at the break.
  const shoulder=2.88;
  const top=u=>eaves+Math.min(1,u/shoulder)*(deck-eaves);
  function section(u) {
    const y=top(u);
    return [edge.point(u,y+.045,-.09),edge.point(u,y+.045,.105),
      edge.point(u,y-.115,.105),edge.point(u,y-.134,.074)];
  }
  const stations=[0,shoulder,edge.length];
  for(let i=1;i<stations.length;i++) {
    const a=section(stations[i-1]),b=section(stations[i]);
    for(const [k,colour] of ['#91988d','#686f65','#454e48'].entries()) {
      art.surface([a[k],b[k],b[k+1],a[k+1]],colour);
    }
  }
}

function courtElevation(art,edge,eaves,deck,glass) {
  const scale=eaves/3.35,sill=1.10*scale,head=2.60*scale;
  // Retain the three earlier opening stations. The outer threshold is
  // registered to the short ramp in PD-0020 at the Quinn end of this wall.
  const threshold=edge.length-.95,doorWidth=1.26;
  const bays=[[.18,1.25],[.36,1.25],[.70,1.28]];
  let last=0;
  for(const [station,width] of bays) {
    const u=edge.length*station,left=u-width/2,right=u+width/2;
    brickWall(edge,last,left,0,eaves);
    brickWall(edge,left,right,0,sill);
    brickWall(edge,left,right,head,eaves);
    casement(art,edge,u,width,sill,head,2,'#75534a',glass);
    last=right;
  }
  const left=threshold-doorWidth/2,right=threshold+doorWidth/2,h=2.27*scale;
  brickWall(edge,last,left,0,eaves);
  brickWall(edge,right,edge.length,0,eaves);
  brickWall(edge,left,right,h,eaves);
  edge.slab(threshold,h/2,-.23,doorWidth,h,.055,'#59483d');
  edge.slab(threshold,h/2,-.165,doorWidth-.14,h-.10,.068,'#5d6b68');
  for(const x of [left+.038,right-.038])edge.slab(x,h/2,-.09,.076,h,.11,'#7f6556');
  edge.slab(threshold,h-.042,-.09,doorWidth,.084,.11,'#7f6556');
  edge.slab(threshold-.22,h*.66,-.117,.32,h*.39,.025,'#91a2a1',glass);
  edge.slab(threshold+.32,1.01,-.082,.16,.038,.076,'#b3b9af');
  edge.slab(threshold,.18,-.125,doorWidth-.19,.26,.024,'#92988d');
  for(const [a,b] of [[0,left],[right,edge.length]]) {
    edge.slab((a+b)/2,.14,.012,b-a,.28,.075,'#978a75');
  }
  courtVerge(art,edge,eaves,deck);
}

export function drawMusicFrontage(art, edges, at, eaves, deck, northeast, southeast, west, glass) {
  // The street photo shows a paired rhythm of rooflights on both pitches.
  // Densities at their tree-screened ends are fitted to the measured aprons.
  roofApron(art,at(2,eaves),at(3,eaves),northeast,southeast,
    [1.08,2.25,3.75,4.92,6.54,7.71],['#83978e','#8a9b93','#85968c','#809188'],glass);
  roofApron(art,at(3,eaves),at(4,eaves),southeast,west,
    [3.13,4.3,5.90,7.07,8.67,9.84,11.44,12.61],['#93a59a','#9aa99e','#8b9d92','#91a398'],glass);
  art.beam(at(3,eaves+.03),southeast,.105,.12,'#707d74');

  // The tall red-framed light is set in the north-east footprint notch,
  // between the Music School's metal pitch and the Quinn's buff brick cheek.
  const scale=eaves/3.35;
  recessedWindows(art,edges[0],deck,2.03*scale,4.76*scale,[[.51,2.45,2]],glass);
  edges[0].slab(edges[0].length*.51,4.82*scale,.013,2.72,.095,.27,'#8a9990');
  recessedWindows(art,edges[2],eaves,.87*scale,2.74*scale,
    [[.18,2.52,2],[.51,2.9,3],[.83,2.58,2]],glass);
  recessedWindows(art,edges[3],eaves,.60*scale,2.88*scale,
    [[.14,3.13,3,[.87,0,.53]],[.38,3.18,3,[.32,.82,.0]],
      [.62,3.18,3,[.0,.0,.63]],[.86,3.13,3,[.34,.72,.0]]],glass);
  for(const i of [2,3]) {
    const edge=edges[i],u=edge.length/2;
    // Dark recess behind the metal gutter; a bright folded lip at its nose.
    edge.slab(u,eaves-.13,.060,edge.length,.18,.20,'#4c534e');
    edge.slab(u,eaves-.055,.151,edge.length,.105,.11,'#626d69');
    edge.slab(u,eaves+.002,.19,edge.length,.025,.06,'#8b978c');
  }
  courtElevation(art,edges[4],eaves,deck,glass);
}
