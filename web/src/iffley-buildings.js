// Existing Iffley Road campus before the Science, Library and Partnerships redevelopment.
// Plans and elevations: https://mycouncil.oxford.gov.uk/documents/s87926/Magdalen%20College%20School%2025.02092.FUL%20-%20Presentation.pdf
// School illustration: https://www.mcsoxford.org/wp-content/uploads/2019/07/3D-School-Site-Map-April-2019.pdf
// Courtyard elevation: school Energy and Sustainability Statement, fig. 2.
// https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/n4avmur34g447y2o.pdf#page=5
// Roof sections use the 2020 Oxford survey, Environment Agency 2022 LiDAR composites.
// © Environment Agency copyright and/or database right 2022. Open Government Licence v3.0.
import { drawChristChurchPavilion } from './christ-church-pavilion.js';
import { ShapeUtils, Vector2 } from 'three';
import { ringArea, ringOf } from './geom.js';

// Distances along a façade start at its first mapped corner. Positive offsets face outdoors.
function facadeEdges(art, ring) {
  const winding = Math.sign(ringArea(ring));
  return ring.map(([x, z], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length];
    const length = Math.hypot(bx - x, bz - z);
    const dx = (bx - x) / length, dz = (bz - z) / length;
    const nx = winding * dz, nz = -winding * dx;
    const rotation = [0, -Math.atan2(dz, dx), 0];
    const point = (u, y, out = 0) => [x + u * dx + out * nx, y, z + u * dz + out * nz];
    function slab(u, y, out, width, height, depth, color, material) {
      art.box(...point(u, y, out), width, height, depth, color, rotation, material);
    }
    return { length, nx, nz, point, slab };
  });
}

function flatRoof(art, ring, y, color, material) {
  const contour = ring.map(([x, z]) => new Vector2(x, z));
  for (const triangle of ShapeUtils.triangulateShape(contour, [])) {
    art.surface(triangle.map(i => [ring[i][0], y, ring[i][1]]), color, material);
  }
}

// The elevation survey captures the existing roof profiles. The LiDAR
// value in a building record is the 85th percentile of its roof, below its peak.
const exteriors = new Map([
  ['w130878463', { kind: 'science-block', draw: drawScience, height: 8.1, northCorner: 15 }],
  ['w130879259', { kind: '1928-building', draw: draw1928, height: 7.0, northCorner: 0 }],
  ['w130878464', { kind: 'colin-sanders', draw: drawSanders, height: 12.5, northCorner: 4 }],
  ['w708451828', { kind: 'richard-record', draw: drawRichardRecord, height: 14.8, northCorner: 0 }],
  ['w940696211', { kind: 'music-school', draw: drawMusicSchool, height: 6.0, northCorner: 0 }],
  ['w130879257', { kind: 'christ-church-pavilion', draw: drawChristChurchPavilion, height: 7.0, northCorner: 3 }],
]);
export const IFFLEY_MODELS = new Map(Array.from(exteriors, ([id, model]) => [id, model.kind]));

/**
 * Draw the complete exterior in projected world X/Z, relative to a level foundation.
 * Place the art's group at the foundation Y and leave its X/Z transform at identity.
 * Materials can name the host renderer's optional glass and timber batches.
 */
export function drawIffleyBuilding(art, record, materials = {}) {
  const model = exteriors.get(record.id);
  if (!model) return false;
  const ring = ringOf(record.r[0]);
  // Façade and roof intersections reference particular surveyed corners. OSM can
  // rotate the starting node or reverse the same footprint on its next export.
  if (ringArea(ring) < 0) ring.reverse();
  const north = ring.reduce((best, p, i) => p[1] < ring[best][1] ? i : best, 0);
  const start = (north - model.northCorner + ring.length) % ring.length;
  const ordered = ring.slice(start).concat(ring.slice(0, start));
  const height = record.heightSource === 'lidar' ? record.h : model.height;
  model.draw(art, ordered, height, materials);

  // The surveyed ground along these walls falls up to 0.42 m below the foundation.
  // Continue the plinth down into the terrain, keeping windows and roofs level.
  for (let i = 0; i < ordered.length; i++) {
    const [ax, az] = ordered[i], [bx, bz] = ordered[(i + 1) % ordered.length];
    art.surface([[ax, 0, az], [bx, 0, bz], [bx, -.5, bz], [ax, -.5, az]], '#948c7e');
  }
  return true;
}

