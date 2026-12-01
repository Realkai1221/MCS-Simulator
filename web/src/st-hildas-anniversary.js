import {ShapeUtils, Vector2} from 'three';
import {ringOf} from './geom.js';
import {drawAnniversaryTower} from './st-hildas-tower.js';

export const ANNIVERSARY_ID = 'r12605131';

// Control points on the as-built OSM outline. Look them up geometrically so
// a reversed, re-started or subdivided way retains its street elevation.
const boundary = [[-23.2,114.1],[-17.6,114.8],[-18.7,123.2],[-19,123.2],[-20.1,130.9],
  [-34.5,139.1],[-34,140.1],[-51.2,149.9],[-52.4,148],[-63,153.7],[-66.2,148.5],
  [-64.3,147.3],[-65.4,145.2],[-55.7,135.8],[-42.6,128.4],[-39.3,112.9],
  [-40.8,112.4],[-40.2,110.5],[-39,106.9],[-32.3,109],[-23.4,110]];
const brick='#ceb79c', plinth='#beaa93', reveal='#ad967e', stone='#d8c6a7';
const bronze='#4a4138', metal='#605448', glazing=['#647577','#728386','#56696d','#7d8a87'];
const terrace=11.24, lowerEnd=8.36, arcade=3.24, basement=-2.2;
const at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);

function plan(record) {
  const ring=ringOf(record.r[0]);
  const [rearNorth,eastNorth,eastSouth,...rest]=boundary.map(([x,z])=>
    ring.reduce((best,p)=>Math.hypot(p[0]-x,p[1]-z)<Math.hypot(best[0]-x,best[1]-z)?p:best));
  const size=length(eastNorth,eastSouth), ux=(eastSouth[0]-eastNorth[0])/size, uz=(eastSouth[1]-eastNorth[1])/size;
  // u runs south along the tower, v runs from the pavement towards the river.
  const site=(u,v)=>[eastNorth[0]+ux*u-uz*v,eastNorth[1]+uz*u+ux*v];
  const rearSouth=[rearNorth[0]+eastSouth[0]-eastNorth[0],rearNorth[1]+eastSouth[1]-eastNorth[1]];
  const [jog,bend,bay,joggle,returnBay,step,tip,tipWest,notch,endWest,kink,elbow,
    arcadeEnd,heel,heelBend,outerWest,outerMid,outerEast]=rest;
  const cut=[tip[0]+notch[0]-tipWest[0],tip[1]+notch[1]-tipWest[1]];
  const innerEast=site(.06,6.34), innerWest=site(.22,21.73);
  const ground=[rearNorth,eastNorth,eastSouth,jog,bend,bay,joggle,returnBay,step,
    tip,tipWest,notch,endWest,kink,elbow,arcadeEnd,innerWest,innerEast];
  // Five piers trace the curved inner approach. Their backs are inset from
  // the edge of the oversailing tutorial rooms, as on the ground-floor plan.
  const piers=[6.68,9.87,13.05,16.77,21.55].map(v=>{
    const u=v<15.3?-3.70:-3.70-(v-15.3)*.17;
    return [[u-.25,v-.27],[u+.25,v-.27],[u+.25,v+.27],[u-.25,v+.27]].map(([s,t])=>site(s,t));
  });
  // The shallow arch at the garden end has two masonry jambs of its own.
  const gardenJamb=(s,t)=>{
    const a=at(heel,outerWest,s), b=at(heel,outerWest,t);
    return [a,b,[b[0]+.38,b[1]+.06],[a[0]+.38,a[1]+.06]];
  };
  piers.push(gardenJamb(0,.12),gardenJamb(.90,1));
  return {site,ground,piers,rearNorth,eastNorth,eastSouth,rearSouth,jog,bend,bay,joggle,returnBay,
    step,tip,tipWest,notch,cut,endWest,kink,elbow,arcadeEnd,heel,heelBend,outerWest,outerMid,
    outerEast,innerEast,innerWest};
}

/** Solid world x/z polygons for Footprints, including the Lodge's independent arcade piers. */
export function anniversaryGroundPolygons(record) {
  const {ground,piers}=plan(record);
  return [ground,...piers].map(ring=>[ring]);
}

