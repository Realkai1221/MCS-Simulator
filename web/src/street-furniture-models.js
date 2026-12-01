import * as THREE from 'three';
import {BOX, CYL, mergeParts, part} from './geom.js';

const face = new THREE.PlaneGeometry(1, 1);
const disc = new THREE.CircleGeometry(1, 14);
const globe = new THREE.SphereGeometry(1, 14, 8);
const grey = '#8b908b', black = '#243032', white = '#ecefe7', green = '#33755c';
const box = (col,x,y,z,sx,sy,sz) => part(BOX,col,{x,y,z,sx,sy,sz});
const pole = (col,bottom,top,r0,r1) => part(CYL(r1,r0,top-bottom,10),col,{y:(top+bottom)/2});

// Flat ink has no thickness. Draw horizontal runs, so all letters and
// timetable rules share the mesh without requiring a font or image download.
const glyphs = {
  B:['110','101','110','101','110'], U:['101','101','101','101','111'],
  S:['111','100','111','001','111'], T:['111','010','010','010','010'],
  O:['111','101','101','101','111'], P:['111','101','111','100','100'],
  I:['111','010','010','010','111'], M:['10001','11011','10101','10101','10001'],
  E:['111','100','110','100','111'],
};

function printSign(rect, text, y, size, color) {
  const width = [...text].reduce((n,c) => n + (glyphs[c]?.[0].length ?? 2) + 1, -1);
  let left = -.5 * width * size;
  for (const c of text) {
    const glyph = glyphs[c];
    if (glyph) for (const [row,bits] of glyph.entries()) {
      for (const run of bits.matchAll(/1+/g)) {
        const length = run[0].length;
        rect(color,left+(run.index+length/2)*size,y+(2-row)*size,length*size,size);
      }
    }
    left += ((glyph?.[0].length ?? 2)+1)*size;
  }
}

function stop() {
  const parts = [pole(grey,0,3.32,.047,.037), box(grey,.252,2.99,0,.51,.62,.035),
    box('#738179',0,1.42,0,.29,.86,.13)];
  for (const side of [-1,1]) {
    // Mirroring positions as well as winding keeps the reverse flag readable.
    function panel(cx,z) {
      let layer = 0;
      return (color,x,y,w,h) => {
        parts.push(part(face,color,{x:cx+side*x,y,z:side*(z+.00012*layer++),
          sx:w,sy:h,ry:side===1 ? 0 : Math.PI}));
      };
    }
    const flag = panel(.252,.018);
    flag(white,0,2.99,.486,.594);
    flag(green,0,2.77,.486,.145);
    // Side-on bus, with a windscreen, window row and two wheels.
    flag(black,0,3.145,.285,.10);
    for (const x of [-.093,-.030,.033,.095]) flag(white,x,3.16,.049,.039);
    for (const x of [-.093,.093]) {
      parts.push(part(disc,black,{x:.252+side*x,y:3.092,z:side*.020,sx:.027,sy:.027,
        ry:side===1 ? 0 : Math.PI}));
    }
    printSign(flag,'BUS STOP',2.969,.013,black);
    // The frame and printed timetable sit within reach under the flag.
    const sheet = panel(0,.066);
    sheet(white,0,1.42,.259,.822);
    sheet(green,0,1.756,.259,.117);
    printSign(sheet,'TIMES',1.756,.0095,white);
    for (let row=0; row<7; row++) {
      const y=1.63-row*.082;
      sheet('#748a7b',-.081,y,.052,.009);
      sheet('#879086',.040,y,.129,.005);
    }
  }
  return mergeParts(parts);
}

function zebra() {
  const parts = [pole('#353a39',0,.12,.092,.073)];
  const stripe = CYL(.054,.054,.279,10,true);
  for (let i=0; i<10; i++) {
    parts.push(part(stripe,i%2 ? white : black,{y:.12+.279*(i+.5)}));
  }
  parts.push(pole(black,2.91,2.985,.078,.054),
    part(globe,'#ffbb30',{y:3.109,sx:.151,sy:.151,sz:.151}));
  return mergeParts(parts);
}

// Shrouds have a short return on the inside, visible against the lens.
const hood = new THREE.LatheGeometry([
  new THREE.Vector2(.116,-.058), new THREE.Vector2(.112,.065),
  new THREE.Vector2(.105,.065), new THREE.Vector2(.107,-.058),
], 12, Math.PI*.36, Math.PI*1.28);

function signal() {
  const parts = [pole('#828986',0,3.20,.064,.055),
    box(black,0,2.70,.15,.303,.87,.16),
    box(white,0,2.70,.22,.378,.94,.025),
    box(black,0,2.70,.237,.347,.906,.018)];
  for (const [i,col] of ['#4c2527','#51402b','#60d684'].entries()) {
    const y=2.966-i*.266;
    parts.push(part(disc,col,{y,z:.248,sx:.094,sy:.094}),
      part(hood,black,{y,z:.286,rx:Math.PI/2}));
  }

  // The far-side pedestrian head faces across the road. Pair a standing red
  // figure with vehicle green for one consistent, static pelican phase.
  const ped = [box(black,0,0,0,.266,.487,.149)];
  for (const y of [.113,-.113]) {
    ped.push(part(disc,'#192020',{y,z:.076,sx:.090,sy:.090}),
      part(hood,black,{y,z:.104,rx:Math.PI/2,sx:.88,sz:.88,sy:.71}));
  }
  const red='#f36654';
  ped.push(part(disc,red,{y:.163,z:.080,sx:.021,sy:.021}),
    box(red,0,.105,.080,.041,.073,.005));
  for (const s of [-1,1]) {
    ped.push(part(BOX,red,{x:s*.031,y:.108,z:.080,sx:.013,sy:.051,sz:.005,rz:s*.15}),
      box(red,s*.013,.059,.080,.017,.035,.005));
  }
  parts.push(mergeParts(ped).rotateY(Math.PI/2).translate(.155,2.52,0));

  // The call button faces the waiting pedestrian on the pavement.
  const call = mergeParts([box('#e3ac39',0,0,0,.158,.285,.112),
    box(black,0,.011,.058,.132,.248,.009),
    box('#c4c6b7',0,.062,.065,.093,.055,.005),
    part(disc,'#c1c8c0',{y:-.052,z:.068,sx:.033,sy:.033})]);
  parts.push(call.rotateY(-Math.PI/2).translate(-.093,1.06,0));
  return mergeParts(parts);
}