// Existing elevations, Oxford 25/02092/FUL, pp. 23–24. EA LiDAR puts the long
// classroom ridge near 6 m and the taller car-park cross-wing ridge near 8.3 m.
function draw1928(art, ring, height, materials) {
  const edges = facadeEdges(art, ring);
  const scale = height / 7;
  const eaves = 3.34 * scale, classroomRidge = 6.0 * scale, hallRidge = 8.32 * scale;
  const render = '#e4e2d7', boards = '#3e4947', joinery = '#a2c3c6';
  const tiles = '#5b5b58', ridgeTile = '#64635d', gutter = '#444b48';
  const [x0, z0] = ring[0];
  const sx = (ring[18][0] - x0) / edges[18].length;
  const sz = (ring[18][1] - z0) / edges[18].length;
  const local = (u, y, v) => [x0 + u * sz + v * sx, y, z0 - u * sx + v * sz];
  const at = (i, y) => [ring[i][0], y, ring[i][1]];
  const mid = (a, b, y) => [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2];
  const roof = points => art.surface(points, tiles, 'slate');

  for (const edge of edges) {
    const u = edge.length / 2;
    edge.slab(u, eaves / 2, -.1, edge.length, eaves, .2, render, 'brick');
    edge.slab(u, .09, .003, edge.length, .18, .07, '#8d8c7f');
    edge.slab(u, eaves - .08, .025, edge.length + .08, .18, .18, gutter);
  }
  flatRoof(art, ring, eaves - .04, '#a79981');

  // At each change of plan, match the courtyard corner to the opposite
  // Cowley Place wall. The roof then follows both narrow courtyard recesses.
  const along = i => (ring[i][0]-x0)*sx + (ring[i][1]-z0)*sz;
  function station(i) {
    const west = i===13 ? at(18,eaves) : local(0,eaves,along(i));
    const east = at(i,eaves);
    return {west,east,ridge:mid(west,east,classroomRidge)};
  }
  function classroomBay(a,b) {
    roof([a.west,a.ridge,b.ridge,b.west]);
    roof([a.ridge,a.east,b.east,b.ridge]);
    art.beam(a.ridge,b.ridge,.18,.19,ridgeTile);
  }
  const north = {west:at(0,eaves),east:at(2,eaves),ridge:local(3.75,classroomRidge,4.1)};
  roof([north.west,at(1,eaves),north.ridge]);
  roof([at(1,eaves),north.east,north.ridge]);
  const centralNorth = station(3), centralSouth = station(8);
  classroomBay(north,centralNorth);
  const southernStations = [centralSouth,station(9),station(12),station(13)];
  for (let i=1;i<southernStations.length;i++) classroomBay(southernStations[i-1],southernStations[i]);

  // The garden elevation has one continuous pitched roof. The transverse ridge
  // runs from its spine towards the quad, with valleys on the courtyard side.
  const hub = mid(centralNorth.ridge,centralSouth.ridge,classroomRidge);
  const crossCourtyard = mid(centralNorth.east,centralSouth.east,classroomRidge);
  roof([centralNorth.west,centralNorth.ridge,centralSouth.ridge,centralSouth.west]);
  const crossing = [centralNorth.ridge,centralNorth.east,crossCourtyard,centralSouth.east,centralSouth.ridge];
  for (let i=1;i<crossing.length;i++) roof([crossing[i-1],crossing[i],hub]);
  art.beam(centralNorth.ridge,centralSouth.ridge,.18,.19,ridgeTile);

  const returnDepth = along(7) - along(4);
  const returnFraction = returnDepth / (along(5)-along(4));
  const eastB = edges[4].point(edges[4].length*returnFraction,eaves);
  const crossEast = mid(at(4,eaves),eastB,classroomRidge);
  roof([centralNorth.east,at(4,eaves),crossEast,crossCourtyard]);
  roof([crossCourtyard,crossEast,eastB,at(7,eaves)]);
  roof([crossCourtyard,at(7,eaves),centralSouth.east]);
  art.surface([at(4,eaves),crossEast,eastB],boards,materials.timber);
  art.beam(hub,crossEast,.18,.19,ridgeTile);

  // The short return and the middle classroom projection have shed roofs.
  const annexLeft = at(7,eaves+.53), annexRight = [eastB[0],eaves+.53,eastB[2]];
  roof([annexLeft,annexRight,at(5,eaves),at(6,eaves)]);
  art.surface([at(7,eaves),annexLeft,at(6,eaves)], render);
  art.surface([eastB,annexRight,at(5,eaves)], render);
  art.surface([at(7,eaves),eastB,annexRight,annexLeft], boards, materials.timber);

  const leanNorth = at(9,eaves+.67), leanSouth = at(12,eaves+.67);
  roof([leanNorth,at(10,eaves),at(11,eaves),leanSouth]);
  art.surface([at(9,eaves),leanNorth,at(10,eaves)], render);
  art.surface([at(12,eaves),at(11,eaves),leanSouth], render);
  art.surface([at(9,eaves),at(12,eaves),leanSouth,leanNorth], boards, materials.timber);

  // Clip the higher hall roof to its two valleys where the classroom ridge
  // dies into its northern slope. The inset north eave passes through 18 and 13.
  const gableWest = mid(at(16,eaves),at(17,eaves),hallRidge);
  const gableEast = mid(at(14,eaves),at(15,eaves),hallRidge);
  const interpolate = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
  const widthAt = i => (ring[i][0]-x0)*sz - (ring[i][1]-z0)*sx;
  const onHallRidge = i => interpolate(gableWest,gableEast,(widthAt(i)-widthAt(17))/(widthAt(14)-widthAt(17)));
  const left = onHallRidge(18), right = onHallRidge(13), middle = mid(left,right,hallRidge);
  const last = southernStations.at(-1);
  const valleyHead = interpolate(mid(last.west,last.east,eaves),middle,(classroomRidge-eaves)/(hallRidge-eaves));
  roof([last.west,last.ridge,valleyHead]);
  roof([last.ridge,last.east,valleyHead]);
  roof([last.west,valleyHead,middle,left]);
  roof([last.east,right,middle,valleyHead]);
  roof([at(17,eaves),last.west,left,gableWest]);
  roof([last.east,at(14,eaves),gableEast,right]);
  roof([gableWest,gableEast,at(15,eaves),at(16,eaves)]);
  art.beam(last.ridge,valleyHead,.18,.19,ridgeTile);
  art.beam(gableWest,gableEast,.22,.22,ridgeTile);
  for (const i of [14,16]) {
    const edge = edges[i], u = edge.length / 2;
    const apex = edge.point(u, hallRidge, .05);
    art.surface([edge.point(0,eaves,.05),apex,edge.point(edge.length,eaves,.05)], boards, materials.timber);
    for (let y = eaves + .22; y < hallRidge - .1; y += .23) {
      edge.slab(u,y,.066,edge.length * (hallRidge-y)/(hallRidge-eaves),.026,.035,'#303936');
    }
    for (const end of [0,edge.length]) art.beam(edge.point(end,eaves,.11),apex,.17,.18,'#514d46');
  }

  // Both ends of the hall have a pale panel. The Cowley Place end frames
  // a small square grille inside a circular surround, above the middle window.
  for (const i of [14,16]) {
    const edge = edges[i], u = edge.length / 2, street = i === 16;
    const panelWidth = street ? 3.85 : 2.54, panelHeight = street ? 2.60 : 2.04;
    const centerY = eaves + panelHeight * .52 * scale;
    edge.slab(u,centerY,.10,panelWidth,panelHeight*scale,.14,render);
    const facing = [Math.PI/2,Math.atan2(edge.nx,edge.nz),0,'YXZ'];
    const radius = street ? .64 : .46;
    art.add('disc',...edge.point(u,centerY,.205),radius,.082,radius,'#353f3e',facing);
    if (street) {
      edge.slab(u,centerY,.265,.67,.58,.075,'#a6aba2');
      edge.slab(u,centerY,.317,.52,.43,.041,'#434c4a');
      for (let row=-2;row<=2;row++) edge.slab(u,centerY+row*.072,.348,.47,.026,.026,'#848c83');
      for (const side of [-1,1]) {
        const x = u+side*(panelWidth/2-.12);
        edge.slab(x,eaves-.09,.1,.12,.38*scale,.19,boards);
      }
    } else {
      art.add('disc',...edge.point(u,centerY,.26),.35,.045,.35,'#52615d',facing,materials.glass);
    }
  }

  // The small central turret on the transverse ridge is the high point in
  // the car-park elevation (+71.327 m OD in the architect's drawing).
  const [cx,,cz] = mid(gableWest,gableEast,hallRidge);
  const yaw = -Math.atan2(-sx,sz);
  const square = (y,w,h,c) => art.box(cx,y*scale,cz,w,h*scale,w,c,[0,yaw,0]);
  square(8.26,1.35,.95,'#675e55');
  square(8.84,1.41,.22,joinery);
  square(9.26,1.02,.74,'#454945');
  for (const u of [-.51,.51]) for (const v of [-.51,.51]) {
    art.box(cx+u*sz+v*sx,9.27*scale,cz-u*sx+v*sz,.12,.78*scale,.12,joinery,[0,yaw,0]);
  }
  square(9.72,1.32,.18,joinery);
  art.add('tip',cx,10.41*scale,cz,1.04,1.29*scale,1.04,'#4c514f',[0,yaw+Math.PI/4,0]);
  square(11.24,.065,.47,'#53554b');

  function casement(edge,u,w,h=1.34,y=1.83,lights=2) {
    edge.slab(u,y,.055,w+.12,h+.12,.12,joinery);
    edge.slab(u,y,.127,w,h,.045,'#718586',materials.glass);
    for (let i=1; i<lights; i++) edge.slab(u+w*(i/lights-.5),y,.167,.065,h,.065,joinery);
    edge.slab(u,y+h*.19,.167,w,.057,.06,joinery);
    edge.slab(u,y-h/2-.09,.11,w+.23,.095,.28,'#c8c7b8');
  }
  function door(edge,u) {
    edge.slab(u,1.17,.053,1.4,2.34,.12,joinery);
    edge.slab(u,1.13,.136,1.23,2.26,.075,'#55857d',materials.timber);
    edge.slab(u,1.56,.19,.81,.76,.045,'#60797a',materials.glass);
    edge.slab(u+.43,.97,.224,.16,.04,.08,'#b8b3a3');
  }
  const classroomBays = [
    [2,[.2,.52,.83]], [4,[.18,.50,.82]], [10,[.2,.51,.82]],
    [14,[.22,.50,.78]]
  ];
  for (const [i,bays] of classroomBays) {
    const edge = edges[i];
    for (const t of bays) {
      const wide = i===14 && t===.5;
      casement(edge,edge.length*t,wide ? 2.45 : 1.48,1.36,1.86,wide ? 3 : 2);
    }
  }
  for (const t of [.33,.49,.73,.86]) casement(edges[15],edges[15].length*t,1.05,.94,1.94);
  door(edges[15],edges[15].length*.17);
  door(edges[8],edges[8].length*.47);
  // The garden casements have a high transom and a lower glazing bar. The
  // central hall bay is wider and the long classroom wing alternates bay sizes.
  function gardenWindow(edge, at, width, panes) {
    const u = edge.length * at;
    const h = 2.04 * scale, y = 2.03 * scale;
    casement(edge,u,width,h,y,panes);
    edge.slab(u,y-h*.19,.167,width,.055,.06,joinery);
  }
  for (const [at,width,panes] of [[.18,1.75,2],[.50,2.96,4],[.82,1.75,2]]) {
    gardenWindow(edges[16],at,width,panes);
  }
  for (const at of [.22,.69]) gardenWindow(edges[17],at,1.50,2);
  const garden = edges[18], entrance = garden.length * .43;
  for (const [at,width] of [[.065,1.74],[.18,2.42],[.29,2.22],[.355,1.24],
    [.53,2.20],[.63,1.75],[.73,1.36],[.83,2.33],[.94,1.65]]) {
    gardenWindow(garden,at,width,width>2 ? 3 : 2);
  }
  door(garden,entrance);
  casement(garden,entrance,1.46,.69*scale,2.80*scale,3);
  const hoodY=3.32*scale;
  roof([garden.point(entrance-.98,hoodY,.44),garden.point(entrance+.98,hoodY,.44),
    garden.point(entrance+1.09,hoodY+.32,-.26),garden.point(entrance-1.09,hoodY+.32,-.26)]);
  garden.slab(entrance,hoodY-.035,.43,1.98,.11,.12,'#718e8b');
  for (const t of [.12,.38,.575,.88]) {
    const u=garden.length*t;
    garden.slab(u,eaves/2,.095,.087,eaves,.11,gutter);
    garden.slab(u,eaves-.21,.085,.155,.25,.16,gutter);
  }
  for (const stationPair of [[north,centralNorth],[centralNorth,centralSouth],[southernStations[1],southernStations[2]]]) {
    const [x,y,z] = mid(stationPair[0].ridge,stationPair[1].ridge,classroomRidge);
    art.box(x,y+.16,z,.22,.32,.22,'#5a5b55',[0,yaw,0]);
    art.add('tip',x,y+.40,z,.23,.22,.23,'#535950',[0,yaw+Math.PI/4,0]);
  }
}

