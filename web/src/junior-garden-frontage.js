import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {drawJuniorGardenTrees} from './junior-garden-trees.js';

// Game-space composition looking southwest from The Plain. The back tree
// grows in the mapped triangular lawn, short of the thin flower border.
const trees=[
  {x:3.7,z:-30.5,height:13.8,radius:4.4,yaw:-.76},
  {x:.3,z:-33.9,height:15.5,radius:4.9,yaw:2.07},
  {x:-25.4,z:-29.4,height:10.9,radius:4.7,yaw:-.62},
];
const signX=7.3, signZ=-26.9, width=1.48, height=.72;
const yaw=Math.atan2(.70,-.71), rightX=Math.cos(yaw), rightZ=-Math.sin(yaw);
const outwardX=-rightZ, outwardZ=rightX;
const signColour='#192b29', metal='#384038', sandstone='#938975';

// Shared by the solid board and the painted pinstripe around its curved head.
function outline(path) {
  const half=width/2;
  path.moveTo(-half,0); path.lineTo(half,0); path.lineTo(half,.78*height);
  path.bezierCurveTo(.59*half,.78*height,.43*half,height,0,height);
  path.bezierCurveTo(-.43*half,height,-.59*half,.78*height,-half,.78*height);
  path.closePath();
}

function nameboardTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=384;
  const ctx=canvas.getContext('2d');
  const enamel=ctx.createLinearGradient(0,0,0,384);
  enamel.addColorStop(0,'#243634'); enamel.addColorStop(1,'#112421');
  ctx.fillStyle=enamel; ctx.fillRect(0,0,768,384);
  ctx.save();
  ctx.translate(384,378); ctx.scale(754/width,-370/height);
  ctx.lineWidth=.010; ctx.strokeStyle='#c4a366';
  ctx.beginPath(); outline(ctx); ctx.stroke();
  ctx.restore();

  // A small original lily device, drawn for the game in cream and dark red.
  ctx.fillStyle='#6f3f37'; ctx.strokeStyle='#e2cb91'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.moveTo(354,27); ctx.lineTo(414,27); ctx.lineTo(411,53);
  ctx.quadraticCurveTo(408,75,384,84); ctx.quadraticCurveTo(360,75,357,53);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#f0dca9';
  ctx.beginPath(); ctx.moveTo(384,32); ctx.quadraticCurveTo(373,45,384,59);
  ctx.quadraticCurveTo(394,45,384,32); ctx.fill();
  for(const sign of [-1,1]) {
    ctx.beginPath(); ctx.moveTo(384+sign*17,44);
    ctx.quadraticCurveTo(384+sign*16,58,384+sign*2,61);
    ctx.quadraticCurveTo(384+sign*5,48,384+sign*17,44); ctx.fill();
  }
  ctx.fillRect(382,53,4,18); ctx.fillRect(374,60,20,3);
  ctx.textAlign='center'; ctx.fillStyle='#f2d99a';
  ctx.font='bold 73px Georgia, serif';
  ctx.fillText('MAGDALEN',384,169,659);
  ctx.fillText('COLLEGE SCHOOL',384,248,698);
  ctx.fillStyle='#e4c787'; ctx.font='bold 47px Georgia, serif';
  ctx.fillText('JUNIOR SCHOOL',384,325,586);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4; map.needsUpdate=true;
  return map;
}

export function drawJuniorGardenFrontage(scene,data,terrain,{quality='high',season='summer'}={}) {
  if(!data.areas?.some(a=>a.id==='w904311977') ||
     !data.buildings?.some(b=>b.id==='w130878031')) return null;
  const group=new THREE.Group();
  group.name='Junior School garden frontage';
  const parts=[], paint=new THREE.Color();
  function add(geometry,colour,x,y,z,angle=yaw) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    g.rotateY(angle); g.translate(x,y,z);
    const colors=new Float32Array(g.attributes.position.count*3);
    paint.set(colour);
    for(let i=0;i<colors.length;i+=3) paint.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3)); parts.push(g);
  }
  const station=(x,z,d,out=0)=>[x+d*rightX+out*outwardX,z+d*rightZ+out*outwardZ];
  const base=terrain.height(signX,signZ)+1.30;
  const shape=new THREE.Shape(); outline(shape);
  const panel=new THREE.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:false,curveSegments:12});
  add(panel,signColour,signX,base,signZ);
  for(const d of [-.52,.52]) {
    const [x,z]=station(signX,signZ,d,-.03), foot=terrain.height(x,z)-.12, top=base+.50;
    add(new THREE.BoxGeometry(.079,top-foot,.075),metal,x,(foot+top)/2,z);
  }
  const face=new THREE.ShapeGeometry(shape,12);
  const uv=face.attributes.uv, pos=face.attributes.position;
  for(let i=0;i<uv.count;i++) uv.setXY(i,pos.getX(i)/width+.5,pos.getY(i)/height);
  // Server-side movement tests build a scene without a canvas. In the game
  // the sign is painted synchronously and the lettering works offline.
  const map=typeof document!=='undefined' ? nameboardTexture() : null;
  const faceMaterial=new THREE.MeshLambertMaterial({map,color:map?'#ffffff':signColour});
  const sign=new THREE.Mesh(face,faceMaterial);
  sign.name='Magdalen College School / Junior School';
  sign.position.set(signX+outwardX*.077,base,signZ+outwardZ*.077);
  sign.rotation.y=yaw;
  group.add(sign);

  // Three short ornamental garden bays. The slender iron and coping follow
  // the slope. They are independent of the game's map barriers and movement.
  const railX=1.85,railZ=-33.21, bay=1.88, count=3;
  const railPoint=(u,h)=>{
    const [x,z]=station(railX,railZ,u);
    return new THREE.Vector3(x,terrain.height(x,z)+h,z);
  };
  function rail(u,v,h,w,t,colour) {
    const a=railPoint(u,h), b=railPoint(v,h), delta=b.clone().sub(a);
    const beam=new THREE.BoxGeometry(w,t,delta.length());
    beam.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),delta.normalize()));
    const mid=a.add(b).multiplyScalar(.5);
    add(beam,colour,mid.x,mid.y,mid.z,0);
  }
  for(let i=0;i<count;i++) {
    const u=(i-count/2)*bay, v=u+bay;
    rail(u+.009,v-.009,.066,.25,.16,sandstone);
    rail(u+.009,v-.009,.151,.28,.055,'#a59f8d');
    for(const h of [.26,1.04]) rail(u,v,h,.032,.042,metal);
    for(let j=0;j<=9;j++) {
      if(i && !j) continue;
      const pier=j===0 || j===9, x=u+bay*j/9;
      const height=pier?1.16:1.075, size=pier?.046:.021;
      const at=railPoint(x,(height+.16)/2);
      add(new THREE.BoxGeometry(size,height-.16,size),metal,at.x,at.y,at.z);
      if(pier) {
        const cap=railPoint(x,height+.025);
        add(new THREE.OctahedronGeometry(.053),metal,cap.x,cap.y,cap.z);
      }
    }
  }
  const structure=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshLambertMaterial({vertexColors:true}));
  structure.name='Junior School nameboard frame and garden edging';
  structure.castShadow=true; structure.receiveShadow=true; group.add(structure);
  const foliage=drawJuniorGardenTrees(group,trees,terrain,quality,season);
  scene.add(group);
  return {group,setSeason:foliage.setSeason};
}
