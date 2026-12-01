// The two public street signs seen beside the school gardens on northern Iffley Road.
import * as THREE from 'three';
import {ringOf} from './geom.js';
import {streetRoute} from './roadscape.js';

function signPaint() {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#353a36'; ctx.fillRect(0,0,512,512);
  const box=(x,y,w,h,colour)=>{
    ctx.fillStyle=colour;
    ctx.fillRect(x,y,w,h);
  };
  const label=(content,x,y,size,colour,maxWidth)=>{
    ctx.fillStyle=colour; ctx.font='bold '+size+'px Arial, sans-serif';
    ctx.fillText(content,x,y,maxWidth);
  };
  // One painted atlas serves both faces. A thin dark return and the two
  // black fixing caps on the street plate remain visible at walking height.
  box(5,5,224,479,'#414441'); box(8,8,218,473,'#ebece4');
  ctx.textAlign='center';
  label('THE PLAIN',117,47,35,'#27302d',197);
  box(9,59,216,6,'#393e3b');
  box(22,78,57,64,'#315eaa'); label('P',50,130,55,'#fffdf5',48);
  label('Central',152,109,32,'#29312e',126); label('area',152,140,31,'#29312e',123);
  box(15,155,205,116,'#8d5134');
  ctx.strokeStyle='#f6eee0'; ctx.lineWidth=3; ctx.lineJoin='round';
  // A theatre mask and a pediment are drawn specifically for the game.
  ctx.beginPath(); ctx.moveTo(29,172); ctx.quadraticCurveTo(47,178,61,169);
  ctx.quadraticCurveTo(62,192,49,201); ctx.quadraticCurveTo(32,199,29,172); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(35,182); ctx.lineTo(41,184); ctx.moveTo(49,184); ctx.lineTo(55,181);
  ctx.moveTo(40,191); ctx.quadraticCurveTo(46,197,52,190); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(27,228); ctx.lineTo(45,214); ctx.lineTo(64,228);
  ctx.closePath(); ctx.stroke(); box(29,249,33,3,'#f6eee0');
  for(const x of [31,40,49,58]) box(x,230,3,17,'#f6eee0');
  ctx.textAlign='left';
  label('Sheldonian',72,195,25,'#fff7e9',138); label('Pitt Rivers',72,248,25,'#fff7e9',138);
  ctx.strokeStyle='#202724'; ctx.lineWidth=16; ctx.lineCap='butt';
  ctx.beginPath(); ctx.arc(118,371,45,.30*Math.PI,2.13*Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(118,419); ctx.lineTo(118,468);
  ctx.moveTo(110,326); ctx.lineTo(99,287); ctx.moveTo(73,371); ctx.lineTo(55,371);
  ctx.moveTo(155,398); ctx.lineTo(179,414); ctx.stroke();

  box(242,389,266,67,'#a69f8c'); box(244,391,262,63,'#242b2a');
  ctx.textAlign='center';
  ctx.fillStyle='#ece8db'; ctx.font='bold 36px Georgia, serif'; ctx.fillText('IFFLEY ROAD',375,435,232);
  for(const x of [250,499]) {
    ctx.fillStyle='#a49e8f'; ctx.beginPath(); ctx.arc(x,423,1.6,0,Math.PI*2); ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  return map;
}

export function drawIffleyStreetSigns(scene,art,data,terrain) {
  const way=data.roads.find(r=>r.id==='w1154991959');
  if(!way) return [];
  const walk=streetRoute(ringOf(way.p));
  if(!walk || walk.length<68) return [];
  const vertices=[],coords=[];
  function panel([x,z],height,yaw,width,tall,uv) {
    const y=terrain.height(x,z)+height;
    const co=Math.cos(yaw),si=Math.sin(yaw),depth=.041;
    const normal=[si,co];
    art.box(x,y,z,width,tall,depth,'#7c817b',[0,yaw,0]);
    const plane=(u,v)=>[x+co*u+normal[0]*(depth/2+.003),y+v,z-si*u+normal[1]*(depth/2+.003)];
    const [l,t,r,b]=uv;
    const corners=[[-.5,-.5,l,b],[.5,-.5,r,b],[.5,.5,r,t],[-.5,.5,l,t]];
    for(const i of [0,1,2,0,2,3]) {
      const [u,v,px,py]=corners[i];
      vertices.push(...plane(width*u,tall*v)); coords.push(px/512,1-py/512);
    }
    return {x,z,y};
  }
  // The tall board faces vehicles travelling towards The Plain. Its post
  // stands at the back of the footway beside the hedge.
  const yaw=.59;
  const {x,z,y}=panel(walk.at(66.15,-1.08),2.96,yaw,1.02,1.98,[5,5,229,484]);
  const poleX=x-.055*Math.sin(yaw),poleZ=z-.055*Math.cos(yaw);
  art.box(poleX,y-1.10,poleZ,.085,3.85,.073,'#6e7166',[0,yaw,0]);
  for(const h of [-.63,.58])
    art.box(poleX-.011*Math.sin(yaw),y+h,poleZ-.011*Math.cos(yaw),.92,.05,.038,'#9da29b',[0,yaw,0]);
  // The enamel road name reads across the face of the low garden wall.
  panel([52.85,45.095],.415,2.095,1.13,.275,[242,389,508,456]);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(coords,2));
  g.computeVertexNormals(); g.computeBoundingSphere();
  const map=typeof document==='undefined'?null:signPaint();
  const mat=new THREE.MeshLambertMaterial({map,color:map?'#ffffff':'#c9ccbf'});
  const signs=new THREE.Mesh(g,mat);
  signs.name='The Plain direction sign and Iffley Road nameplate';
  signs.receiveShadow=true; scene.add(signs);
  return [[[[-.06,-.06],[.06,-.06],[.06,.06],[-.06,.06]].map(([u,v])=>[poleX+u,poleZ+v])]];
}