// The school's 2019 illustrated map and the existing elevations in 25/02092/FUL
// show the low laboratories, glazed roof strips and the taller courtyard range.
function drawScience(art, ring, height, materials) {
  const edges = facadeEdges(art, ring);
  const street = edges[3];
  const scale = height / 8.1;
  const brick = '#af9070', frame = '#b8b9ad', metal = '#474f50';
  const roofTile = '#625954', sheetMetal = '#99a6a6';
  const glass = ['#52717e', '#64818a', '#485f68', '#738b90'];
  const dx = (ring[4][0] - ring[3][0]) / street.length;
  const dz = (ring[4][1] - ring[3][1]) / street.length;
  // Along Iffley Road towards the entrance, then inward towards the playground.
  const plan = ring.map(([x, z]) => {
    const ox = x - ring[3][0], oz = z - ring[3][1];
    return [ox * dx + oz * dz, -ox * dz + oz * dx];
  });
  const at = ([u, v], y) => [ring[3][0] + dx*u - dz*v, y*scale, ring[3][1] + dz*u + dx*v];
  const base = 3.12;
  for (const edge of edges) {
    edge.slab(edge.length/2, base*scale/2, -.09, edge.length, base*scale, .18, brick, 'masonry');
    edge.slab(edge.length/2, .14, -.02, edge.length, .28, .12, '#91806b', 'masonry');
  }

  // A section is a set of (depth, roof height) measurements. Cut it at the
  // actual ends of each mapped wing, so all the re-entrant corners stay open.
  const across = (front, back, v) => [
    front[0] + (back[0] - front[0]) * (v - front[1]) / (back[1] - front[1]), v
  ];
  function cover(frontL, frontR, backL, backR, section, color, mat) {
    const level = (v) => {
      const i = section.findIndex(([s]) => s >= v);
      if (i <= 0) return section[i === 0 ? 0 : section.length-1][1];
      const [a,h] = section[i-1], [b,k] = section[i];
      return h + (k-h) * (v-a) / (b-a);
    };
    const strip = (left, right) => [at(left,level(left[1])), at(right,level(right[1]))];
    const wall = (a,b) => art.surface([at(a,base),at(b,base),at(b,level(b[1])),at(a,level(a[1]))],brick,'masonry');
    let left = frontL, right = frontR;
    wall(left,right);
    const stations = section.filter(([v]) => v > Math.max(frontL[1], frontR[1]) + .08 &&
      v < Math.min(backL[1], backR[1]) - .08);
    for (let i=0; i<=stations.length; i++) {
      const nextL = i === stations.length ? backL : across(frontL, backL, stations[i][0]);
      const nextR = i === stations.length ? backR : across(frontR, backR, stations[i][0]);
      const [a,b] = strip(left,right), [c,d] = strip(nextL,nextR);
      art.surface([a,c,d,b],color,mat);
      wall(left,nextL);
      wall(right,nextR);
      left=nextL; right=nextR;
    }
    wall(backL,backR);
  }

  // Extend the actual, slightly off-square survey lines to the internal joins.
  // Keeping their small inclinations prevents daylight cracks along the valleys.
  const roadJoin = across(plan[13],plan[12],0);
  const yardSlope = (plan[0][1]-plan[15][1]) / (plan[0][0]-plan[15][0]);
  const endSlope = (plan[13][0]-plan[12][0]) / (plan[13][1]-plan[12][1]);
  const joinV = (plan[0][1] + yardSlope*(roadJoin[0]-plan[0][0])) / (1-yardSlope*endSlope);
  const join = across(plan[13],plan[12],joinV);
  const yardSection = [[13.8,6.32],[19.15,8.44],[24.6,6.30]];
  cover(plan[15],join,plan[14],plan[13],yardSection,roofTile,'slate');
  const cap = (a,b,width,color) => art.beam(a,b,width,width,color);
  cap(at([plan[15][0],19.15],8.46),at([join[0],19.15],8.46),.15,'#746b61');

  const northLab = [[0,3.26],[3.4,5.57],[14,5.61]];
  const road = (u) => [u,0];
  const notch = across(plan[0],plan[1],0);
  cover(plan[3],notch,plan[2],plan[1],northLab,'#687176','plain');
  cover(notch,roadJoin,plan[0],join,northLab,'#687176','plain');

  const entrance = [[0,3.34],[3.30,6.48],[9.06,8.86],[17.65,6.65]];
  const connector = [[0,3.30],[3.30,5.57],[9.06,7.36],[17.65,5.46]];
  const breakU = join[0]+4.9;
  const endRoad = across(plan[11],plan[10],0);
  const breakBack = [breakU,plan[12][1] + (plan[11][1]-plan[12][1]) * (breakU-join[0])/(plan[11][0]-plan[12][0])];
  cover(roadJoin,road(breakU),plan[12],breakBack,connector,'#828e90','plain');
  cover(road(breakU),endRoad,breakBack,plan[11],entrance,sheetMetal,'plain');
  const returnRoad = across(plan[7],plan[6],0);
  const ridgeL=across(plan[11],plan[10],9.06), ridgeR=across(plan[7],plan[6],9.06);
  cover(endRoad,returnRoad,ridgeL,ridgeR,entrance,sheetMetal,'plain');
  cover(returnRoad,plan[4],plan[6],plan[5],entrance,sheetMetal,'plain');
  cap(at([breakU,9.06],8.87),at(ridgeR,8.87),.13,'#aab3af');

  // The lower return behind the entrance follows the short dogleg, points 7–10.
  const annexe = [ridgeL,ridgeR,plan[7],plan[8],plan[9],plan[10]];
  const annexRing = annexe.map(p => { const [x,,z] = at(p,0); return [x,z]; });
  flatRoof(art,annexRing,3.78*scale,'#707a77');
  for (const edge of facadeEdges(art,annexRing)) {
    edge.slab(edge.length/2,3.44*scale,-.07,edge.length,.68*scale,.14,brick,'masonry');
    edge.slab(edge.length/2,3.78*scale,-.03,edge.length,.13*scale,.15,'#8e9691');
  }

  // Rows of roof glazing seen in the illustrated school map. Bars follow the
  // pitch, including the dark continuous strip on the entrance wing.
  function rooflights(u0,u1,v0,v1,y0,y1,count) {
    const corner = (u,v) => at([u,v], y0+(y1-y0)*(v-v0)/(v1-v0)+.045);
    art.surface([corner(u0,v0),corner(u0,v1),corner(u1,v1),corner(u1,v0)],'#435861');
    for (const v of [v0,v1]) cap(corner(u0,v),corner(u1,v),.085,'#9fa7a3');
    for (let i=0;i<=count;i++) {
      const u=u0+(u1-u0)*i/count;
      cap(corner(u,v0),corner(u,v1),.067,'#9fa7a3');
    }
  }
  rooflights(8.4,join[0]-.55,2.18,3.02,4.74,5.31,18);
  rooflights(8.4,join[0]-.55,8.05,9.38,5.605,5.63,16);
  rooflights(breakU+.75,plan[4][0]-1.1,3.57,5.14,6.60,7.25,17);

  function lights(edge,u,y,width,h,panes,tint=0) {
    edge.slab(u,y*scale,.018,width+.12,(h+.12)*scale,.11,frame);
    edge.slab(u,y*scale,.081,width,h*scale,.057,glass[tint % glass.length],materials.glass);
    for (let i=1;i<panes;i++)
      edge.slab(u-width/2+i*width/panes,y*scale,.122,.058,h*scale,.055,frame);
    edge.slab(u,(y+h*.22)*scale,.122,width,.063*scale,.055,frame);
    edge.slab(u,(y-h/2-.08)*scale,.095,width+.20,.105*scale,.24,'#c1b8a4');
  }
  function door(edge,u,width) {
    edge.slab(u,1.24*scale,.045,width+.16,2.48*scale,.17,metal);
    edge.slab(u,1.27*scale,.15,width-.12,2.21*scale,.06,glass[0],materials.glass);
    edge.slab(u,1.27*scale,.20,.073,2.21*scale,.065,metal);
    edge.slab(u,.96*scale,.20,width-.1,.1*scale,.065,metal);
  }
  const streetBays=12, spacing=(street.length-2.2)/streetBays;
  for (let i=0;i<streetBays;i++) {
    const u=1.1+spacing*(i+.5);
    lights(street,u,1.91,spacing*.78,1.57,3,i);
    if (i<6) street.slab(u,.78*scale,.028,spacing*.78,.50*scale,.11,
      ['#904e43','#4e606c','#a05848'][i%3]);
  }
  const yard=edges[13], bay=yard.length/9;
  for (let i=0;i<9;i++) {
    const u=(i+.5)*bay;
    if (i===3) door(yard,u,2.12);
    else lights(yard,u,1.85,bay*.79,1.8,3,i);
    lights(yard,u,4.89,bay*.79,1.98,3,i+2);
    if (i<8) yard.slab((i+1)*bay,3.12*scale,.075,.19,6.24*scale,.31,'#9c8067','masonry');
  }
  const north=edges[15];
  for (let i=0;i<4;i++) {
    const w=north.length/4, u=(i+.5)*w;
    lights(north,u,1.95,w*.74,1.7,3,i);
    north.slab(u,3.47*scale,.037,w*.75,1.20*scale,.095,i%2?'#9e5043':'#455865');
    lights(north,u,4.97,w*.74,1.68,3,i+1);
  }
  for (const idx of [0,2,11,12,14]) {
    const edge=edges[idx], n=Math.max(1,Math.floor(edge.length/3.4));
    for(let i=0;i<n;i++) {
      const u=(i+.5)*edge.length/n, w=Math.min(2.8,edge.length/n-.65);
      lights(edge,u,1.82,w,1.62,2,i);
      if (idx===11 || idx===12 || idx===14) lights(edge,u,4.80,w,1.70,2,i+1);
    }
  }
  // Brick stair cheek and vertical glazing at the Iffley Road entrance.
  const end=edges[4], stairWidth=Math.min(2.12,end.length*.4), stairU=end.length*.68;
  lights(end,stairU,4.63,stairWidth,2.81,2);
  door(end,stairU,stairWidth);
  end.slab(stairU,2.70*scale,.36,stairWidth+.52,.16,.90,'#b0afa3');
  for (const idx of [3,13,15]) {
    const edge=edges[idx], y=idx===3?3.18:6.23;
    edge.slab(edge.length/2,y*scale,.045,edge.length,.16*scale,.18,metal);
    for(const u of [.27,edge.length-.27]) edge.slab(u,y*scale/2,.095,.11,y*scale,.13,metal);
  }
}