function shelter() {
  // The school-side shelter has a black roof, a pale frame and a full-height
  // advertising case at its north end. The clear back lets the hedge show through.
  const frame='#b1b0a2', dark='#303736', roof='#484e4d';
  const parts=[box(frame,0,2.11,0,2.82,.093,.079),
    box(frame,0,.94,.028,2.69,.065,.045), box(frame,0,.22,.026,2.69,.055,.05),
    box('#596c7a',-.25,.48,.17,1.91,.075,.26), box(frame,-.25,.39,.145,1.91,.052,.16)];
  for (const x of [-1.34,0,1.34]) {
    parts.push(box(frame,x,1.12,0,.053,2.24,.059),
      box(dark,x,2.22,.49,.055,.063,1.21));
  }
  for (const x of [-1.05,.55]) parts.push(box(frame,x,.236,.16,.055,.43,.07));
  parts.push(part(BOX,roof,{y:2.31,z:.51,sx:3.43,sy:.093,sz:1.44,rx:-.046}),
    box(dark,0,2.332,1.21,3.43,.13,.064));
  // Glazing markers and the framed notice on the rear panel.
  parts.push(box('#3c4441',-.10,1.59,.038,.53,.84,.044),
    box('#e3dcc3',-.10,1.59,.068,.47,.78,.015),box('#68764d',-.10,1.77,.079,.44,.34,.008));
  for(const y of [1.49,1.43,1.37]) parts.push(box('#899084',-.11,y,.082,.32,.018,.008));
  for(const x of [-1.20,-.94,-.68,.50,.76,1.02]) parts.push(box('#d3d8d1',x,1.29,.012,.085,.023,.008));

  const edgeX=1.34;
  parts.push(box(dark,edgeX,1.12,.51,.14,2.20,1.06),
    box('#525a58',edgeX,.125,.51,.18,.20,1.09));
  // Original two-sided poster graphics are geometry in the furniture batch.
  // The yellow outward-facing page is visible on the walk from the roundabout.
  for(const side of [-1,1]) {
    const screenX=edgeX+side*.077;
    parts.push(box(side===1?'#dbb75d':'#c4cebd',screenX,1.23,.52,.012,1.58,.85),
      box('#536f67',screenX+side*.009,.68,.52,.010,.46,.85),
      part(BOX,'#eadbbb',{x:screenX+side*.013,y:1.50,z:.52,sx:.009,sy:.12,sz:.68,rx:-.17}),
      box('#414f49',screenX+side*.014,1.84,.52,.010,.04,.51));
  }
  // A dark litter bin stands beside the flag at the end of the boarding area.
  parts.push(box('#39413f',-2.19,.45,.04,.43,.88,.41),
    box('#59605b',-2.19,.89,.04,.45,.105,.43),
    box('#202a29',-2.19,.75,.251,.30,.135,.012));
  return mergeParts(parts);
}

function bollard() {
  // Slim moulded body with rounded shoulders and recessed reflective panels.
  const shape=new THREE.Shape();
  shape.moveTo(-.13,.045); shape.lineTo(-.19,.72);
  shape.quadraticCurveTo(-.205,.93,0,.93);
  shape.quadraticCurveTo(.205,.93,.19,.72);
  shape.lineTo(.13,.045); shape.closePath();
  const body=new THREE.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:false,curveSegments:4});
  const disc=CYL(.139,.139,.009,20);
  const arrow=new THREE.Shape();
  arrow.moveTo(.075,.050); arrow.lineTo(.046,.079); arrow.lineTo(-.045,-.012);
  arrow.lineTo(-.045,.040); arrow.lineTo(-.080,.040); arrow.lineTo(-.080,-.076);
  arrow.lineTo(.036,-.076); arrow.lineTo(.036,-.041); arrow.lineTo(-.016,-.041); arrow.closePath();
  const symbol=new THREE.ShapeGeometry(arrow);
  const model=mergeParts([
    part(body,'#e8e5d8',{z:-.04}), part(BOX,'#424344',{y:.055,sx:.29,sy:.11,sz:.18}),
    part(BOX,'#ebbd3d',{y:.36,z:.045,sx:.202,sy:.36,sz:.012}),
    part(disc,'#185299',{y:.717,z:.049,rx:Math.PI/2}),
    part(symbol,'#fffbed',{y:.717,z:.056}),
  ]);
  body.dispose(); disc.dispose(); symbol.dispose();
  return model;
}

const models = {stop, zebra, signal, shelter, bollard};
export function streetFurnitureModel(kind) {
  return models[kind]();
}
