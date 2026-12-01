// Big School, OpenStreetMap way 130878465. Coordinates below are exterior metres
// in a frame along the hall's SW–NE axis. The 2014 EA orthophoto and 2020 SP50nw
// surface model show three roof masses, roughly 8 m eaves and an 11.7 m apex.
// https://environment.data.gov.uk/KB6uNVj5ZcJr7jUP/ArcGIS/rest/services/LIDAR_Composite_Catalogues/FeatureServer/1/10764
// Oxford's existing-condition photos and elevations show brick planes, high
// clerestories, concrete mullions and the low square lights at the 1928 end.
// https://mycouncil.oxford.gov.uk/mgConvert2PDF.aspx?ID=87926 (pp. 6–7, 11, 29)
// The conservation appraisal identifies the lead roof and stained glass.
// https://www.oxford.gov.uk/downloads/file/114/st-clements-and-iffley-road-conservation-area-appraisal#page=12
// The stained pattern and lead roll spacing are illustrative, not surveyed.
import {ringOf} from './geom.js';
import {makeFestivalBanner} from './hall-festival-banner.js';

const brick = '#94795e', darkBrick = '#8c735a', concrete = '#beb9a8';
const lead = '#91a298', flashing = '#92a197', sill = '#969486';
const window = '#52666b', reveal = '#47504e';
const stained = ['#577a86','#477187','#627e87','#667c9a','#708792','#52798d'];
const plainEnd=[18.07,-4.02,4.44,8.36];

function hallProjection(ring) {
  const uValues=ring.map(([x,z])=>.6*x-.8*z), vValues=ring.map(([x,z])=>.8*x+.6*z);
  const u0=Math.min(...uValues),u1=Math.max(...uValues),v0=Math.min(...vValues),v1=Math.max(...vValues);
  const cu=(u0+u1)/2,cv=(v0+v1)/2, su=(u1-u0)/36.36,sv=(v1-v0)/25.16;
  return function point([u,v],y) {
    const along=cu+su*u, across=cv+sv*v;
    return [.6*along+.8*across,y,-.8*along+.6*across];
  };
}

export function drawBigSchoolFestivalBanner(scene,data,season) {
  const building=scene.getObjectByName('w130878465 big-school');
  const record=data.buildings?.find(building=>building.id==='w130878465');
  if(!building || !record) return null;
  const point=hallProjection(ringOf(record.r[0]));
  const [u,left,right]=plainEnd;
  const banner=makeFestivalBanner(point([u,left],0),point([u,right],0));
  function setSeason(key) {banner.visible=key==='summer';}
  setSeason(season);
  building.add(banner);
  return {setSeason};
}

