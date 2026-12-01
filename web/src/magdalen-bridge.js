// The two river arcades and intervening island causeway of Magdalen Bridge.
// See data/magdalen-bridge.md for the reference photographs and datums.
import { bridgePoint, crossingHeight } from './world-data.js';
import { MAGDALEN_BRIDGE_ID, magdalenDeckStations, magdalenParapetCentre } from './magdalen-bridge-plan.js';
import { drawMagdalenParapets } from './magdalen-bridge-parapet.js';
import { drawMagdalenBridgeFixtures } from './magdalen-bridge-fixtures.js';

export { MAGDALEN_BRIDGE_ID };

const stone = '#afa898', shade = '#8e897b', coping = '#c5beac';
const blocks = ['#b9b19e','#b4ac98','#c2baa7','#aba48f','#c7bfab','#b2aa98','#bcb3a0'];
const vault = ['#9e9788','#9b9586','#a69d8c','#a09888','#a79e8f'];
const mix = (a,b,t) => a+(b-a)*t;
const unique = values => [...new Set(values)].sort((a,b)=>a-b);

// The two small skews register both mouths of each barrel to the mapped
// islands of masonry within the water polygon. The island walls run square.
const skewKnots = [[-78,0],[-68,0],[-66.2,.052],[-55.3,.05],[-48.7,-.021],
  [-40.6,-.042],[-33,0],[27,0],[32.6,.048],[40.2,-.115],[47.7,-.118],[53.3,-.086],[59,0],[78,0]];
function skewAt(u) {
  for (let i=1;i<skewKnots.length;i++) {
    const [a,sa]=skewKnots[i-1], [b,sb]=skewKnots[i];
    if (u<=b) return mix(sa,sb,(u-a)/(b-a));
  }
  return 0;
}

