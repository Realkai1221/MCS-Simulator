// Existing hardscape and four cycle shelters at Quinn and the Music School,
// traced from 2308-PD-0020 and registered to the buildings and Milham Ford.
import * as THREE from 'three';
import {FlatBuilder,rgb} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {rackFrame,drawCycleStand,drawParkedSchoolBikes} from './school-cycle-furniture.js';

const quinn='w130878971',music='w940696211';

// The court-side walk widens in the recess between the two buildings. Its
// outer edge follows the mapped end of Milham Ford; the last stretch alongside
// Music continues the grey walk shown on the school's 2019 site illustration.
const walk=[
  [81.90,133.90],[86.40,132.30],[80.60,135.50],[88.90,150.30],
  [94.70,147.10],[95.985,149.39],[91.70,151.90],[98.90,164.40],
  [95.21,166.57],[79.40,139.70],[77.82,136.92],
];

function courtFlagsMaterial() {
  const material=groundMaterial('path'),base=material.onBeforeCompile;
  material.customProgramCacheKey=()=>'quinn-courtside-flags';
  material.onBeforeCompile=function(shader,renderer) {
    base.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
      vec2 local=groundMetres-vec2(80.6,135.5);
      vec2 tile=vec2(dot(local,vec2(.4892,.8722))/.88,dot(local,vec2(-.8722,.4892))/.59);
      tile.x+=.5*mod(floor(tile.y),2.);
      vec2 edge=min(fract(tile),1.-fract(tile));
      vec2 aa=min(fwidth(tile),vec2(.16));
      vec2 joint=1.-smoothstep(vec2(.003),vec2(.013)+aa,edge);
      float close=1.-smoothstep(.025,.18,max(fwidth(groundMetres.x),fwidth(groundMetres.y)));
      float slab=groundHash(floor(tile))-.5;
      diffuseColor.rgb*=1.+.095*slab-.24*max(joint.x,joint.y)*close;`);
  };
  return material;
}

function drawGround(group,terrain,frame) {
  const grade=terrain.bounds?terrain:null;
  const flags=new FlatBuilder(grade,1.1),details=new FlatBuilder(grade,.8);
  const at=(u,v)=>frame.plan(u,v);
  // PD-0020 marks grass between the road hedge and the long street eave.
  // Leave the narrow wall margin hard. The south end tucks under the existing
  // tree bed, whose own leaf litter and grasses draw above this base.
  const lawn=new FlatBuilder(grade,1.3);
  const verge=[[.05,-.88],[25.86,-.88],[29.13,-.41],[40.28,-.43],
    [41.58,-2.35],[42.28,-7.69],[14.30,-7.02],[.05,-6.58]];
  lawn.poly([verge.map(([u,v])=>at(u,v))],.052,rgb('#839663'));
  const grass=lawn.mesh(groundMaterial('grass'),-78.2);
  grass.name='Music and Quinn building-side lawn';group.add(grass);
  flags.poly([walk],.055,rgb('#a59f91'));
  flags.poly([[[.05,-.88],[25.86,-.88],[29.13,-.41],[40.28,-.43],[40.27,.45],
    [29.13,.47],[25.84,-.012],[14.32,.035],[10.88,.04],[.05,-.014]].map(([u,v])=>at(u,v))],
    .055,rgb('#a6a294'));
  const floor=flags.mesh(courtFlagsMaterial(),-76);
  floor.name='Quinn and Music court walk';group.add(floor);

  // A narrow concrete strip bends across the tarmac between the two groups
  // of cycle racks. The adjoining tarmac already belongs to the schoolyard.
  details.ribbon([at(-3.47,.85),at(-3.49,8.42),at(-4.42,11.71)],.32,.055,rgb('#afa99b'));
  function panel(u0,v0,u1,v1,y,colour) {
    details.poly([[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)]],y,rgb(colour));
  }
  // Exposed castings visible in the photograph and on the survey. Only the
  // frames and surface ribs are drawn. Both the lids and the band are flush.
  for(const [u,v] of [[-6.91,10.08],[6.97,17.49],[23.91,18.14]]) {
    panel(u-.27,v-.21,u+.27,v+.21,.060,'#656661');
    panel(u-.234,v-.176,u+.234,v+.176,.061,'#828175');
    for(let i=-2;i<=2;i++) {
      details.ribbon([at(u+i*.074-.023,v-.125),at(u+i*.074+.023,v+.125)],.017,.064,rgb('#606660'),false);
    }
  }
  // PD-0020 labels a small ramp directly under the north end of the Music
  // wall. Its height profile is unresolved, so the game retains terrain grade.
  const p=[91.7,151.9], dx=7.2/Math.hypot(7.2,12.5), dz=12.5/Math.hypot(7.2,12.5);
  const foot=(s,n)=>[p[0]+s*dx-n*dz,p[1]+s*dz+n*dx];
  details.poly([[[.06,.02],[1.88,.02],[1.88,.92],[.56,.92],[.06,.48]].map(([s,n])=>foot(s,n))],.060,rgb('#b7b0a1'));
  details.ribbon([foot(.56,.90),foot(1.87,.90)],.034,.063,rgb('#969488'),false);
  const finish=details.mesh(groundMaterial('path'),-75);
  finish.name='Quinn forecourt and Music threshold';group.add(finish);
}

// Section across the weather side of a shelter in metres. The lower sheet
// draws light through to the wheels; the rolled clear crown has four steel ribs.
const arch=[[-1.04,.32],[-1.04,.84],[-.97,1.22],[-.82,1.57],[-.60,1.87],
  [-.32,2.08],[0,2.21],[.32,2.25],[.66,2.22],[1.03,2.12]];
const pairs=[[-11.42,1],[-7.92,-1],[-5.55,1],[-2.05,-1]];
const frameColour='#46504f', sheetEdge='#768382';

function drawQuinnShelters(group,art,frame) {
  const sheet=[],obstacles=[],placements=[];
  const first=.86,last=8.38;
  const bicycleRows=[[1,3,6,8],[2,5,7],[1,4,6,9],[2,4,5,8]];
  const finishes=['#6c7883','#8f5148','#526858','#a49987','#5d6074'];
  for(const [index,[u,dir]] of pairs.entries()) {
    const base=frame.floor(u,(first+last)/2);
    const at=(across,v,h)=>frame.point(u+dir*across,v,base+h);
    const foot=(across,v)=>frame.point(u+dir*across,v,frame.floor(u+dir*across,v));
    const back=u-dir*1.04;
    obstacles.push(frame.footprint(back-.025,first-.025,back+.025,last+.025));
    for(let i=1;i<arch.length;i++) {
      const [q,h]=arch[i-1],[r,k]=arch[i];
      const a=at(q,first,h),b=at(r,first,k),c=at(r,last,k),d=at(q,last,h);
      sheet.push(...a,...b,...c,...a,...c,...d);
    }
    for(let bay=0;bay<=3;bay++) {
      const v=first+(last-first)*bay/3;
      art.beam(foot(-1.04,v),at(-1.04,v,.32),.045,.05,frameColour);
      for(let i=1;i<arch.length;i++) {
        const [a,h]=arch[i-1],[b,k]=arch[i];
        art.beam(at(a,v,h),at(b,v,k),.043,.05,frameColour);
      }
      if(bay===0 || bay===3) {
        art.beam(foot(1.03,v),at(1.03,v,2.12),.055,.055,frameColour);
        art.beam(at(1.03,v,1.74),at(.65,v,2.20),.032,.034,frameColour);
        const post=u+dir*1.03;
        obstacles.push(frame.footprint(post-.03,v-.03,post+.03,v+.03));
      }
    }
    for(const [q,h] of [arch[0],arch[2],arch[7],arch[9]]) {
      art.beam(at(q,first,h),at(q,last,h),.034,.038,sheetEdge);
    }
    // Ten stands per surveyed row. A few are occupied, with open spaces
    // breaking up the silhouette of the wheels beneath the sheet.
    for(let j=0;j<10;j++) {
      const v=first+.36+j*(last-first-.72)/9;
      obstacles.push(drawCycleStand(art,frame,u,v));
      if(bicycleRows[index].includes(j)) {
        placements.push([frame,u+dir*.04,v+.13,dir,finishes[(index*2+j)%finishes.length]]);
      }
    }
  }

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(sheet,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const roofs=new THREE.Mesh(geometry,new THREE.MeshPhongMaterial({
    color:0xc5d0cb,transparent:true,opacity:.34,shininess:45,specular:0x809493,
    side:THREE.DoubleSide,depthWrite:false,forceSinglePass:true,
  }));
  roofs.name='Quinn cycle shelter roofs';group.add(roofs);
  obstacles.push(...drawParkedSchoolBikes(group,art,placements,'Bicycles at the Quinn gables'));
  return obstacles;
}

export function drawMusicSchoolGrounds(scene,art,data,terrain) {
  if(![quinn,music].every(id=>data.buildings?.some(b=>b.id===id)))return [];
  const group=new THREE.Group();group.name='Music School and Quinn grounds';scene.add(group);
  const frame=rackFrame(92.2,121.8,12.7,22.5,terrain);
  drawGround(group,terrain,frame);
  return drawQuinnShelters(group,art,frame);
}
