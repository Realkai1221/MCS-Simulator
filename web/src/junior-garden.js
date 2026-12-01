// The two lawns beside the historic School House, seen from The Plain.
// Geometry uses world X/Z metres. Source notes are in data/junior-garden.md.
import {Group} from 'three';
import {FlatBuilder,rgb,ringOf} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {makeArt} from './world-art.js';
import {drawJuniorGardenPlanting} from './junior-garden-planting.js';

const streetLawn='w904311977', riverLawn='w904311964';
const bedIds=['w904311973','w904311975','w904311974','w904311976'];
const grassLevel=.034, gravelLevel=.028, soilLevel=.043;

// The outside of the pale gravel follows the street lawn, curves around its
// eastern tip and continues along the school side of the lower lawn. Both
// mapped lawns are laid over this backing, giving the fork a continuous finish.
const gravelExtent=[[-48.68,-25.84],[-35.22,-40.93],[-34.55,-42.08],[-31.45,-40.60],
  [-23.74,-35.93],[-6.63,-23.48],[-4.78,-22.24],[-4.12,-21.31],[-4.35,-20.18],
  [-6.42,-17.66],[-12.84,-11.49],[-16.33,-8.29],[-26.40,1.53],[-31.47,6.69],
  [-32.28,7.31],[-33.66,6.23],[-33.05,5.79],[-15.03,-11.64],[-14.62,-13.08],[-48.79,-23.27]];

// The aerial map ends short of the two street trees. In the April view a
// shallow gravel sweep runs in front of the turf. Lay it out in metres along
// the frontage and back from the first trunk, keeping the sign end open.
function fromFrontage([along,back]) {
  return [3.7-(along+back)*Math.SQRT1_2,-30.5+(back-along)*Math.SQRT1_2];
}
// Open ring of [x,z] pairs for the visually estimated area on the guide map.
export const juniorGardenFrontOutline=soften([[-1.6,.45],[.5,.15],[5.6,.22],[10.2,.52],[14.8,1.02],[18.3,1.92],
  [21.3,3.36],[24.5,5.18],[27.5,7.65],[30.5,11.2],[34.75,18.78],[34.5,19.5],
  [23.4,16.9],[11.5,14.1],[1.2,13.2],[-1.45,12.55],[-2.65,10.35],[-2.85,7.4],
  [-2.2,4.1]].map(fromFrontage),1.65);
const frontTurf=[[-.35,2.28],[1.55,1.93],[4.4,2.04],[8,2.31],[12.55,2.35],[16,2.95],
  [19.5,4.14],[23.7,6.28],[26.7,8.92],[29.8,12.27],[33.5,18.35],[30.8,17.35],
  [23.4,15.8],[12.8,13.65],[6.2,12.8],[2.35,12.25],[.1,11.4],[-.92,9.7],
  [-1.1,7.12],[-.84,4.6]].map(fromFrontage);

// Ease the joins within the mapped polygon instead of rounding the corners
// by a fixed fraction of a long lawn edge. Long sides retain their bearing.
function soften(ring,radius) {
  const points=[];
  for(let i=0;i<ring.length;i++) {
    const a=ring[(i+ring.length-1)%ring.length], b=ring[i], c=ring[(i+1)%ring.length];
    const before=Math.hypot(a[0]-b[0],a[1]-b[1]), after=Math.hypot(c[0]-b[0],c[1]-b[1]);
    if(!before || !after)continue;
    const trim=Math.min(radius,.32*before,.32*after);
    const start=[b[0]+(a[0]-b[0])*trim/before,b[1]+(a[1]-b[1])*trim/before];
    const end=[b[0]+(c[0]-b[0])*trim/after,b[1]+(c[1]-b[1])*trim/after];
    for(let j=0;j<=4;j++) {
      const t=j/4,u=1-t;
      points.push([u*u*start[0]+2*u*t*b[0]+t*t*end[0],u*u*start[1]+2*u*t*b[1]+t*t*end[1]]);
    }
  }
  return points;
}

// Slice the actual bed at stations across its longest edge. This keeps the
// shoots in the diagonal beds, including the curved, tapering end of 976.
function borderFor(ring) {
  let dx,dz,longest=0;
  for(let i=0;i<ring.length;i++) {
    const a=ring[i],b=ring[(i+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length>longest){longest=length; dx=(b[0]-a[0])/length; dz=(b[1]-a[1])/length;}
  }
  if(longest===0)return;
  // Eastward orientation keeps the seeded plant clumps stable across OSM node reordering.
  if(dx<0){dx=-dx; dz=-dz;}
  const uv=ring.map(([x,z])=>[x*dx+z*dz,-x*dz+z*dx]);
  const us=uv.map(p=>p[0]),minimum=Math.min(...us),maximum=Math.max(...us);
  const inset=Math.min(1.25,(maximum-minimum)*.085);
  const first=minimum+inset,last=maximum-inset;
  if(last<=first)return;
  const count=Math.max(2,Math.ceil((last-first)/2));
  const points=[],widths=[];
  for(let j=0;j<=count;j++) {
    const u=first+(last-first)*j/count,cuts=[];
    for(let i=0;i<uv.length;i++) {
      const a=uv[i],b=uv[(i+1)%uv.length];
      if((u<a[0])===(u<b[0]))continue;
      cuts.push(a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]));
    }
    if(cuts.length!==2)continue;
    const v=(cuts[0]+cuts[1])/2;
    points.push([u*dx-v*dz,u*dz+v*dx]);widths.push(Math.abs(cuts[1]-cuts[0]));
  }
  if(points.length<2)return;
  // Tapered ends keep a clear margin around the planting instead of forcing a full row across the tip.
  return {points,width:Math.min(1.95,Math.min(...widths)*.87),kind:'perennial'};
}

