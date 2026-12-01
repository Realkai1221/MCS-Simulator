// Odd Nos. 1–15 Iffley Road. The survey and street photographs are in
// data/north-iffley-terrace.md. Coordinates are metres above the group foundation.
import { drawTerraceRoof } from './north-iffley-terrace-roof.js';

export const NORTH_IFFLEY_TERRACE_ID = 'w1017858446';

const paint = '#e8e7df', sill = '#cccabf', shadow = '#726d63', iron = '#3e403e';
const slate = '#53575c';

// u runs southeast from the Plain along the mapped street edge. v runs
// into the building. The straight OSM edge includes the projecting bays.
function facadeFrame(art, ring) {
  const [x, z] = ring;
  const dx = ring.at(-2) - x, dz = ring.at(-1) - z;
  const length = Math.hypot(dx, dz), ux = dx / length, uz = dz / length;
  const yaw = -Math.atan2(uz, ux);
  const point = (u, v, y) => [x + ux*u + uz*v, y, z + uz*u - ux*v];
  const face = (points, colour, material) => art.surface(points.map(p => point(...p)), colour, material);
  const beam = (a, b, w, d, colour) => art.beam(point(...a), point(...b), w, d, colour);
  const box = (u, v, y, w, d, h, colour, material = 'plain') =>
    art.box(...point(u,v,y), w,h,d, colour,[0,yaw,0],material);

  // Elevation of an arbitrary edge, including the angled cheeks of the bays.
  function panel([u0,v0], [u1,v1]) {
    const w = Math.hypot(u1-u0, v1-v0), du = (u1-u0)/w, dv = (v1-v0)/w;
    const turn = yaw + Math.atan2(dv, du);
    const at = (s, y, out = 0) => [u0 + du*s + dv*out, v0 + dv*s - du*out, y];
    function block(s, y, width, height, depth, out, colour, material = 'plain') {
      art.box(...point(...at(s,y,out)), width,height,depth,colour,[0,turn,0],material);
    }
    return {w, at, block};
  }
  return {point, face, beam, box, panel, length};
}

// Dimensions come from the stepped ridges and bay positions in the survey.
// The shared street edge has no cadastral divisions. Bay/door offsets are
// estimates from the aerial and the public street elevations.
function houseProfiles(length) {
  const profiles = [
    // eave, ridge, ridge depth, wall depth, bay centre in unit, ground at steps
    [ 9.82,12.75,5.30,1.93,3.36,-.60,'#a89878','#4e5552'],
    [ 9.17,12.35,6.20,1.93,3.45,-.73,'#b0a184','#51534d'],
    [ 9.76,12.95,6.20,1.93,3.52,-.53,'#ad9c80','#50575a'],
    [ 9.82,13.00,6.22,1.93,2.04,-.31,'#baa681','#343a3c'],
    [ 8.35,10.30,6.10,2.06,3.49,-.27,'#ae7359','#434741'],
    [ 9.67,10.95,6.10,2.16,3.48,-.07,'#a47258','#795242'],
    [ 9.62,10.95,6.15,2.20,1.61, .22,'#b47b5d','#414950'],
    [ 9.58,10.90,6.24,2.20,3.85, .62,'#b37c60','#484c47'],
  ];
  return profiles.map(([eave,ridge,ridgeV,front,bayOffset,grade,brick,door], i) => {
    const lo = length*i/8, hi = length*(i+1)/8;
    return {lo,hi,eave,ridge,ridgeV,front,bay:lo+bayOffset,grade,brick,door,number:i*2+1};
  });
}

function sash(p, s, y, w, h, {trim=paint, glass='#54646a', split=false, out=0} = {}) {
  const frame = (level,width,height,depth,offset,colour,material) =>
    p.block(s,level,width,height,depth,out+offset,colour,material);
  frame(y,w+.15,h+.16,.060,.024,shadow);
  frame(y,w+.07,h+.10,.072,.064,trim);
  frame(y,w-.10,h-.12,.035,.111,glass,'glass');
  frame(y+.02,w-.065,.065,.045,.141,trim);
  if (split) frame(y,.041,h-.105,.031,.141,trim);
  frame(y-h/2-.044,w+.17,.105,.17,.086,sill);
}

function archedBand(m, p, s, spring, radius, thick, colour) {
  // Each voussoir is a quad. The short raised keystone breaks the crown.
  const edge = (r,a) => p.at(s+r*Math.cos(a), spring+r*Math.sin(a), .095);
  for (let k=0; k<12; k++) {
    const a=Math.PI*k/12, b=Math.PI*(k+1)/12;
    m.face([edge(radius,a),edge(radius,b),edge(radius+thick,b),edge(radius+thick,a)],colour);
  }
  p.block(s,spring+radius+thick-.02,.21,.21,.14,.09,colour);
}