function buildStonework(art,b,terrain,edgeAt,planStations) {
  const half=b.length/2, water=terrain.waterLevel;
  const first=-half-Math.min(b.approach || 0,5.20);
  const toWorld=(u,v,y)=>{const [x,z]=bridgePoint(b,u,v); return [x,y,z];};
  function edge(u,side,offset=0) {
    const k=skewAt(u);
    let v=edgeAt(u,side)+side*.15;
    for (let i=0;i<2;i++) v=edgeAt(u+k*v,side)+side*.15;
    return [u+k*v,v+side*offset];
  }
  const on=(u,side,h,off=0)=>toWorld(...edge(u,side,off),h);
  const deck=(u,side)=>crossingHeight(b,...edge(u,side),terrain);
  const footing=water-4.20;
  function fill(a,c,side,lowA,lowC,topA,topC,colour,material='masonry',out=0) {
    art.surface([on(a,side,lowA,out),on(c,side,lowC,out),on(c,side,topC,out),on(a,side,topA,out)],colour,material);
  }
  // The long blank reaches of the island are relieved by shallow rectangular
  // recessed panels. Build their reveals into the face of the wall.
  const panels=[[-32.35,-25.17],[-23.1,-16.38],[5.0,12.17],[14.20,22.30]];
  const wallBreaks=unique([...planStations,...panels.flat()]);
  function wall(a,c) {
    const cuts=[a,...wallBreaks.filter(u=>u>a+.0001 && u<c-.0001),c];
    for (let j=1;j<cuts.length;j++) for (const side of [-1,1]) {
      const lo=cuts[j-1], hi=cuts[j], y0=deck(lo,side), y1=deck(hi,side);
      const mid=(lo+hi)/2;
      const pocket=panels.find(([l,r])=>l<mid && mid<r);
      if (!pocket) {
        fill(lo,hi,side,footing,footing,y0,y1,stone);
        continue;
      }
      const bottom0=y0-3.59,bottom1=y1-3.59,top0=y0-.95,top1=y1-.95;
      fill(lo,hi,side,footing,footing,bottom0,bottom1,stone);
      fill(lo,hi,side,top0,top1,y0,y1,stone);
      fill(lo,hi,side,bottom0,bottom1,top0,top1,'#aaa493','masonry',-.13);
      for (const [aY,bY] of [[bottom0,bottom1],[top0,top1]]) {
        art.surface([on(lo,side,aY),on(hi,side,bY),on(hi,side,bY,-.13),on(lo,side,aY,-.13)],shade);
      }
      for (const [u,low,top] of [[lo,bottom0,top0],[hi,bottom1,top1]]) {
        if (u!==pocket[0] && u!==pocket[1]) continue;
        art.surface([on(u,side,low),on(u,side,top),on(u,side,top,-.13),on(u,side,low,-.13)],stone);
      }
    }
  }

  // The clear widths at the waterline follow OSM water/pier intersections.
  // The outside western towpath is recessed into the existing ramp towards
  // High Street. On the level fallback the ramp is absent, so fit it at the toe.
  const westernTow=b.approach ? [first+.46,-half-.69] : [-half+.12,-half+2.30];
  const westernMouth=b.approach ? -66.13 : -half+2.97;
  // [left springing, right springing, rise/half-width, cover below deck]
  const openings=[
    [...westernTow,.94,1.15],[westernMouth,-57.63,.95,.84],[-55.26,-48.68,1,.85],
    [-46.47,-40.58,1,.85],[-38.01,-34.79,.98,1.02],[-10.92,-2.90,.65,.86],
    [27.05,30.55,1,1.01],[32.64,40.17,.97,.87],[42.12,45.83,1,.89],
    [47.73,53.29,1,.87],[55.66,59.23,.98,1.03],
  ];

  function arch([left,right,riseFactor,cover],index) {
    const mid=(left+right)/2, radius=(right-left)/2, rise=radius*riseFactor;
    const crown=Math.min(deck(mid,-1),deck(mid,1))-cover, spring=crown-rise;
    const thick=radius>2.55 ? .43 : .32;
    const count=radius>2.55 ? 19 : 13; // odd count leaves one key block at crown
    // Angular samples are shared by the soffit, arch stones and spandrel.
    const section = (angle,extra=0) => [mid-(radius+extra)*Math.cos(angle), spring+(rise+extra)*Math.sin(angle)];
    function barrel(u,h,f) {
      const [u0,v0]=edge(u,-1),[u1,v1]=edge(u,1);
      return toWorld(mix(u0,u1,f),mix(v0,v1,f),h);
    }
    for (let k=0;k<count;k++) {
      const a=Math.PI*k/count, c=Math.PI*(k+1)/count;
      const [l,yl]=section(a),[r,yr]=section(c);
      for (let row=0;row<7;row++) {
        const f=row/7, g=(row+1)/7;
        art.surface([barrel(l,yl,f),barrel(r,yr,f),barrel(r,yr,g),barrel(l,yl,g)],
          vault[(index+k*3+row*2)%vault.length]);
      }
      for (const side of [-1,1]) {
        fill(l,r,side,yl,yr,deck(l,side),deck(r,side),stone);
        // The thin backing strip appears in the joints between radiating
        // voussoirs. Their stepped outer joints remain visible from a punt.
        const joint=.006, centre=k===(count-1)/2;
        const rim=thick+(centre ? .13 : 0);
        const voussoir=(angle,d,out)=>{const [u,y]=section(angle,d);return on(u,side,y,out);};
        art.surface([voussoir(a,0,.028),voussoir(c,0,.028),voussoir(c,rim,.028),voussoir(a,rim,.028)],shade);
        const a0=a+joint,c0=c-joint, projection=centre ? .121 : .087;
        art.surface([voussoir(a0,0,projection),voussoir(c0,0,projection),
          voussoir(c0,rim,projection),voussoir(a0,rim,projection)],blocks[(index+3*k)%blocks.length]);
        art.surface([voussoir(a0,rim,.025),voussoir(c0,rim,.025),
          voussoir(c0,rim,projection),voussoir(a0,rim,projection)],shade);
      }
    }
    for (const u of [left,right]) {
      art.surface([barrel(u,footing,0),barrel(u,footing,1),barrel(u,spring,1),barrel(u,spring,0)],shade,'masonry');
    }
  }
  let cursor=first;
  for (const [i,opening] of openings.entries()) {
    wall(cursor,opening[0]);
    arch(opening,i);
    cursor=opening[1];
  }
  wall(cursor,half);
  // Close the abutments below the connected approach surfaces.
  for (const u of [first,half]) {
    art.surface([on(u,-1,footing),on(u,1,footing),on(u,1,deck(u,1)),on(u,-1,deck(u,-1))],stone,'masonry');
  }

  // The photographs show blunt downstream ends and short, faceted upstream
  // cutwaters. Banded pilasters rise from their square imposts to the cornice.
  function pier(u,width,riverPier) {
    for (const side of [-1,1]) {
      const top=deck(u,side), l=u-width/2, r=u+width/2;
      const high=riverPier ? Math.min(top-1.80,water+.98) : top-2.22;
      const reach=riverPier ? (side<0?1.67:1.18) : .22;
      function footprint(overhang,depth) {
        const a=l-overhang,c=r+overhang;
        const t=side<0 && riverPier ? .34 : .13;
        return [[a,0],[a,depth*.58],[mix(a,c,t),depth],[mix(a,c,1-t),depth],[c,depth*.58],[c,0]];
      }
      function course(y0,y1,lip,depth,colour,material='masonry') {
        const ring=footprint(lip,depth);
        const base=ring.map(([t,n])=>on(t,side,y0,n)), cap=ring.map(([t,n])=>on(t,side,y1,n));
        for (let i=1;i<ring.length;i++) art.surface([base[i-1],base[i],cap[i],cap[i-1]],colour,material);
        art.surface(cap,colour);
      }
      course(footing,high,0,reach,riverPier?'#969487':stone);
      course(high,high+.18,.055,reach+.065,'#b4ad99');
      const foot=high+.18, head=top-.34;
      course(foot,head,-.12,reach*.49,'#a29c89');
      const rows=Math.max(2,Math.round((head-foot)/.72));
      for (let i=0;i<rows;i++) {
        const y=mix(foot,head,i/rows), h=(head-foot)/rows;
        course(y,y+h*.56,-.035,reach*.68,blocks[(i+2)%blocks.length]);
      }
      course(head,top-.07,.06,reach*.72,'#b6ad99');
    }
  }
  for (const [u,w] of [[-56.45,1.72],[-47.57,1.63],[41.14,1.45],[46.80,1.48]]) pier(u,w,true);
  for (const u of [-39.25,-33.3,-24.1,-15.3,3.93,13.2,23.3,31.58,54.4]) pier(u,.83,false);

  // A round recess in each haunch flanks the elliptical flood opening.
  for (const side of [-1,1]) {
    for (const u of [-11.43,-2.37]) {
      const y=deck(u,side)-1.32;
      const at=(angle,r,out)=>on(u+r*Math.cos(angle),side,y+r*Math.sin(angle),out);
      for (let k=0;k<16;k++) {
        const a=k*Math.PI/8,c=(k+1)*Math.PI/8;
        art.surface([on(u,side,y,.037),at(a,.27,.037),at(c,.27,.037)],'#827d6e');
        art.surface([at(a,.27,.071),at(c,.27,.071),at(c,.35,.071),at(a,.35,.071)],coping);
      }
    }
  }
  // Projecting drip and stringcourses run beneath both balustrades.
  const cuts=unique([first,...planStations,...Array.from({length:45},(_,i)=>mix(first,half,i/44))]);
  for (let i=1;i<cuts.length;i++) for (const side of [-1,1]) {
    const l=cuts[i-1],r=cuts[i],y0=deck(l,side),y1=deck(r,side);
    fill(l,r,side,y0-.31,y1-.31,y0-.14,y1-.14,'#98917e','plain',.093);
    fill(l,r,side,y0-.14,y1-.14,y0+.003,y1+.003,coping,'plain',.13);
    art.surface([on(l,side,y0+.003,.13),on(r,side,y1+.003,.13),
      on(r,side,y1+.003,-.16),on(l,side,y0+.003,-.16)],coping);
  }
}