// Colin Sanders Building, OSM w130878464. The school's 2019 illustrated site map
// shows five glazed bays facing Milham Ford. The 2025 existing elevation shows
// the stair glazing on the Iffley end. The roof sections follow the 2020 EA DSM.
function drawSanders(art, ring, height, materials) {
  const [court, partyWall, westReturn, quad, street] = facadeEdges(art, ring);
  const brick = '#c1a47d', reveal = '#535751', frame = '#414c4c';
  const quadBrick = '#9f6952';
  const sill = '#b4aa96', flashing = '#82898a', glass = '#718d96';
  const roof = '#58616a', plinth = '#9d8e78';
  const y = metres => metres * height / 12.5;

  // The south-west gable has a mapped vertex at the junction with Richard Record.
  // Keep the two segments, including the slight change of angle at the party wall.
  const split = westReturn.length / (westReturn.length + partyWall.length);
  const lerp = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
  function roofPoint(u, v, level) {
    const west = v <= split
      ? lerp(ring[3], ring[2], v / split)
      : lerp(ring[2], ring[1], (v - split) / (1 - split));
    const east = lerp(ring[4], ring[0], v);
    const [x, z] = lerp(west, east, u);
    return [x, y(level), z];
  }

  // A high shed over the quad side drops into a plant well. The courtside
  // classrooms sit below a second, lower ridge. Each gable follows these folds.
  const profile = [[0, 9.55], [split, 13.08], [0.465, 13.55], [0.468, 9.0],
    [0.65, 9.0], [0.885, 11.12], [1, 9.78]];
  for (let i = 1; i < profile.length; i++) {
    const [a, ha] = profile[i - 1], [b, hb] = profile[i];
    const inWell = i === 4, upstand = i === 3;
    art.surface([roofPoint(0, a, ha), roofPoint(1, a, ha), roofPoint(1, b, hb), roofPoint(0, b, hb)],
      inWell ? '#777a77' : upstand ? '#78838a' : roof, inWell || upstand ? 'plain' : 'slate');
    for (const u of [0, 1]) {
      art.surface([roofPoint(u, a, 0), roofPoint(u, b, 0), roofPoint(u, b, hb), roofPoint(u, a, ha)],
        brick, 'masonry');
    }
  }
  for (const [edge, eave] of [[quad, 9.55], [court, 9.78]]) {
    const end = edge.length;
    art.surface([edge.point(0, 0), edge.point(end, 0), edge.point(end, y(eave)), edge.point(0, y(eave))],
      edge === quad ? quadBrick : brick, 'masonry');
    edge.slab(end / 2, y(eave) - 0.025, 0.025, end, 0.16, 0.20, flashing);
    edge.slab(end / 2, y(0.15), 0.018, end, y(0.3), 0.10, plinth);
  }
  for (const [v, ridge] of [[0.465, 13.55], [0.885, 11.12]]) {
    art.beam(roofPoint(0, v, ridge), roofPoint(1, v, ridge), 0.15, 0.12, flashing);
  }

  // Rectangular roof plant and two long louvred enclosures in the roof well.
  function rooftopCabinet(u0, u1, v0, v1, top, louvres) {
    const p = (u, v, h) => roofPoint(u, v, h);
    const corners = [[u0,v0], [u1,v0], [u1,v1], [u0,v1]];
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      art.surface([p(...a,8.96), p(...b,8.96), p(...b,top), p(...a,top)], '#899093');
    }
    art.surface(corners.map(([u,v]) => p(u,v,top)), '#a4a9aa');
    if (louvres) {
      art.surface([p(u0,v1+0.001,9.20), p(u1,v1+0.001,9.20), p(u1,v1+0.001,top-0.18),
        p(u0,v1+0.001,top-0.18)], '#4f5659');
      const fins = Math.round((u1 - u0) * court.length / 0.55);
      for (let i = 0; i <= fins; i++) {
        const u = u0 + (u1 - u0) * i / fins;
        art.beam(p(u,v1+0.003,9.19), p(u,v1+0.003,top-0.13), 0.09, 0.13, '#b1b6b4');
      }
    }
  }
  rooftopCabinet(0.21, 0.39, 0.505, 0.64, 10.55, true);
  rooftopCabinet(0.46, 0.65, 0.484, 0.655, 12.12, false);
  rooftopCabinet(0.67, 0.79, 0.502, 0.635, 10.55, true);
  rooftopCabinet(0.8, 1, 0.484, 0.635, 12.24, false);

  function glazing(edge, u, bottom, top, width, columns, levels) {
    const h = y(top - bottom), center = y((top + bottom) / 2);
    edge.slab(u, center, 0.034, width + 0.14, h + 0.14, 0.09, reveal);
    edge.slab(u, center, 0.088, width, h, 0.042, glass, materials.glass);
    for (let row = 0; row < levels; row++) {
      const floor = bottom + (top - bottom) * row / levels;
      const opening = (top - bottom) / levels;
      if (row) edge.slab(u, y(floor), 0.124, width, y(0.32), 0.07, '#697977');
      edge.slab(u, y(floor + opening * 0.73), 0.137, width, y(0.075), 0.07, frame);
    }
    for (let col = 0; col <= columns; col++) {
      edge.slab(u + width * (col / columns - 0.5), center, 0.147, 0.082, h + 0.08, 0.08, frame);
    }
    edge.slab(u, y(bottom) - 0.055, 0.11, width + 0.23, 0.11, 0.23, sill);
  }
  // The five glass walls are nearly flush at the two ends. Narrow punched
  // openings and two doorways break up the buff brick piers between them.
  const margin = 0.48, glassWidth = court.length * 0.122;
  const step = (court.length - 2 * margin - glassWidth) / 4;
  for (let bay = 0; bay < 5; bay++) {
    const center = margin + glassWidth / 2 + step * bay;
    glazing(court, center, 0.55, 9.45, glassWidth, 4, 3);
    if (bay === 4) break;
    const pier = center + step / 2;
    glazing(court, pier, 5.55, 6.53, 0.74, 1, 1);
    if (bay % 2) glazing(court, pier, 0.18, 2.33, 1.04, 1, 1);
  }

  // The school's opposite-angle diagram (Max Fordham, Energy & Sustainability
  // Statement, fig. 2) shows a red-brick quad front with two glazed entrances.
  // Each large window wall sits over a row of small square punched openings.
  const quadBays = [
    { at: 0.128, span: 0.207, lights: 6 },
    { at: 0.364, span: 0.092, lights: 3, entrance: true },
    { at: 0.557, span: 0.208, lights: 6 },
    { at: 0.801, span: 0.094, lights: 3, entrance: true },
    { at: 0.922, span: 0.094, lights: 3 }
  ];
  for (const { at, span, lights, entrance } of quadBays) {
    const center = quad.length * at, width = quad.length * span;
    glazing(quad, center, 3.08, 9.22, width, lights, 3);
    if (entrance) {
      glazing(quad, center, 0.16, 2.94, width, 3, 1);
      quad.slab(center, y(0.1), 0.17, width + 0.35, y(0.20), 0.46, sill);
    } else {
      for (let light = 0; light < lights; light++) {
        const u = center + width * ((light + 0.5) / lights - 0.5);
        glazing(quad, u, 1.12, 2.12, 0.72, 1, 1);
      }
    }
  }

  // Iffley end: the stair bay rises between two brick shoulders. The court-end
  // shoulder is blind where it overlooks Quinn. The sixth-form party wall is plain.
  const core = street.length * 0.558;
  glazing(street, core, 0.15, 11.85, street.length * 0.131, 3, 4);
  for (let floor = 0; floor < 3; floor++) {
    for (const along of [0.18, 0.32]) {
      glazing(street, street.length * along, 0.90 + 3.12 * floor, 2.19 + 3.12 * floor, 1.24, 1, 1);
    }
    glazing(westReturn, westReturn.length * 0.48, 0.8 + floor * 3.12, 2.55 + floor * 3.12,
      westReturn.length * 0.40, 2, 1);
  }
}