/** Draw into a makeArt batch. The caller sets the group's y to foundation(terrain,ring). */
export function drawAnniversaryBuilding(art,record) {
  const p=plan(record);
  const {site}=p;
  const scallopedEdges=new Map();
  const vertex=([x,z],y)=>[x,y,z];
  function deck(points,y,colour,material='plain') {
    for(const face of ShapeUtils.triangulateShape(points.map(([x,z])=>new Vector2(x,z)),[]))
      art.surface(face.map(i=>vertex(points[i],y)),colour,material);
  }
  function wall(a,b) {
    const len=length(a,b), tx=(b[0]-a[0])/len, tz=(b[1]-a[1])/len;
    const pt=(s,y,n=0)=>[a[0]+tx*s+tz*n,y,a[1]+tz*s-tx*n];
    function panel(s,t,y,h,colour,material='masonry',n=0) {
      if(t-s>.0001 && h-y>.0001) art.surface([pt(s,y,n),pt(t,y,n),pt(t,h,n),pt(s,h,n)],colour,material);
      // Occasional fired headers among the pale stock bricks. Place them
      // inside this particular spandrel or pier, clear of the openings.
      if(colour!==brick || n!==0) return;
      for(let course=Math.ceil((y+.09)/.078);course*.078<h-.015;course+=4) {
        const phase=Math.abs(Math.sin(course*19.73+a[0]*.81)*732.35)%1;
        for(let pos=phase*4.86;pos<t-.14;pos+=4.86) {
          if(pos<s+.025) continue;
          const by=course*.078, width=course%2?.111:.205;
          if(pos+width>t-.015) continue;
          art.surface([pt(pos,by,.004),pt(pos+width,by,.004),pt(pos+width,by+.057,.004),
            pt(pos,by+.057,.004)],course%4?'#b19b86':'#a58d7c');
        }
      }
    }
    function trim(s,t,y,h,depth,colour,n=0) {
      const [x,,z]=pt((s+t)/2,y+h/2,n);
      art.box(x,y+h/2,z,t-s,h,depth,colour,[0,-Math.atan2(tz,tx),0]);
    }
    return {a,b,len,pt,panel,trim};
  }
  function solid(a,b,low,high,colour=brick) {
    const w=wall(a,b); w.panel(0,w.len,low,high,colour);
  }
  function window(w,l,r,y,h,index,guard=false,door=false) {
    const recess=-.19, back=(s,v)=>w.pt(s,v,recess);
    const left=w.pt(l,y),right=w.pt(r,y);
    art.surface([left,back(l,y),back(l,h),w.pt(l,h)],reveal,'masonry');
    art.surface([right,w.pt(r,h),back(r,h),back(r,y)],reveal,'masonry');
    art.surface([w.pt(l,h),w.pt(r,h),back(r,h),back(l,h)],'#ab9984');
    art.surface([left,right,back(r,y),back(l,y)],stone);
    w.panel(l,r,y,h,bronze,'plain',recess);
    const m=l+(r-l)*(door ? .50 : .62);
    w.panel(l+.060,m-.035,y+.073,h-.068,glazing[index%4],'glass',recess+.013);
    w.panel(m+.035,r-.060,y+.073,h-.068,glazing[(index+1)%4],'glass',recess+.013);
    // Some opening lights in the completed elevation catch a darker reflection.
    // Turning a sash out of the wall plane gives its bronze edge a silhouette.
    const open=!door && (Math.round(y*2)+index)%4===1;
    if(open || door) {
      const offset=open ? .13 : .025;
      art.surface([w.pt(m+.039,y+.08,recess+offset),w.pt(r-.065,y+.08,recess+.023),
        w.pt(r-.065,h-.076,recess+.023),w.pt(m+.039,h-.076,recess+offset)],open?'#465c66':'#536267');
      if(open) w.trim(m+.026,m+.060,y+.06,h-y-.12,.033,bronze,recess+offset);
      if(door) w.trim(l+.04,r-.04,h-.48,.063,.055,bronze,recess+.041);
    }
    w.trim(l-.035,r+.035,y-.065,.065,.28,stone,-.038);
    if(guard) {
      const top=y+.94;
      w.trim(l,r,top,.043,.06,bronze,.02);
      const count=Math.ceil((r-l)/.135);
      for(let j=0;j<=count;j++) {
        const s=l+.025+(r-l-.05)*j/count;
        w.panel(s-.012,s+.012,y+.035,top,bronze,'plain',.022);
      }
    }
    if(door) {
      for(const s of [m-.13,m+.13]) w.trim(s-.013,s+.013,y+.85,.34,.045,stone,recess+.063);
    }
  }
  // Construct the wall around the openings. Jambs and reveals have actual depth.
  function row(w,low,high,count,width,sill,head,{guard=false,door=false,lintel=false}={}) {
    const cell=w.len/count, span=Math.min(width,cell-.38);
    w.panel(0,w.len,low,sill,brick); w.panel(0,w.len,head,high,brick);
    let start=0;
    for(let i=0;i<count;i++) {
      const center=(i+.5)*cell, l=center-span/2, r=center+span/2;
      w.panel(start,l,sill,head,brick);
      window(w,l,r,sill,head,i,guard,door);
      if(lintel) ribbedHeader(w,l,r,head,Math.min(high,head+.65));
      start=r;
    }
    w.panel(start,w.len,sill,head,brick);
  }
  function ribbedHeader(w,l,r,base,top) {
    const count=Math.max(4,Math.round((r-l)/.15));
    for(let j=0;j<count;j++) {
      const x=l+(r-l)*j/count, next=l+(r-l)*(j+1)/count, mid=(x+next)/2;
      art.surface([w.pt(x,base,.012),w.pt(mid,base,.058),w.pt(mid,top,.058),w.pt(x,top,.012)],'#cab197','masonry');
      art.surface([w.pt(mid,base,.058),w.pt(next,base,.012),w.pt(next,top,.012),w.pt(mid,top,.058)],'#c3a990','masonry');
    }
  }
  function scallops(w,bays,low,high,windowBays) {
    const cell=w.len/bays;
    const roofEdge=[w.a];
    for(let i=0;i<bays;i++) {
      const a=i*cell, hasWindow=windowBays.includes(i);
      for(let k=0;k<8;k++) {
        const s=a+cell*k/8,t=s+cell/8;
        const n=.08-.36*Math.sin(Math.PI*k/8), m=.08-.36*Math.sin(Math.PI*(k+1)/8);
        const [x,,z]=w.pt(s,high,n);
        roofEdge.push([x,z]);
        const bottom=hasWindow && k>=1 && k<7 ? high-.91 : low;
        art.surface([w.pt(s,bottom,n),w.pt(t,bottom,m),w.pt(t,high,m),w.pt(s,high,n)],brick,'masonry');
        art.surface([w.pt(s,high,n+.04),w.pt(t,high,m+.04),w.pt(t,high,-.47),w.pt(s,high,-.47)],stone);
        art.surface([w.pt(s,high-.075,n+.035),w.pt(t,high-.075,m+.035),w.pt(t,high,m+.035),w.pt(s,high,n+.035)],stone);
      }
      if(hasWindow) {
        const l=a+cell/8,r=a+cell*7/8,head=high-.91;
        w.panel(l,r,low,head,bronze,'plain',-.37);
        w.panel(l+.055,r-.055,low+.09,head-.055,glazing[i%4],'glass',-.359);
        for(const s of [l,r]) art.surface([w.pt(s,low,-.37),w.pt(s,low,-.055),w.pt(s,head,-.055),w.pt(s,head,-.37)],stone);
      }
    }
    scallopedEdges.set(w.a,{end:w.b,points:roofEdge});
    w.trim(0,w.len,low-.06,.11,.23,stone);
  }

  // Solid north wing up to the soffit is set back behind a glazed Lodge.
  for(const pier of p.piers) for(let i=0;i<4;i++) solid(pier[i],pier[(i+1)%4],basement,arcade,plinth);
  const lodge=wall(p.innerWest,p.innerEast);
  row(lodge,basement,arcade,4,3.29,-.13,2.82,{door:true});
  solid(p.arcadeEnd,p.innerWest,basement,arcade); solid(p.innerEast,p.rearNorth,basement,arcade);
  deck([p.outerEast,p.rearNorth,p.innerEast,p.innerWest,p.arcadeEnd,p.heel,p.heelBend,p.outerWest,p.outerMid],arcade,stone);
  for(const [a,b,n] of [[p.outerWest,p.outerMid,2],[p.outerMid,p.outerEast,3],[p.outerEast,p.rearNorth,1]]) {
    const w=wall(a,b); w.trim(0,w.len,arcade,.34,.12,stone,-.035);
    row(w,arcade+.34,7.15,n,1.62,4.15,6.29,{lintel:true});
    row(w,7.15,terrace,n,1.62,8.03,10.18,{lintel:true});
  }
  solid(p.arcadeEnd,p.heel,arcade,terrace);
  const arch=wall(p.heel,p.outerWest);
  for(let i=0;i<14;i++) {
    const s=arch.len*(.12+.78*i/14),t=arch.len*(.12+.78*(i+1)/14);
    const spring=q=>arcade-.41+.405*Math.sin(Math.PI*q/14);
    art.surface([arch.pt(s,spring(i)),arch.pt(t,spring(i+1)),arch.pt(t,3.72),arch.pt(s,3.72)],stone);
    art.surface([arch.pt(s,spring(i)),arch.pt(t,spring(i+1)),arch.pt(t,spring(i+1),-.38),arch.pt(s,spring(i),-.38)],stone);
  }
  arch.panel(0,arch.len*.12,arcade,3.72,stone);
  arch.panel(arch.len*.90,arch.len,arcade,3.72,stone);
  row(arch,3.72,7.47,1,2.15,3.90,6.17,{guard:true});
  row(arch,7.47,terrace+.20,1,2.15,7.68,9.96,{guard:true});
  for(const [low,high] of [[6.17,7.62],[9.96,terrace+.20]])
    ribbedHeader(arch,(arch.len-2.15)/2,(arch.len+2.15)/2,low,high);

  // Garden elevation of the three-storey teaching wing, and the four-level
  // residential wing turning along Cowley Place. The two cornices align.
  const garden=wall(p.elbow,p.arcadeEnd);
  row(garden,basement,3.53,4,2.70,-.11,2.94,{door:true});
  row(garden,3.53,7.73,4,1.93,4.28,6.45,{lintel:true});
  garden.trim(0,garden.len,2.94,.42,.16,stone,-.045);
  scallops(garden,12,7.73,terrace,[1,2,4,5,7,8,10,11]);
  const wing=[
    [p.bend,p.bay,5,false], [p.joggle,p.returnBay,6,false], [p.step,p.cut,3,false],
    [p.cut,p.tip,1,false], [p.tip,p.tipWest,1,false], [p.tipWest,p.notch,0,false],
    [p.notch,p.endWest,1,true], [p.endWest,p.kink,4,true], [p.kink,p.elbow,5,true],
  ];
  for(const [a,b,n,riverside] of wing) {
    const w=wall(a,b);
    if(!n){solid(a,b,basement,lowerEnd); continue;}
    const end=a===p.tip, recessed=a===p.tip || a===p.cut;
    row(w,basement,2.95,end?2:n,end?2.43:1.62,end?-.14:.44,2.39,{door:end});
    if(end) w.trim(0,w.len,2.40,.54,.16,stone,-.045);
    row(w,2.95,5.70,n,end?2.66:1.68,3.38,5.2,{guard:riverside||end,lintel:true});
    row(w,5.70,lowerEnd,n,end?2.66:1.68,6.11,7.91,{guard:riverside||end,lintel:true});
    if(!recessed) {
      if(riverside) scallops(w,2*n,lowerEnd,terrace,Array.from({length:n},(_,i)=>i*2+1));
      else row(w,lowerEnd,terrace,n,1.50,8.83,10.54,{lintel:true});
    }
  }
  for(const [a,b] of [[p.bay,p.joggle],[p.returnBay,p.step],[p.eastSouth,p.jog]])
    solid(a,b,basement,terrace);
  const nose=wall(p.cut,p.notch);
  scallops(nose,3,lowerEnd,terrace,[1]);
  deck([p.cut,p.tip,p.tipWest,p.notch],lowerEnd,'#998d79');
  const front=wall(p.jog,p.bend);
  row(front,basement,3.53,1,1.53,.04,2.71,{door:true});
  row(front,3.53,7.34,2,1.03,4.70,6.24);
  row(front,7.34,terrace,2,1.03,8.50,10.05);

  const roof=[p.eastSouth,p.jog,p.bend,p.bay,p.joggle,p.returnBay,p.step,p.cut,p.notch,p.endWest,
    p.kink,p.elbow,p.arcadeEnd,p.heel,p.heelBend,p.outerWest,p.outerMid,p.outerEast,p.rearNorth,p.rearSouth];
  const deckOutline=roof.flatMap((a,i)=>{
    const edge=scallopedEdges.get(a);
    return edge?.end===roof[(i+1)%roof.length] ? edge.points : [a];
  });
  deck(deckOutline,terrace-.012,'#a59c88');
  const westCap=[p.heel,p.heelBend,p.outerWest,at(p.outerWest,p.outerMid,.23),p.arcadeEnd];
  deck(westCap,terrace+.20,stone);
  for(let i=2;i<westCap.length;i++) solid(westCap[i],westCap[(i+1)%westCap.length],terrace,terrace+.20);
  function guardrail(a,b) {
    const w=wall(a,b), count=Math.ceil(w.len/.86);
    w.trim(0,w.len,terrace+.91,.043,.04,bronze,-.19);
    for(let i=0;i<=count*4;i++) {
      const s=w.len*i/(count*4), thick=i%4===0?.033:.015;
      w.panel(s-thick/2,s+thick/2,terrace,terrace+.92,bronze,'plain',-.19);
    }
  }
  for(const [a,b] of [[p.outerWest,p.outerMid],[p.outerMid,p.outerEast],[p.elbow,p.arcadeEnd],
    [p.endWest,p.kink],[p.kink,p.elbow],[p.cut,p.notch],[p.step,p.cut],[p.jog,p.bend]]) guardrail(a,b);

  // Both raised rooms are recessed from the garden. The long Pisa Suite has
  // floor-to-ceiling polished glazing and bronze blades at its roof edge.
  function roofRoom(points,solidSides) {
    for(let i=0;i<points.length;i++) {
      const w=wall(points[i],points[(i+1)%points.length]), bays=Math.ceil(w.len/1.60);
      w.panel(0,w.len,terrace,14.68,metal,'plain');
      for(let j=0;j<bays;j++) {
        const a=j*w.len/bays,b=(j+1)*w.len/bays;
        if(!solidSides.includes(i) || j===Math.floor(bays/2))
          w.panel(a+.06,b-.06,terrace+.16,14.12,glazing[(i+j)%4],'glass',.025);
        w.trim(a,a+.065,terrace,3.46,.12,bronze,.055);
        for(let k=0;k<4;k++) {
          const s=a+(b-a)*k/4;
          art.surface([w.pt(s,14.14),w.pt(s,14.14,.20),w.pt(s,14.66,.20),w.pt(s,14.66)],'#796b55');
          w.panel(s,s+.038,14.14,14.66,'#8d806b','plain',.20);
        }
      }
    }
    deck(points,14.69,'#837e73');
  }
  roofRoom([[26.85,13.22],[38.49,28.46],[30.16,34.66],[18.84,19.42]].map(([u,v])=>site(u,v)),[0,1]);
  roofRoom([[4.89,5.60],[7.95,5.60],[7.95,3.42],[12.41,3.42],[12.41,16.19],[4.89,16.19]]
    .map(([u,v])=>site(u,v)),[0,1,2]);

  // Open spiral stair beside the lantern, visible above the Lodge parapet.
  const treads=20;
  function stairPoint(i,r,y) {
    const angle=.4+i*Math.PI*1.76/treads;
    return vertex(site(3.57+r*Math.cos(angle),7.47+r*Math.sin(angle)),y);
  }
  for(let i=0;i<treads;i++) {
    const y=terrace+3.42*(i+1)/treads;
    art.surface([stairPoint(i,.10,y),stairPoint(i,1.07,y),stairPoint(i+1,1.07,y),stairPoint(i+1,.10,y)],metal);
    art.beam(stairPoint(i,1.04,y),stairPoint(i,1.04,y+.92),.029,.029,bronze);
    art.beam(stairPoint(i,1.04,y+.92),stairPoint(i+1,1.04,y+.92+3.42/treads),.044,.044,bronze);
  }
  art.beam(stairPoint(0,0,terrace),stairPoint(treads,0,14.69),.13,.13,bronze);

  // The published roof plan shows planted strips beside the Pisa rooms. Keep
  // the long sightlines open across the paved roof terrace.
  for(const [a,b] of [[[.3,6.6],[.3,19.2]],[[1.8,19.7],[13.9,20.2]],[[31.1,33.8],[34.4,38.5]]]) {
    const bed=wall(site(...a),site(...b)), top=terrace+.27;
    art.surface([bed.pt(0,top,-.42),bed.pt(bed.len,top,-.42),bed.pt(bed.len,top,.42),bed.pt(0,top,.42)],'#7f895c');
    for(const side of [-.42,.42]) bed.panel(0,bed.len,terrace,top,'#81796b','plain',side);
    for(let i=0;i<bed.len*3;i++) {
      const s=.18+i*.31,n=.25*Math.sin(2.17*i),h=.15+.17*Math.abs(Math.sin(5*i));
      art.surface([bed.pt(s-.16,top,n),bed.pt(s+.14,top,n+.07),bed.pt(s+.09,top+h,n-.05)],i%3?'#8a916a':'#b0a776');
    }
  }
  drawAnniversaryTower(art,[p.eastNorth,p.eastSouth,p.rearSouth,p.rearNorth]);
}