function entrance(m, p, house, doorU) {
  const {lo,front,grade,number} = house;
  const s = doorU-lo, arch = number >= 9;
  const threshold = number <= 7 ? 1.42 : (number <= 11 ? 1.10 : 1.20);
  const w = 1.00, height = 2.43, y = threshold+height/2;
  p.block(s,y+.12,1.29,height+.42,.11,.027,'#b7b4a6');
  p.block(s,y+.12,1.11,height+.30,.10,.107,'#494641');
  p.block(s,y-.12,w-.08,height-.24,.06,.182,house.door,'timber');
  for (const dx of [-.205,.205]) {
    for (const [h,ph] of [[.52,.64],[1.50,1.05]]) {
      p.block(s+dx,threshold+h,.31,ph,.030,.225,'#3b403e','timber');
      p.block(s+dx,threshold+h,.245,ph-.08,.022,.246,house.door,'timber');
    }
  }
  p.block(s,threshold+1.12,.27,.055,.047,.254,'#a99d7a');
  p.block(s+.32,threshold+.98,.055,.105,.050,.258,'#a99d7a');
  p.block(s,threshold+height-.04,w-.03,.40,.036,.202,'#556064','glass');
  const spring = threshold+height+.16;
  if (arch) {
    const r = .54;
    const arc = Array.from({length:13}, (_,i) => {
      const angle=i*Math.PI/12;
      return p.at(s+r*Math.cos(angle),spring+r*Math.sin(angle),.073);
    });
    m.face([p.at(s,spring,.073),...arc],'#54534f');
    archedBand(m,p,s,spring,r,.15,paint);
    p.block(s,spring,1.31,.075,.19,.080,paint);
  } else {
    p.block(s,spring+.11,1.36,.17,.16,.098,paint);
    for (const dx of [-.58,.58]) p.block(s+dx,y+.14,.125,height+.36,.135,.082,paint);
  }
  const rise = threshold-grade, count=Math.max(3,Math.ceil(rise/.205));
  const depth = (front-.40)/count;
  for (let k=0; k<count; k++) {
    const top=grade+rise*(k+1)/count;
    // Each flight starts at its own pavement level along the rising street.
    m.box(doorU,.16+depth*(k+.5),(top+grade-.18)/2,1.12,depth+.005,top-grade+.18,'#88847a');
  }
  m.box(doorU,front-.12,(threshold+grade-.18)/2,1.15,.25,threshold-grade+.18,'#a49e8c');
  if (number===7 || number===11) {
    for (const dx of [-.59,.59]) {
      const a=[doorU+dx,.20,grade+.74], b=[doorU+dx,front-.19,threshold+.78];
      m.beam(a,b,.035,.035,iron);
      for (const t of [0,.5,1]) {
        const v=a[1]+t*(b[1]-a[1]), top=a[2]+t*(b[2]-a[2]);
        m.box(doorU+dx,v,top-.39,.032,.032,.78,iron);
      }
    }
  }
}

function cantedBay(m, house) {
  const {bay,front,brick,number} = house;
  const width = number===11 ? 3.17 : number===3 ? 2.93 : 3.03;
  const half = width/2, cheek = width*.295;
  // Bays are masonry projections with three separately oriented glazed faces.
  const tip = number===11 ? .57 : .62;
  const shoulder = front-.33;
  const outline = [[bay-half,shoulder],[bay-cheek,tip],[bay+cheek,tip],[bay+half,shoulder]];
  const main = number <= 7, trim = number===1 ? '#dbd3b9' : paint;
  const levels = main ? [[3.18,2.23],[6.39,2.23]] :
    number===11 ? [[2.59,1.85],[5.48,1.91],[8.46,1.96]] :
    [[2.66,1.96],[5.84,1.96]];
  const cap = levels.at(-1)[0]+levels.at(-1)[1]/2+(number===11 ? .46 : .24);
  const foot = house.grade;
  for (const side of [-1,1]) {
    const u=bay+side*half;
    m.face([[u,front,foot],[u,shoulder,foot],[u,shoulder,cap],[u,front,cap]],brick,'masonry');
    m.face([[u,front,cap],[u,shoulder,cap],[bay,front,cap+.43]],slate,'slate');
  }
  for (let j=1; j<outline.length; j++) {
    const a=outline[j-1], b=outline[j], seg=m.panel(a,b), mid=seg.w/2;
    m.face([[...a,foot],[...b,foot],[...b,cap],[...a,cap]],brick,'masonry');
    const frontLight = j===2;
    if (main || number===11) {
      const plinthTop = number===3 || number===5 ? 1.83 : .92;
      seg.block(mid,(foot+plinthTop)/2,seg.w,plinthTop-foot,.05,.019,number===1?'#c9b998':'#d2cfc2');
      sash(seg,mid,.46,frontLight ? .92 : .43,.67,{trim:'#adaea6',glass:'#465259'});
    }
    for (const [y,h] of levels) {
      const trimH = h+.31;
      seg.block(mid,y,seg.w+.012,trimH,.063,.047,trim);
      const windowWidth = frontLight ? seg.w-.53 : Math.min(seg.w-.37,.68);
      sash(seg,mid,y,windowWidth,h,{trim,split:frontLight && number===1,out:.066});
      seg.block(mid,y-trimH/2,seg.w+.065,.096,.18,.081,sill);
      seg.block(mid,y+trimH/2,seg.w+.065,.088,.15,.075,'#dfddd3');
      if (main || number===9) {
        for (const t of [.21,.79]) seg.block(seg.w*t,y-trimH/2-.136,.13,.20,.14,.05,'#afa995');
      }
    }
    m.face([[...a,cap],[...b,cap],[bay,front,cap+(number===11 ? .09 : .48)]],slate,'slate');
    seg.block(mid,cap,seg.w+.032,.10,.13,.071,number===11?sill:'#565351');
  }
}