// Richard Record Sixth Form Centre, Tim Ronalds Architects. The six-bay colonnade
// faces the entrance quad. The court side and rooftop PV are visible on the school map.
// https://www.timronalds.co.uk/magdalen-college-school-sixth-form-centre
// https://mycouncil.oxford.gov.uk/documents/s24954/15-01152-FUL%20Magdalen%20College%20School.pdf#page=6
function drawRichardRecord(art, ring, height, materials) {
  const [party, linkRear, step, court, west, quad] = facadeEdges(art, ring);
  const y = metres => metres * height / 14.8;
  const stone = '#ded3b9', soffit = '#c6baa3', brick = '#cfc4ab';
  const bronze = '#a0895f', oak = '#9b774d', glass = '#668392';
  const zinc = '#889494', seam = '#697676', sill = '#d1c7ae';
  // From the freestanding south-west end to the recessed link with Colin Sanders.
  const mainLength = quad.length - linkRear.length;
  function roofPoint(u, v, h) {
    const front = quad.point(u * mainLength, 0);
    const rear = court.point((1 - u) * court.length, 0);
    return [front[0] + (rear[0] - front[0]) * v, y(h), front[2] + (rear[2] - front[2]) * v];
  }
  function wall(edge, a, b, bottom, top, out, tint, mat) {
    art.surface([edge.point(a,y(bottom),out), edge.point(b,y(bottom),out),
      edge.point(b,y(top),out), edge.point(a,y(top),out)], tint, mat);
  }
  // Local coordinates across the shallow roof follow the two long elevations,
  // preserving the different bearings of the outline and the inset at the east end.
  const ridge = 0.55;
  const roofHeight = v => v < ridge ? 13.23 + (15.03 - 13.23) * v / ridge
    : 15.03 + (13.68 - 15.03) * (v - ridge) / (1 - ridge);
  for (const [v0, v1] of [[0, ridge], [ridge, 1]]) {
    const h0 = roofHeight(v0), h1 = roofHeight(v1);
    art.surface([roofPoint(0,v0,h0),roofPoint(1,v0,h0),roofPoint(1,v1,h1),roofPoint(0,v1,h1)], zinc);
    for (const u of [0,1]) {
      art.surface([roofPoint(u,v0,13.0),roofPoint(u,v1,13.0),roofPoint(u,v1,h1),roofPoint(u,v0,h0)], brick, 'masonry');
    }
    for (let i = 1; i < 38; i++) {
      const u = i / 38;
      art.beam(roofPoint(u,v0,h0+0.02),roofPoint(u,v1,h1+0.02),0.035,0.045,seam);
    }
  }
  art.beam(roofPoint(0,ridge,15.04),roofPoint(1,ridge,15.04),0.14,0.10,seam);

  // Five short raised lights show in the 1 m DSM, just on the quad side of the ridge.
  // The south slope carries a row of modules towards the Sanders end and two rooflights.
  function roofPanel(u0, u1, v0, v1, rise, coating, curb) {
    const corners = [[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
    if (curb) {
      for (let i = 0; i < corners.length; i++) {
        const [u,v] = corners[i], [a,b] = corners[(i+1) % corners.length];
        art.surface([roofPoint(u,v,roofHeight(v)),roofPoint(a,b,roofHeight(b)),roofPoint(a,b,roofHeight(b)+rise),
          roofPoint(u,v,roofHeight(v)+rise)], seam);
      }
    }
    art.surface(corners.map(([u,v]) => roofPoint(u,v,roofHeight(v)+rise)), coating);
  }
  for (let i = 0; i < 5; i++) {
    const center = 0.17 + i * 0.17;
    roofPanel(center-0.022,center+0.022,0.435,0.515,0.44,'#545f63',true);
  }
  for (const u of [0.62,0.84]) roofPanel(u-0.028,u+0.028,0.665,0.762,0.16,'#546870',true);
  for (let i = 0; i < 13; i++) {
    const u = 0.55 + i * 0.031;
    roofPanel(u,u+0.029,0.81,0.94,0.085,'#445b72',false);
  }

  // Main courtyard front. The recessed entrance wall and the stone soffit are
  // separate from the piers, so the six open bays read from the playground.
  const inset = 2.10;
  // The level stone paving has a continuous footing where the quad slopes away.
  const lip = 0.16;
  quad.slab(mainLength/2,-0.23,(lip-inset)/2,mainLength,0.54,inset+lip,sill);
  for (let i=1;i<18;i++) {
    quad.slab(mainLength*i/18,0.041,(lip-inset)/2,0.018,0.003,inset+lip,'#a69c88');
  }
  wall(quad,0,mainLength,0,3.05,-inset,brick,'masonry');
  wall(quad,0,mainLength,3.02,7.27,-0.42,brick,'masonry');
  wall(quad,0,mainLength,7.24,11.37,-0.17,brick,'masonry');
  wall(quad,0,mainLength,11.34,13.23,-0.06,bronze);
  quad.slab(mainLength/2,y(3.07),-inset/2,mainLength,y(0.06),inset,soffit);
  const first = 0.30, pitch = (mainLength - 2 * first) / 6;
  quad.slab(mainLength/2,y(3.30),-0.16,mainLength,y(0.54),0.61,stone);
  quad.slab(mainLength/2,y(7.48),-0.15,mainLength,y(0.65),0.68,stone);
  quad.slab(mainLength/2,y(11.38),-0.105,mainLength,y(0.16),0.38,sill);
  quad.slab(mainLength/2,y(13.24),0.0,mainLength+0.25,y(0.15),0.66,zinc);
  for (let i = 0; i <= 6; i++) {
    const u = first + i * pitch;
    quad.slab(u,y(3.61),-0.17,0.61,y(7.22),0.74,stone);
    if (i > 0 && i < 6) quad.slab(u,y(9.49),-0.023,0.23,y(3.40),0.27,stone);
  }

  // Rectangular bronze frames, deep stone reveals and an offset opening light
  // match the built elevation. out is the plane of the surrounding brickwork.
  function window(edge,u,center,width,h,out,frame,lights) {
    edge.slab(u,y(center),out+0.019,width+0.16,y(h+0.16),0.12,'#6c665b');
    edge.slab(u,y(center),out+0.092,width,y(h),0.06,frame,frame === oak ? materials.timber : undefined);
    edge.slab(u,y(center),out+0.132,width-0.14,y(h-0.14),0.037,glass,materials.glass);
    for (const fraction of lights) {
      edge.slab(u+(fraction-0.5)*width,y(center),out+0.155,0.065,y(h),0.06,frame);
    }
  }
  for (let i = 0; i < 6; i++) {
    const center = first + (i+0.5)*pitch;
    window(quad,center,1.52,pitch*0.80,2.92,-inset,oak,[0.22,0.50,0.78]);
    window(quad,center,5.36,pitch*0.61,2.93,-0.42,bronze,[0.25]);
    window(quad,center,9.43,pitch*0.62,1.98,-0.17,bronze,[0.25,0.75]);
    window(quad,center,12.31,pitch-0.09,1.55,-0.06,bronze,[1/6,2/6,3/6,4/6,5/6]);
  }

  // Milham Ford elevation. The double-height stair window breaks the rhythm of
  // the punched openings. A continuous glazed band sits directly under the eaves.
  wall(court,0,court.length,0,13.68,0,brick,'masonry');
  court.slab(court.length/2,y(3.51),0.025,court.length,y(0.22),0.24,stone);
  court.slab(court.length/2,y(13.68),0.045,court.length+0.16,y(0.14),0.41,zinc);
  const fromWest = fraction => (1 - fraction) * court.length;
  for (const at of [0.052,0.155,0.587,0.704,0.803,0.913]) {
    const u = fromWest(at);
    window(court,u,5.11,1.08,2.26,0,bronze,[]);
    window(court,u,8.92,1.15,1.55,0,bronze,[]);
    if (at > 0.56) window(court,u,1.55,1.00,2.26,0,oak,[]);
  }
  window(court,fromWest(0.321),7.46,2.91,6.02,0,bronze,[1/3,2/3]);
  for (const h of [5.95,7.46,8.97]) court.slab(fromWest(0.321),y(h),0.157,2.93,y(0.08),0.065,bronze);
  window(court,fromWest(0.103),2.27,court.length*0.17,1.08,0,bronze,[0.33,0.67]);
  for (let i=0;i<6;i++) {
    const module = court.length / 6;
    window(court,(i+0.5)*module,12.69,module-0.08,1.68,0,bronze,[0.2,0.4,0.6,0.8]);
  }

  // The free end is open through to the colonnade at ground level. Solid return
  // walls and a lower, flat-roofed link close the junction to the taller Sanders wing.
  wall(west,0,west.length-inset,0,3.04,0,brick,'masonry');
  wall(west,0,west.length,3.04,13.0,0,brick,'masonry');
  for (const at of [0.24,0.66]) for (const h of [5.14,9.0]) {
    window(west,west.length*at,h,1.4,1.85,0,bronze,[]);
  }
  const frontEnd = quad.point(mainLength,0);
  const linkPlan = [[frontEnd[0],frontEnd[2]],ring[0],ring[1],ring[2],ring[3]];
  flatRoof(art,linkPlan,y(12.88),'#98a3a2');
  wall(quad,mainLength,quad.length,0,12.88,0,brick,'masonry');
  for (const edge of [linkRear,step]) wall(edge,0,edge.length,0,12.88,0,brick,'masonry');
  wall(party,0,party.length,0,12.88,-0.025,brick,'masonry');
  art.surface([roofPoint(1,0,12.86),roofPoint(1,1,12.86),roofPoint(1,1,13.0),roofPoint(1,0,13.0)],brick,'masonry');
  for (const h of [1.7,5.45,9.22]) {
    window(linkRear,linkRear.length*0.48,h,1.03,1.75,0,bronze,[]);
    window(quad,(quad.length+mainLength)/2,h,1.38,1.96,0,bronze,[0.42]);
  }
}

// Music School at the Milham Ford end of the Iffley Road range (MCS campus
// illustration, no. 20). EA LiDAR shows the low roof deck and its raised
// rooflight. The adjoining pair of higher pitched roofs belongs to the Quinn.
function drawMusicSchool(art, ring, height, materials) {
  const edges = facadeEdges(art, ring);
  const scale = height / 6;
  const eaves = 3.35 * scale, deck = 5.56 * scale, lantern = 6.19 * scale;
  const brick = '#c6ae8b', fascia = '#656967', trim = '#a9aeaa';
  const roofing = '#727a80', membrane = '#919798';
  const at = (i,y) => [ring[i][0],y,ring[i][1]];
  const lerp = (a,b,t) => a.map((n,i) => n + (b[i]-n)*t);

  // Use the court-side corner as the origin of the rooflight. Its long axis
  // runs parallel to the street, with the lantern offset towards the court.
  const [x0,z0] = ring[5];
  const sx = (ring[4][0]-x0)/edges[4].length, sz = (ring[4][1]-z0)/edges[4].length;
  const roofPoint = (u,y,v) => [x0+u*sz+v*sx,y,z0-u*sx+v*sz];
  const west = edges[4].point(2.88,deck);
  const northeast = edges[1].point(edges[1].length-3.05,deck);
  const across = (northeast[0]-x0)*sz - (northeast[2]-z0)*sx;
  const southeast = [west[0]+across*sz,deck,west[2]-across*sx];

  // The two grey roof aprons meet at the south-east hip. The other sides are
  // vertical brickwork up to the membrane roof and the re-entrant corner.
  art.surface([at(2,eaves),at(3,eaves),southeast,northeast],roofing,'slate');
  art.surface([at(3,eaves),at(4,eaves),west,southeast],roofing,'slate');
  art.beam(at(3,eaves+.045),southeast,.12,.11,fascia);
  for (const edge of edges) {
    const u=edge.length/2;
    edge.slab(u,eaves/2,-.095,edge.length,eaves,.19,brick,'masonry');
    edge.slab(u,.14,.012,edge.length,.28,.075,'#978a75');
  }

  function upperWall(points) {
    art.surface(points,brick,'masonry');
  }
  upperWall([at(5,eaves),at(0,eaves),at(0,deck),at(5,deck)]);
  upperWall([at(0,eaves),at(1,eaves),at(1,deck),at(0,deck)]);
  upperWall([at(1,eaves),at(2,eaves),northeast,at(1,deck)]);
  upperWall([at(4,eaves),at(5,eaves),at(5,deck),west]);
  const skirt = [roofPoint(2.8,deck,1.75),roofPoint(8.35,deck,1.75),roofPoint(8.35,deck,8.12),roofPoint(2.8,deck,8.12)];
  const crown = [roofPoint(3.35,lantern,2.25),roofPoint(7.8,lantern,2.25),roofPoint(7.8,lantern,7.62),roofPoint(3.35,lantern,7.62)];
  const deckRing = [at(5,deck),at(0,deck),at(1,deck),northeast,southeast,west];
  const planar = loop => loop.map(([x,,z]) => new Vector2(x,z));
  const deckVertices = deckRing.concat(skirt);
  for (const triangle of ShapeUtils.triangulateShape(planar(deckRing),[planar(skirt)])) {
    art.surface(triangle.map(i=>deckVertices[i]),membrane);
  }
  art.surface(crown,'#9ba09c');
  for (let i=0;i<4;i++) {
    const j=(i+1)%4;
    art.surface([skirt[i],skirt[j],crown[j],crown[i]],'#759096',materials.glass);
    art.beam(skirt[i],skirt[j],.075,.075,fascia);
    art.beam(crown[i],crown[j],.11,.1,trim);
    const bays=i%2===0 ? 6 : 8;
    for (let bay=0;bay<bays;bay++) {
      const t=bay/bays;
      art.beam(lerp(skirt[i],skirt[j],t),lerp(crown[i],crown[j],t),.07,.07,trim);
    }
  }
  const profile = [at(0,deck),at(1,deck),northeast,at(2,eaves),at(3,eaves),at(4,eaves),west,at(5,deck)];
  for (let i=0;i<profile.length;i++) art.beam(profile[i],profile[(i+1)%profile.length],.16,.15,fascia);

  // Openings below the eaves are inferred where the street trees screen the
  // wall in the campus illustration. Keep the shared Quinn wall uninterrupted.
  function window(edge,t,width,y=1.88,h=1.38) {
    const u=edge.length*t;
    edge.slab(u,y,.025,width+.18,h+.2,.095,'#927e66');
    edge.slab(u,y,.09,width+.08,h+.09,.07,trim);
    edge.slab(u,y,.14,width,h,.043,'#627c82',materials.glass);
    edge.slab(u,y+h*.20,.168,width,.06,.056,trim);
    edge.slab(u,y-h/2-.105,.085,width+.24,.09,.24,'#c3bbaa');
  }
  for (const t of [.26,.69]) window(edges[2],t,.97);
  for (const t of [.28,.49,.80]) window(edges[3],t,1.09);
  for (const t of [.18,.36,.70]) window(edges[4],t,1.16);
  const court = edges[4], door = court.length*.86;
  court.slab(door,1.14,.035,1.31,2.28,.1,'#988874');
  court.slab(door,1.09,.104,1.13,2.18,.074,'#5b6c6a');
  court.slab(door-.19,1.52,.16,.24,.76,.042,'#80969a',materials.glass);
  court.slab(door+.35,1.04,.19,.12,.038,.065,'#bdc2b9');
}