function buildRoad(art,b,point,edgeAt,stations) {
  const half=b.length/2, approach=b.approach || 0, limit=half+approach;
  const segments=Math.ceil(limit*2/1.35);
  const cuts=unique([...stations,...Array.from({length:segments+1},(_,i)=>mix(-limit,limit,i/segments)),0]);
  // The High Street centreline bends half a metre towards the College.
  const centre=u=>u< -4.85 ? -.51*Math.max(0,(u+half)/(half-4.85)) :
    -.51*Math.max(0,(half-u)/(half+4.85));
  const curb=(u,side)=>centre(u)+side*4.94;
  const low=(u,side)=>edgeAt(u,side)+side*.19;
  function ribbon(l,r,a,c,hl,hh,colour,material='plain') {
    art.surface([point(l,a(l),hl),point(r,a(r),hl),point(r,c(r),hh),point(l,c(l),hh)],colour,material);
  }
  for (let i=1;i<cuts.length;i++) {
    const l=cuts[i-1],r=cuts[i];
    if (r-l<.0001) continue;
    ribbon(l,r,u=>curb(u,-1),u=>curb(u,1),.002,.002,'#565658');
    for (const side of [-1,1]) {
      const kerb=u=>curb(u,side);
      ribbon(l,r,kerb,kerb,.002,.055,'#8e887b');
      ribbon(l,r,kerb,u=>kerb(u)+side*.15,.055,.055,'#b7ae99');
      ribbon(l,r,u=>kerb(u)+side*.15,u=>low(u,side),.055,.055,'#b9b2a2','masonry');
      // Flanking yellow restrictions terminate at the mapped highway crossing.
      if (l>=-half && r<=half) for (const offset of [.17,.33]) {
        const line=u=>kerb(u)-side*offset;
        ribbon(l,r,line,u=>line(u)-side*.055,.018,.018,'#b7a66e');
      }
    }
  }
  function dash(u,vOffset,w,len,colour) {
    const v=t=>centre(t)+vOffset;
    ribbon(u,u+len,t=>v(t)-w/2,t=>v(t)+w/2,.020,.020,colour);
  }
  for (let u=-half+1.5;u<half-3;u+=7.5) {
    dash(u,0,.12,2.25,'#d9d7cd');
    for (const side of [-1,1]) dash(u,side*3.17,.10,2.55,'#d7d5c7');
  }
}

export function drawMagdalenBridge(art,b,terrain,scene) {
  if (b?.id!==MAGDALEN_BRIDGE_ID) return false;
  const point=(u,v,h=0)=>{
    const [x,z]=bridgePoint(b,u,v);
    return [x,crossingHeight(b,u,v,terrain)+h,z];
  };
  const edgeAt=(u,side)=>magdalenParapetCentre(b,u,side);
  const stations=magdalenDeckStations(b);
  buildStonework(art,b,terrain,edgeAt,stations);
  buildRoad(art,b,point,edgeAt,stations);
  drawMagdalenParapets(art,b,point,edgeAt,stations,scene);
  drawMagdalenBridgeFixtures(art,b,point,edgeAt);
  return true;
}