function crossGable(m, p, centre, width, spring, peak, front, ridgeV, brick) {
  const l=centre-width/2, r=centre+width/2;
  m.face([[l,front,spring],[r,front,spring],[centre,front,peak]],brick,'masonry');
  const tip=[centre,front-.09,peak+.06], back=[centre,ridgeV,peak+.06];
  for (const u of [l,r]) {
    const verge=[u,front-.09,spring+.045];
    // The cross roof disappears into the main slope at two diagonal valleys.
    m.face([verge,tip,back],slate,'slate');
    m.beam(verge,tip,.115,.13,brick==='#a89878' ? '#8d614c' : '#998a74');
  }
  p.block(centre-l,peak+.095,.085,.18,.13,.072,'#998b77');
}

// Low front walls and ironwork break at each street entry or light well.
// They fit entirely behind the mapped street edge, clear of the game's pavement.
function frontBoundary(m, house, opening) {
  const {lo,hi,front,bay,grade,number} = house;
  const left = bay<opening ? lo+.09 : opening+.67;
  const right = bay<opening ? opening-.67 : hi-.09;
  const span=right-left, centre=(left+right)/2;
  const ironwork=[3,5,7,11].includes(number);
  const wallTop=grade+(ironwork ? .21 : .61), low=grade;
  const brick=number===1?'#ad9a7e':'#996b53';
  m.box(centre,.17,(wallTop+low)/2,span,.22,wallTop-low,brick,'masonry');
  m.box(centre,.17,wallTop+.025,span+.04,.25,.067,'#857a69');
  const fill=ironwork?'#5e5c4c':'#756956';
  m.face([[left,.26,grade],[right,.26,grade],[right,front,grade],[left,front,grade]],fill);
  for (const u of [left+.07,right-.07]) {
    if (ironwork) m.box(u,.17,wallTop+.34,.071,.071,.70,iron);
    else {
      m.box(u,.17,wallTop-.04,.24,.30,.54,brick,'masonry');
      m.box(u,.17,wallTop+.24,.28,.34,.09,sill);
    }
  }
  if (ironwork) {
    for (const h of [.17,.58]) m.box(centre,.17,wallTop+h,span,.031,.031,iron);
    const bars=Math.floor(span/.18);
    for (let k=1;k<bars;k++) m.box(left+span*k/bars,.17,wallTop+.32,.023,.023,.65,iron);
  }
}

