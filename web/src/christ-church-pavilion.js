// Field elevations: Jonathan A Jones's 2022 Christ Church Oxford Pavilion photographs 1–3
// https://commons.wikimedia.org/wiki/File:Christ_Church_Oxford_Pavilion_3.jpg
// The college's photo H shows the rear brickwork, entrance, windows and balustrade.
// https://www.chch.ox.ac.uk/college/christ-church-boat-club-information
// The school site map identifies this pavilion as no. 5 beside the practice nets.
// Roof levels are from the Environment Agency's 2020 Oxford survey, 2022 LiDAR composite.
import { drawPavilionElevations, drawPavilionEndStair } from './christ-church-pavilion-elevations.js';

// The photos show permanent lettering on an unlit scoreboard. Short runs of
// pixels draw the labels in the same surface batch as the rest of the pavilion.
const scoreLetters = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'], I: ['###', '.#.', '.#.', '.#.', '###'],
  K: ['#.#', '##.', '#..', '##.', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'], ' ': ['.', '.', '.', '.', '.'],
};

function paintScoreLegend(art, point, label, u, top, v, size) {
  const letters = Array.from(label, c => scoreLetters[c]);
  const width = letters.reduce((sum, rows) => sum + rows[0].length + 1, -1);
  // Increasing u runs leftwards in the spectator's view.
  let left = u + width * size / 2;
  for (const rows of letters) {
    for (const [row, pixels] of rows.entries()) {
      const y = top - row * size;
      for (const run of pixels.matchAll(/#+/g)) {
        const a = left - run.index * size, b = a - run[0].length * size;
        art.surface([point(a,y,v), point(b,y,v), point(b,y-size,v), point(a,y-size,v)], '#d9e0d2');
      }
    }
    left -= (rows[0].length + 1) * size;
  }
}

export function drawChristChurchPavilion(art, ring, height, materials) {
  const [a, b, , d] = ring;
  const length = Math.hypot(b[0]-a[0], b[1]-a[1]), depth = Math.hypot(d[0]-a[0], d[1]-a[1]);
  const ux = (b[0]-a[0])/length, uz = (b[1]-a[1])/length;
  const vx = (d[0]-a[0])/depth, vz = (d[1]-a[1])/depth;
  const yaw = -Math.atan2(uz, ux), scale = height / 7;
  // u runs from the scoreboard end to the clock end. v runs in from the field.
  const point = (u,y,v) => [a[0] + ux*u + vx*v, y*scale, a[1] + uz*u + vz*v];
  function box(u,y,v,w,h,thickness,color,material) {
    art.box(...point(u,y,v),w,h*scale,thickness,color,[0,yaw,0],material);
  }
  function beam(u0,y0,v0, u1,y1,v1, width,thickness,color) {
    art.beam(point(u0,y0,v0),point(u1,y1,v1),width,thickness,color);
  }
  const brick = '#b69c77', dark = '#343f43', glass = '#617981', fascia = '#546d70';
  const paving = '#c5bbae', rail = '#53646a', timber = '#805e42';
  function wall(u0,u1, v0,v1, bottom,top) {
    box((u0+u1)/2,(bottom+top)/2,(v0+v1)/2,u1-u0,top-bottom,v1-v0,brick,'brick');
  }
  function window(u,y,v,w,h,lights,side=-1) {
    box(u,y,v+side*.035,w+.14,h+.14,.12,dark);
    box(u,y,v+side*.112,w,h,.055,glass,materials.glass);
    for (let bay=1; bay<lights; bay++) {
      box(u+w*(bay/lights-.5),y,v+side*.15,.078,h+.025,.062,dark);
    }
    box(u,y-h/2-.09,v+side*.11,w+.20,.09,.20,'#8c8e83');
  }
  function door(u,v,side,threshold=0) {
    box(u,threshold+1.13,v+side*.05,1.05,2.26,.13,dark);
    box(u,threshold+1.11,v+side*.13,.92,2.17,.06,'#bac1b6');
    box(u-.18,threshold+1.35,v+side*.18,.21,1.34,.04,glass,materials.glass);
  }

  const northBay = length*.293, southBay = length*.710;
  const frontWall = .86, terraceBack = 2.75, balconyBack = 3.2, deck = 2.98, ceiling = 5.54;
  const frame = {art, point, box, beam, length, depth, scale};
  // The terrace sits inside the roof footprint. Its level paving and the
  // balcony slabs remain visible between the recessed walls and the front piers.
  box(length/2,-.08,1.55,length,.30,3.10,paving);
  function balcony(u0,u1,v0,v1) {
    box((u0+u1)/2,deck-.12,(v0+v1)/2,u1-u0,.24,v1-v0,fascia);
    box((u0+u1)/2,deck+.01,(v0+v1)/2,u1-u0-.02,.04,v1-v0-.02,'#a8aaa1');
  }
  // Leave a well for each curved flight behind the balcony's outer corner.
  balcony(1.55,northBay,-.035,3.315);
  balcony(southBay,length-1.55,-.035,3.315);
  for (const outer of [0,length-1.55]) balcony(outer,outer+1.55,-.035,1.74);
  for (const outer of [0,length-1.64]) {
    box(outer+.82,deck-.08,4.09,1.64,.16,1.78,'#a9a79a');
  }

  const rearWall = depth-1.60;
  wall(0,length,rearWall-.16,rearWall,0,3.27);
  for (const end of [0,length-.15]) {
    wall(end,end+.15,frontWall,1.68,0,3);
    wall(end,end+.15,4.98,depth,0,3);
  }
  for (const end of [1.64,length-1.79]) wall(end,end+.15,1.68,4.98,0,deck-.24);
  for (const v of [1.68,4.98]) {
    wall(0,1.79,v-.12,v,0,deck-.24);
    wall(length-1.79,length,v-.12,v,0,deck-.24);
  }
  for (const u of [2.4,6.3,9.68,20.65,24.7]) window(u,1.93,rearWall,.87,.92,1,1);
  for (const u of [15.35,16.48,17.61]) window(u,1.95,rearWall,.74,.87,1,1);
  door(13.4,rearWall,1,.54);
  drawPavilionElevations(frame, rearWall, northBay, southBay);

  // Lower front, including the three-light north window directly beneath
  // the scoreboard end. Buff brick returns frame the recessed central glass.
  wall(0,4.35,frontWall,frontWall+.18,0,deck);
  window(1.98,1.60,frontWall,2.51,1.37,3);
  door(3.81,frontWall,-1);
  wall(4.35,northBay,1.64,1.82,0,deck);
  wall(4.20,4.35,frontWall,1.82,0,deck);
  window(5.03,1.57,1.64,.53,1.69,1);
  // Photo 2 shows a pale louvred service door beside the narrow, divided sidelight.
  box(6.56,1.15,1.60,1.04,2.27,.12,dark);
  box(6.56,1.13,1.51,.94,2.19,.07,'#b5b6aa');
  box(6.56,.65,1.46,.49,.76,.035,'#818980');
  for (let i=0;i<7;i++) box(6.56,.34+i*.10,1.434,.46,.032,.04,'#a8afa3');
  box(6.21,1.06,1.44,.13,.035,.05,dark);
  box(5.03,1.91,1.46,.53,.072,.05,dark);
  wall(northBay-.20,northBay,1.64,terraceBack+.12,0,3.54);
  wall(northBay,southBay,terraceBack,terraceBack+.16,0,3.68);
  const span = southBay-northBay;
  window((northBay+southBay)/2,1.60,terraceBack,span-.40,2.62,6);
  wall(southBay,southBay+.20,frontWall,terraceBack+.16,0,3.04);
  wall(southBay,length,frontWall,frontWall+.18,0,deck);
  window(southBay+1.23,1.56,frontWall,.76,1.79,1);

  // In oblique photographs the four brown rakers appear diagonal across
  // the glass. All lean from the field towards the back of the terrace.
  for (let i=0; i<4; i++) {
    const u = northBay+.32 + i*(span-.64)/3;
    beam(u,.09,.44, u,3.40,2.47, .26,.32,timber);
  }
  for (const u of [northBay+span*.26,northBay+span*.74]) {
    for (const off of [-1.17,1.17]) box(u+off,.30,1.71,.12,.49,.40,dark);
    box(u,.56,1.71,2.9,.11,.48,'#6c5946',materials.timber);
    for (const y of [.82,.98]) box(u,y,1.95,2.9,.12,.08,'#705d49',materials.timber);
  }

  const boardStart = northBay-3.75, dialEnd = southBay+3.73;
  for (const [start,end] of [[0,northBay],[southBay,length]]) {
    wall(start,end,balconyBack,balconyBack+.18,deck,ceiling);
  }
  for (const [start,end] of [[boardStart,northBay],[southBay,dialEnd]]) {
    wall(start,end,frontWall,balconyBack,deck,ceiling);
  }
  for (const u of [2.16,length-2.16]) {
    box(u,deck+1.12,balconyBack-.04,1.03,2.24,.12,dark);
    box(u,deck+1.10,balconyBack-.12,.91,2.16,.07,'#c0c5b8');
  }

  // Open iron balustrades wrap around both outer corners.
  function railing(u0,v0,u1,v1,bottom) {
    const run = Math.hypot(u1-u0,v1-v0), bars = Math.ceil(run/.27);
    for (const [h,w] of [[.11,.065],[.91,.085]]) beam(u0,bottom+h,v0,u1,bottom+h,v1,w,w,rail);
    for (let i=0; i<=bars; i++) {
      const u=u0+(u1-u0)*i/bars, v=v0+(v1-v0)*i/bars;
      beam(u,bottom+.08,v,u,bottom+.91,v,.035,.035,rail);
    }
  }
  for (const [outer,inner] of [[.25,boardStart],[length-.25,dialEnd]]) {
    railing(outer,.50,inner,.50,deck);
    railing(outer,.50,outer,1.72,deck);
    box(outer,(deck+ceiling)/2,.49,.13,ceiling-deck,.13,dark);
  }
  drawPavilionEndStair(frame, 0, 1, deck);
  drawPavilionEndStair(frame, length, -1, deck);

  // The field clock hangs below three casements on the southern wing.
  const clockU = (southBay+dialEnd)/2, clockY = 3.70;
  window(clockU,4.87,frontWall,2.58,.88,3);
  const faceRotation = [Math.PI/2,Math.atan2(-vx,-vz),0,'YXZ'];
  art.add('disc',...point(clockU,clockY,.71),.48,.13,.48*scale,dark,faceRotation);
  art.add('disc',...point(clockU,clockY,.62),.413,.055,.413*scale,'#e4e5d9',faceRotation);
  for (let i=0; i<12; i++) {
    const angle = i*Math.PI/6, x = Math.sin(angle), y = Math.cos(angle);
    beam(clockU-.32*x,clockY+.32*y,.58, clockU-.38*x,clockY+.38*y,.58,.026,.024,dark);
  }
  beam(clockU,clockY,.558,clockU+.16,clockY+.14,.558,.049,.045,dark);
  beam(clockU,clockY,.543,clockU-.26,clockY+.09,.543,.033,.034,dark);

  const boardU = (boardStart+northBay)/2;
  box(boardU,4.26,.78,3.0,2.48,.16,fascia);
  box(boardU,4.27,.65,2.55,2.04,.13,dark);
  box(boardU,4.27,.56,2.46,1.94,.045,'#425861');
  paintScoreLegend(art,point,'TOTAL',boardU,5.15,.526,.027);
  for (const [col,top,bottom] of [[.78,'BATSMAN','LASTMAN'],[0,'WKTS','OVERS'],[-.78,'BATSMAN','1ST INNS']]) {
    paintScoreLegend(art,point,top,boardU+col,4.60,.526,.018);
    paintScoreLegend(art,point,bottom,boardU+col,4.02,.526,.018);
  }

  drawRoof(art, point, {length, depth, northBay, southBay, yaw, scale, brick, glass: materials.glass});
}

// The roof steps down from the end balconies to the central spectator canopy.
function drawRoof(art, point, {length, depth, northBay: north, southBay: south, yaw, scale, brick, glass}) {
  const wingEdge = 7.38, ridge = 6.80, back = 8.65, canopy = 3.82;
  const upper = '#abb6b5', fascia = '#526772', soffit = '#c7c7ad';
  const tiles = '#525d69', fold = '#657278', rear = '#808995';
  const apronH = v => 3.08 + 0.231*v;
  const wingH = v => 5.75 + 0.224*v;
  const peak = 8.38, rearH = 4.10;
  const tileH = v => apronH(canopy) + (peak-apronH(canopy)) * (v-canopy)/(ridge-canopy);
  const backH = v => peak + (rearH-peak)*(v-ridge)/(back-ridge);

  function slope(u0,u1,v0,v1,y0,y1,tint,material) {
    art.surface([point(u0,y0,v0),point(u0,y1,v1),point(u1,y1,v1),point(u1,y0,v0)],tint,material);
  }
  function transverse(u,v0,v1,lower0,lower1,upper0,upper1,tint,material) {
    const face = [point(u,lower0,v0),point(u,lower1,v1)];
    if (upper1 > lower1 + 0.001) face.push(point(u,upper1,v1));
    if (upper0 > lower0 + 0.001) face.push(point(u,upper0,v0));
    if (face.length >= 3) art.surface(face,tint,material);
  }
  function fasciaAt(u0,u1,v,low,high) {
    art.surface([point(u0,low,v),point(u1,low,v),point(u1,high,v),point(u0,high,v)],fascia);
  }
  // A solid ceiling slab casts shade onto seats and balcony floors. Its local Z
  // axis follows the fall of the roof and its local X axis follows the field.
  function ceiling(u0,u1,v0,v1,base0,base1) {
    const dz = v1-v0, dy=(base1-base0)*scale, angle = -Math.atan2(dy,dz);
    const center = point((u0+u1)/2,(base0+base1)/2,(v0+v1)/2);
    center[1] += 0.025;
    art.box(...center,u1-u0,0.05,Math.hypot(dz,dy),soffit,[angle,yaw,0,'YXZ']);
  }

  // Upper mono-pitches cap the scoreboard and clock rooms. Their metal cheeks
  // deepen towards the back while the ceiling over each end balcony stays level.
  for (const [u0,u1] of [[-0.14,north],[south,length+0.14]]) {
    slope(u0,u1,-0.18,wingEdge,wingH(-0.18),wingH(wingEdge),upper);
    slope(u0,u1,wingEdge,back,wingH(wingEdge),rearH,fold);
    fasciaAt(u0,u1,-0.18,5.54,wingH(-0.18));
    ceiling(u0,u1,-0.18,wingEdge,5.54,5.54);
    for (const u of [u0,u1]) {
      transverse(u,-0.18,wingEdge,5.54,5.54,wingH(-0.18),wingH(wingEdge),fascia);
    }
    for (let k=1;k<=5;k++) {
      const u = u0+(u1-u0)*k/6;
      art.beam(point(u,wingH(-0.14)+0.013,-0.14),point(u,wingH(wingEdge)+0.013,wingEdge),0.034,0.034,'#96a5a6');
    }
  }

  // The central slate pitch is much steeper than its flanking metal roofs.
  // Its short back slope meets the same low rear roof as both wings.
  slope(north,south,-0.18,canopy,apronH(-0.18),apronH(canopy),'#849599');
  fasciaAt(north,south,-0.18,apronH(-0.18)-0.20,apronH(-0.18));
  ceiling(north,south,-0.18,canopy,apronH(-0.18)-0.20,apronH(canopy)-0.20);
  for (const u of [north,south]) {
    transverse(u,-0.18,canopy,apronH(-0.18)-0.20,apronH(canopy)-0.20,apronH(-0.18),apronH(canopy),fascia);
  }
  slope(north,south,canopy,ridge,apronH(canopy),peak,tiles,'slate');
  slope(north,south,ridge,back,peak,rearH,tiles,'slate');
  art.beam(point(north,peak,ridge),point(south,peak,ridge),0.10,0.11,'#66747a');

  // Each side of the central bay changes from a recess into a raised gable where
  // the slate overtakes the wing. Split the infill exactly at the intersection.
  const crossing = canopy + (wingH(canopy)-apronH(canopy)) /
    ((peak-apronH(canopy))/(ridge-canopy)-0.224);
  const backCrossing = ridge + (peak-wingH(ridge)) / ((peak-rearH)/(back-ridge)+0.224);
  for (const u of [north,south]) {
    // The solid side of each end room begins behind the wraparound balcony.
    transverse(u,3.20,canopy,apronH(3.20),apronH(canopy),5.54,5.54,brick,'masonry');
    const ceilingCrossing = canopy + (5.54-apronH(canopy))*(ridge-canopy)/(peak-apronH(canopy));
    transverse(u,canopy,ceilingCrossing,apronH(canopy),5.54,5.54,5.54,brick,'masonry');
    transverse(u,crossing,ridge,wingH(crossing),wingH(ridge),tileH(crossing),peak,tiles,'slate');
    transverse(u,ridge,backCrossing,wingH(ridge),wingH(backCrossing),peak,backH(backCrossing),tiles,'slate');
    transverse(u,wingEdge,back,backH(wingEdge),rearH,wingH(wingEdge),rearH,fascia);
  }

  for (let i=0;i<6;i++) {
    const u = north + (i+0.5)*(south-north)/6;
    slope(u-0.49,u+0.49,5.46,6.27,tileH(5.46)+0.08,tileH(6.27)+0.08,'#35424c');
    slope(u-0.42,u+0.42,5.50,6.23,tileH(5.50)+0.095,tileH(6.23)+0.095,'#8198a7',glass);
  }

  // A single full-length, low lean-to faces away from the field. Only the back
  // parts of the two short end walls are solid above 3 m; the balconies stay open.
  slope(-0.14,length+0.14,back,depth+0.14,rearH,2.97,rear,'slate');
  fasciaAt(-0.14,length+0.14,depth+0.14,2.85,2.97);
  for (const u of [0,length]) {
    transverse(u,3.20,wingEdge,3,3,5.54,5.54,brick,'brick');
    transverse(u,wingEdge,back,3,3,wingH(wingEdge),rearH,brick,'brick');
    transverse(u,back,depth,3,3,rearH,3,brick,'brick');
  }
}