export function drawBigSchool(art,ring) {
  const point=hallProjection(ring);
  function face(a,b,base,top,colour=brick) {
    art.surface([point(a,base),point(b,base),point(b,top),point(a,top)],colour,'brick');
  }
  function edge(a,ay,b,by,width,colour) {
    art.beam(point(a,ay),point(b,by),width,width,colour);
  }
  // Make thin, solid sections in the local plane of each façade; the outline
  // runs counterclockwise in plan, so positive offset is outside the wall.
  function facade(a,b) {
    const [ax,,az]=point(a,0),[bx,,bz]=point(b,0);
    const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz), tx=dx/length,tz=dz/length;
    const angle=-Math.atan2(dz,dx);
    function block(t,y,width,height,depth,offset,colour,material='plain') {
      art.box(ax+dx*t+tz*offset,y,az+dz*t-tx*offset,width,height,depth,colour,[0,angle,0],material);
    }
    const plane = (t,y,n) => [ax+dx*t+tz*n,y,az+dz*t-tx*n];
    return {length,block,plane};
  }
  function smallLights(a,b,count,from,to,y=1.6) {
    const side=facade(a,b);
    for(let i=0;i<count;i++) {
      const t=from+(to-from)*(i+.5)/count;
      side.block(t,y,.55,.79,.055,.025,sill);
      side.block(t,y+.015,.42,.63,.04,.061,reveal);
      side.block(t,y+.012,.32,.47,.035,.086,'#52676c','glass');
    }
  }
  function clerestory(a,b,bays,low,high,isStained=false) {
    const wall=facade(a,b), margin=.16/wall.length;
    const cell=wall.length*(1-2*margin)/bays, mid=(low+high)/2,h=high-low;
    wall.block(.5,mid,wall.length,h,.15,.035,reveal);
    for(let i=0;i<bays;i++) {
      const along=margin+(1-2*margin)*(i+.5)/bays;
      wall.block(along,mid,cell-.115,h-.16,.11,.10,isStained?stained[i%stained.length]:window,isStained?'stained-glass':'glass');
      if(isStained) {
        // Exterior colour and scale from the Council photograph; the individual
        // kites of glass are an interpretation, not a copy of the window design.
        for(let row=0;row<6;row++) for(let col=0;col<2;col++) {
          const seed=i*13+row*5+col;
          const ct=along+(col===0?-.20:.20)*cell/wall.length, cy=low+h*(row+.55)/6;
          const span=cell*(.14+.025*(seed%3))/wall.length, rise=h*.095;
          const sample=(dt,dy)=>wall.plane(ct+dt,cy+dy,.167);
          art.surface([sample(-span,0),sample(-span*.22,rise),sample(span,rise*.13),sample(span*.25,-rise)],
            ['#7296a2','#5484a4','#7791a8','#8ba7a5','#517e9e','#637f9e','#728e9b'][seed%7],'stained-glass');
        }
        if(i===Math.floor(bays*.57)) wall.block(along,low+h*.19,cell*.25,h*.16,.026,.167,'#8a4f58','stained-glass');
        if(i===Math.floor(bays*.57)+1) wall.block(along,low+h*.23,cell*.21,h*.12,.026,.167,'#ac9962','stained-glass');
      }
    }
    const rib=isStained ? .17 : .115;
    for(let i=0;i<=bays;i++) {
      const t=margin+(1-2*margin)*i/bays;
      wall.block(t,mid,rib,h+.12,isStained ? .35 : .24,.18,concrete);
    }
    wall.block(.5,low,wall.length,.17,.36,.14,sill);
    wall.block(.5,high,wall.length,.20,.38,.14,concrete);
  }

  // The pointed six-sided central roof is inset above the two lower side aisles.
  const top=[[-10.75,-3.9],[.55,-8.2],[11.85,-3.35],[11.85,5.85],[.5,10.45],[-10.75,5.95]];
  const outer=[[-10.75,-5.55],[.55,-10.55],[11.85,-5.05],[11.85,7.75],[.5,12.1],[-10.75,7.9]];
  const apex=[.90,1.35], apexHeight=11.76,eaves=7.94;
  const roofTones=['#8b9f96','#94a89d','#93a399','#94a69c','#a1aea1','#8fa296'];

  for(let i=0;i<top.length;i++) {
    const j=(i+1)%top.length,a=top[i],b=top[j];
    art.surface([point(a,eaves),point(b,eaves),point(apex,apexHeight)],roofTones[i]);
    edge(a,eaves+.015,apex,apexHeight+.015,.072,flashing);
    edge(a,eaves,b,eaves,.095,flashing);
    // Standing rolls run down the fall of each triangular face.
    const worldA=point(a,0),worldB=point(b,0);
    const count=Math.max(3,Math.round(Math.hypot(worldB[0]-worldA[0],worldB[2]-worldA[2])/1.26));
    for(let k=1;k<count;k++) {
      const t=k/count,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      const start=[apex[0]+.22*(p[0]-apex[0]),apex[1]+.22*(p[1]-apex[1])];
      edge(start,apexHeight+.22*(eaves-apexHeight)+.03,p,eaves+.03,.035,flashing);
    }
    // The ends join the transverse roofs; daylight enters on the four long faces.
    if(i===2 || i===5) {
      // Close the short exposed returns where the narrower end block joins
      // each side aisle; the rest of this face is inside the building.
      face(outer[i],a,-.7,5.73);
      face(b,outer[j],-.7,5.73);
      continue;
    }
    const f=outer[i],g=outer[j];
    // The road photographs show a brick parapet continuing to the concrete
    // corner. The exposed clerestory belongs to the opposite long elevation.
    const streetSide=i<2, parapet=streetSide ? 7.18 : 5.70;
    face(f,g,-.7,parapet,streetSide ? brick : darkBrick);
    // The laser survey puts the aisle roof at 5.86 m behind the parapet.
    art.surface([point(f,5.76),point(g,5.76),point(b,5.88),point(a,5.88)],'#747e79');
    edge(f,parapet+.06,g,parapet+.06,.105,sill);
    if(streetSide) {
      const side=facade(f,g);
      side.block(.5,(parapet+5.74)/2,side.length,parapet-5.74,.16,-.08,brick,'brick');
    }
    face(a,b,5.67,eaves);
    clerestory(a,b,Math.max(8,Math.round(facade(a,b).length/1.04)),6.06,7.74);
    if(i===3) smallLights(f,g,4,.14,.44,2.0);
    if(i===4) smallLights(f,g,1,.80,.88,1.9);
  }

  // On Cowley Place the timber-framed foyer turns a corner under a projecting
  // concrete bay. Four upper lights face each way around the point.
  for (const [a,b,cornerAtEnd] of [[outer[0],outer[1],true],[outer[1],outer[2],false]]) {
    const wall=facade(a,b);
    const width=4.18, span=width/wall.length;
    const t=distance=>cornerAtEnd ? 1-distance/wall.length : distance/wall.length;
    const middle=t(width/2);
    wall.block(middle,1.70,width,3.46,.10,.055,'#374442','glass');
    for(let i=0;i<=4;i++) {
      wall.block(t(i*width/4),1.70,.095,3.48,.14,.14,'#534737','timber');
    }
    wall.block(middle,2.22,width,.09,.14,.14,'#534737','timber');
    wall.block(middle,3.67,width+.10,.60,.48,.16,'#a69e8a');
    wall.block(middle,6.95,width+.10,.49,.48,.16,'#aba491');
    const bays=4;
    for(let i=0;i<bays;i++) {
      const at=t((i+.5)*width/bays);
      wall.block(at,5.35,width/bays-.11,2.83,.11,.091,'#596a68','glass');
      for (const y of [4.39,4.65]) wall.block(at,y,width/bays-.12,.085,.12,.21,'#998f74');
    }
    for(let i=0;i<=bays;i++) wall.block(t(i*width/bays),5.35,.16,2.91,.39,.20,'#b5ac94');
    const start=cornerAtEnd ? .09 : span+.07, end=cornerAtEnd ? 1-span-.08 : .94;
    smallLights(a,b,cornerAtEnd ? 3 : 6,start,end,1.72);
  }

  // Two independent shallow roofs run across the hall. Their outward gable
  // returns are mostly blind brick; their opposite end elevations are distinct.
  function cap(stations) {
    const slices=stations.map(([u,lo,hi,y])=>({a:[u,lo],b:[u,hi],y}));
    for(let i=0;i<slices.length-1;i++) {
      const a=slices[i], b=slices[i+1];
      art.surface([point(a.a,a.y),point(b.a,b.y),point(b.b,b.y),point(a.b,a.y)],i ? lead : '#98a99d');
      art.surface([point(a.a,-.7),point(b.a,-.7),point(b.a,b.y),point(a.a,a.y)],brick,'brick');
      art.surface([point(b.b,-.7),point(a.b,-.7),point(a.b,a.y),point(b.b,b.y)],darkBrick,'brick');
      for(const side of ['a','b']) edge(a[side],a.y,b[side],b.y,.12,flashing);
      for(let k=1;k<10;k++) {
        const t=k/10, m=[a.a[0],a.a[1]+t*(a.b[1]-a.a[1])],n=[b.a[0],b.a[1]+t*(b.b[1]-b.a[1])];
        edge(m,a.y+.024,n,b.y+.024,.037,flashing);
      }
      edge(b.a,b.y,b.b,b.y,.085,flashing);
    }
    return slices;
  }
  const north=cap([[11.85,-3.35,5.85,eaves],[15.65,-4.20,6.16,9.10],plainEnd]);
  const n=north.at(-1);
  face(n.a,n.b,-.7,n.y);
  clerestory(n.a,n.b,9,6.02,8.05,true);
  // Paired lower and upper glazing at the oblique return below the cast frame.
  const side=facade(north[1].b,north[0].b);
  side.block(.54,2.95,2.28,5.45,.095,.09,reveal);
  side.block(.54,2.94,2.08,5.20,.09,.17,window,'glass');
  side.block(.54,3.12,2.35,.36,.19,.22,concrete);
  side.block(.54,2.96,.09,5.19,.14,.23,'#666b64');

  const south=cap([[-17.62,-4.75,5.0,8.42],[-14.18,-5.45,6.76,9.23],[-10.75,-3.9,5.95,eaves]]);
  const s=south[0];
  face(s.b,s.a,-.7,s.y);
  smallLights(s.b,s.a,6,.13,.65,1.39);
  smallLights(south[0].a,south[1].a,2,.18,.74,1.39);
  edge(s.a,s.y,s.b,s.y,.1,flashing);
}