// April bulb drifts loosely follow the lawn edges in the street view. The
// gaps between clumps leave green turf visible under the mature trees.
const drifts=[
  [[-34.51,-37.72],[-32.75,-37.08],[-30.78,-36.10],[-29.08,-35.47]],
  [[-23.02,-31.51],[-20.93,-30.08],[-19.45,-29.38],[-17.86,-28.06],[-16.64,-27.40]],
  [[-16.61,-23.81],[-14.78,-23.23],[-13.42,-22.41],[-11.92,-21.99],[-10.82,-21.19]],
  [[-34.63,2.79],[-33.35,1.57],[-32.17,.95],[-30.92,-.47]],
  [[.25,3.18],[1.15,3.54],[2.45,3.84],[3.12,4.25]].map(fromFrontage),
  [[4.75,4.29],[5.95,3.68],[7.35,3.16],[8.85,3.08],[10.10,3.38]].map(fromFrontage),
  [[11.85,4.26],[13.04,4.69],[14.61,4.22],[15.56,3.95]].map(fromFrontage),
  [[17.01,5.11],[18.3,5.68],[19.6,6.63]].map(fromFrontage),
  [[1.6,7.82],[2.07,9.04],[2.65,9.66],[4.09,10.32]].map(fromFrontage),
  [[13.7,11.51],[15.38,12.18],[17.07,12.16],[17.99,12.62]].map(fromFrontage),
];

/** Add once from createWorld. The returned group owns its meshes and season switch. */
export function drawJuniorGarden(scene,data,terrain,quality='high',season='spring') {
  const areas=new Map(data.areas.map(a=>[a.id,a]));
  const north=areas.get(streetLawn),south=areas.get(riverLawn);
  if(!north || !south)return null;
  const group=new Group(); group.name='Junior School Garden';
  const measured=terrain.bounds?terrain:null;
  const lawns=new FlatBuilder(measured,1.75),gravel=new FlatBuilder(measured,1.75),beds=new FlatBuilder(measured,1.2);
  const gravelTint=rgb('#ead5b2'),streetGrass='#88aa59';
  gravel.poly([soften(gravelExtent,1.4)],gravelLevel,gravelTint);
  gravel.poly([juniorGardenFrontOutline],gravelLevel,gravelTint);
  lawns.poly([soften(frontTurf,1.35)],grassLevel,rgb(streetGrass));
  for(const [plot,tint] of [[north,streetGrass],[south,'#89ac67']]) {
    const [outside,...holes]=plot.r.map(ringOf);
    lawns.poly([soften(outside,1.05),...holes],grassLevel,rgb(tint));
  }
  // Quiet mowing bands cross both lawns in the same direction. Per-vertex
  // colour lets the grass shader add fine blades without an extra draw call.
  for(let i=0;i<lawns.p.length;i+=3) {
    const x=lawns.p[i],z=lawns.p[i+2];
    const light=1+.046*Math.sin((x*.46+z*.888)*.98)+.018*Math.sin(x*.64-z*.31);
    for(let c=0;c<3;c++)lawns.c[i+c]*=light;
  }

  const borders=[];
  for(const id of bedIds) {
    const bed=areas.get(id);
    if(!bed)continue;
    const ring=ringOf(bed.r[0]);
    beds.poly([soften(ring,.37)],soilLevel,rgb('#736046'));
    const border=borderFor(ring);
    if(border)borders.push(border);
  }
  for(const [builder,style,name,order] of [[gravel,'path','Curved gravel walks',-97.94],
    [lawns,'grass','Tended lawns',-97.92],[beds,'path','Perennial beds',-97.90]]) {
    const mesh=builder.mesh(groundMaterial(style),order);
    mesh.name=name; mesh.frustumCulled=true; group.add(mesh);
  }
  const leaves=new Group(),flowers=new Group();
  leaves.name='Border foliage';flowers.name='Spring bulbs';
  const leafArt=makeArt(leaves),bloomArt=makeArt(flowers);
  drawJuniorGardenPlanting(leafArt,{height:(x,z)=>terrain.height(x,z)+soilLevel},borders,quality,bloomArt);
  const lawnBulbs=drifts.map(points=>({points,width:.85,kind:'bulbs'}));
  drawJuniorGardenPlanting(leafArt,{height:(x,z)=>terrain.height(x,z)+grassLevel},lawnBulbs,quality,bloomArt);
  leafArt.finish();bloomArt.finish();group.add(leaves,flowers);
  group.userData.setSeason=key=>{ flowers.visible=key==='spring'; };
  group.userData.setSeason(season);
  scene.add(group);
  return group;
}
