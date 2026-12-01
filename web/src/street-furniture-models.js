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
  // Open pavement front at +Z. Keep the uprights, lean rail and slim bench
  // along the rear line, with a shallow canopy cantilevered out over them.
  const frame='#424d4b', roof='#737f7a';
  const parts=[box(frame,0,2.11,0,2.82,.093,.079),
    box(frame,0,.84,.045,2.69,.05,.05),
    box('#8f8973',0,.47,.14,2.23,.065,.201)];
  for (const x of [-1.32,1.32]) {
    parts.push(box(frame,x,1.13,0,.074,2.26,.074),
      box(frame,x,2.21,.49,.060,.067,1.12),
      part(BOX,frame,{x,y:2.06,z:.22,sx:.05,sy:.055,sz:.57,rx:-.44}));
  }
  for (const x of [-.80,.80]) parts.push(box(frame,x,.39,.09,.055,.135,.19));
  parts.push(part(BOX,roof,{y:2.306,z:.52,sx:3.30,sy:.069,sz:1.20,rx:-.045}),
    box(frame,0,2.335,1.12,3.30,.087,.050));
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