function streetFront(m, house) {
  const {lo,hi,front,eave,ridge,ridgeV,bay,brick,number} = house;
  const p=m.panel([lo,front],[hi,front]), centre=p.w/2;
  const parapet=number===11, top=parapet?10.06:eave;
  m.face([[lo,front,house.grade],[hi,front,house.grade],[hi,front,top],[lo,front,top]],brick,'masonry');
  // The horizontal gutter ends at each gable cheek.
  const gableWidth = number===1 ? 3.48 : number===3 ? 3.03 : number===7 ? 3.02 : 0;
  const bands = gableWidth ? [[lo,bay-gableWidth/2],[bay+gableWidth/2,hi]] :
    number===13 ? [[lo,hi-1.55]] : number===15 ? [[lo+1.55,hi]] : [[lo,hi]];
  for (const [a,b] of bands) p.block((a+b)/2-lo,top-.065,b-a,.13,.16,.065,parapet?'#a48c76':'#514d47');
  if (parapet) {
    m.face([[lo,front,eave],[lo,front,top],[lo,front+.62,top]],brick,'masonry');
    m.face([[hi,front,eave],[hi,front+.62,top],[hi,front,top]],brick,'masonry');
    m.face([[lo,front,top],[hi,front,top],[hi,front+.62,top],[lo,front+.62,top]],'#7d7569');
  }
  cantedBay(m,house);
  const entryOffset=number>=13 ? .61 : .83;
  const doorU=bay-lo>centre ? lo+entryOffset : hi-entryOffset;
  if (number===3) {
    // Nos. 3–5 share the raised door at No. 5. The corresponding opening
    // in No. 3 is a narrow sash above the light well.
    sash(p,doorU-lo,3.22,.86,1.91);
  } else entrance(m,p,house,doorU);
  frontBoundary(m,house,doorU);
  const pipe=number===15?p.w-.12:.14;
  p.block(pipe,(top-.36)/2,.072,top+.36,.084,.090,iron);
  for (const y of [1.35,4.4,7.2]) p.block(pipe,y,.13,.045,.10,.101,'#78766b');

  if (gableWidth) {
    const peak=number===3 ? 11.76 : ridge-.16;
    const gable=m.panel([bay-gableWidth/2,front],[bay+gableWidth/2,front]);
    crossGable(m,gable,bay,gableWidth,eave-.04,peak,front,ridgeV,brick);
    if (number===7) {
      sash(p,bay-lo,9.40,1.24,1.88,{trim:'#d0cabb'});
      p.block(bay-lo,10.40,1.49,.115,.13,.092,'#978d79');
    } else {
      const y=number===3?8.96:9.43, h=number===3?1.42:1.78;
      const trim=number===1?'#dfd6bd':paint;
      for (const dx of [-.44,.44]) sash(p,bay-lo+dx,y,.67,h,{trim});
      p.block(bay-lo,y+h/2+.105,1.84,.17,.15,.100,trim);
    }
    if (number===1 || number===3) sash(p,doorU-lo,6.42,.75,1.78);
  } else if (number===5) {
    // The measured No. 5 has a straight eave, two flush rooflights and
    // two unequal second-floor windows under it.
    sash(p,doorU-lo,8.91,.81,1.27);
    sash(p,bay-lo,8.98,1.32,.91);
    sash(p,doorU-lo,6.42,.74,1.79);
    const roofY=v=>eave+(ridge-eave)*(v-front)/(ridgeV-front);
    for (const u of [doorU,bay]) {
      const quad=(w,a,b,lift)=>[[u-w/2,a,roofY(a)+lift],[u+w/2,a,roofY(a)+lift],
        [u+w/2,b,roofY(b)+lift],[u-w/2,b,roofY(b)+lift]];
      m.face(quad(.88,front+.43,front+1.46,.052),'#918b7c');
      m.face(quad(.76,front+.48,front+1.41,.063),'#687680','glass');
    }
  } else if (number>=13) {
    for (const dx of [-.45,.45]) sash(p,bay-lo+dx,8.50,.62,1.30);
  }
}

function southPair(m, left, right) {
  // A single red gable spans the two pale arched entries. A pair of round-
  // headed upper lights sits above their common stone sill.
  const u=left.hi, v=left.front-.018, width=3.10;
  const p=m.panel([u-width/2,v],[u+width/2,v]);
  crossGable(m,p,u,width,left.eave-.13,left.ridge-.05,v,left.ridgeV,left.brick);
  for (const dx of [-.44,.44]) {
    const s=width/2+dx;
    sash(p,s,8.38,.61,.94);
    archedBand(m,p,s,8.88,.30,.125,paint);
    const centre=p.at(s,8.88,.069);
    for (let k=0;k<8;k++) {
      const a=k*Math.PI/8,b=(k+1)*Math.PI/8;
      m.face([centre,p.at(s+.30*Math.cos(a),8.88+.30*Math.sin(a),.069),
        p.at(s+.30*Math.cos(b),8.88+.30*Math.sin(b),.069)],'#59656a','glass');
    }
  }
  p.block(width/2,7.81,2.02,.12,.17,.075,paint);
  p.block(width/2,6.45,.80,.30,.06,.045,'#c7bba7');
}

export function drawNorthIffleyTerrace(art, record) {
  if (record?.id !== NORTH_IFFLEY_TERRACE_ID) return false;
  const frame=facadeFrame(art,record.r[0]);
  const units=houseProfiles(frame.length);
  drawTerraceRoof(art,record,frame,units);
  for (const house of units) streetFront(frame,house);
  // Narrow upper sash visible in the north end wall above the neighbouring shop.
  const north=units[0], backDepth=8.37, backU=.79;
  const endWall=frame.panel([backU,backDepth],[0,north.front]);
  sash(endWall,3.12,8.56,.74,1.76,{trim:'#b2a68c'});
  southPair(frame,units[6],units[7]);
  return true;
}
