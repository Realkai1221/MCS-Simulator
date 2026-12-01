import * as THREE from 'three';

// An original small print for the July festival. Every mark is painted once
// onto the cloth, so even the lettering and eyelets share its single draw.
function festivalPrint() {
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=256;
  const g=canvas.getContext('2d');
  g.fillStyle='#eae6d9'; g.fillRect(0,0,768,256);
  g.fillStyle='#233751'; g.fillRect(0,0,177,256);

  // A brass fanfare in linework on the blue panel. The strokes sweep from
  // the mouth of the bell into the rising stave.
  g.strokeStyle='#e7decc'; g.lineWidth=2.7;
  for(let i=0;i<5;i++) {
    g.beginPath(); g.moveTo(22,194+i*6);
    g.bezierCurveTo(94,197+i*6,39,136-i*5,101,109-i*7);
    g.bezierCurveTo(133,95-i*9,135,70-i*5,148,53-i*4);
    g.stroke();
  }
  g.fillStyle='#cfab69';
  for(const [x,y] of [[41,163],[78,116],[101,78],[126,43]]) {
    g.beginPath(); g.ellipse(x,y,5,3,-.38,0,Math.PI*2); g.fill();
    g.fillRect(x+3.3,y-19,1.6,19);
  }
  g.fillStyle='#202b38'; g.font='bold 34px Arial, sans-serif';
  g.fillText('OXFORD FESTIVAL OF THE ARTS',193,50,557);

  // Three-colour cut-paper arches, strings and overlapping stage curtains.
  const colours=['#375968','#b16e5e','#526985','#c5a65c','#8e616f','#759286'];
  g.save();
  g.beginPath(); g.rect(194,70,551,125); g.clip();
  const span=551/colours.length;
  for(const [i,colour] of colours.entries()) {
    const x=194+i*span;
    g.fillStyle=colour; g.fillRect(x,70,span+.5,125);
    g.fillStyle=i%2 ? '#526078' : '#be927e';
    g.beginPath(); g.moveTo(x,70); g.lineTo(x+span,70);
    g.quadraticCurveTo(x+span*.66,140,x,165); g.fill();
    g.strokeStyle=i%2 ? '#eacd99' : '#e0bbaa'; g.lineWidth=2;
    for(let j=0;j<4;j++) {
      g.beginPath(); g.moveTo(x+6+j*8,194);
      g.quadraticCurveTo(x+span*.46+j*5,132,x+span-13+j*4,88);
      g.stroke();
    }
  }
  g.restore();
  g.fillStyle='#333d4a'; g.font='bold 22px Arial, sans-serif';
  g.fillText('SUMMER 2026',194,231);
  g.font='17px Arial, sans-serif'; g.textAlign='right';
  g.fillText('MAGDALEN COLLEGE SCHOOL',745,231);
  g.strokeStyle='rgba(72,65,53,.29)'; g.lineWidth=2;
  g.strokeRect(5,5,758,246);
  for(const x of [10,384,758]) for(const y of [10,246]) {
    g.beginPath(); g.fillStyle='#a7a296'; g.arc(x,y,2.6,0,Math.PI*2); g.fill();
    g.beginPath(); g.fillStyle='#4b4b44'; g.arc(x,y,1.3,0,Math.PI*2); g.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=4;
  return texture;
}

export function makeFestivalBanner(a,b) {
  const dx=b[0]-a[0],dz=b[2]-a[2], width=Math.hypot(dx,dz);
  const nx=dz/width,nz=-dx/width;
  const geometry=new THREE.PlaneGeometry(1,1,14,4), pos=geometry.attributes.position;
  const uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++) {
    // The two wall ends run from right to left when seen from The Plain.
    const u=uv.getX(i), v=uv.getY(i), t=.88-.76*u;
    const slack=Math.sin(Math.PI*u);
    const billow=.046+.037*slack*Math.sin(Math.PI*v)+.008*slack*Math.sin(u*24+v*3);
    pos.setXYZ(i,a[0]+dx*t+nx*billow,3.56+2.10*v-.048*slack,a[2]+dz*t+nz*billow);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const map=typeof document==='undefined' ? null : festivalPrint();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({map,color:map?'#ffffff':'#eae6d9'}));
  mesh.name='Oxford Festival of the Arts, summer 2026';
  mesh.receiveShadow=true;
  return mesh;
}
