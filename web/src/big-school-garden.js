// Big School's Iffley Road garden. Plan coordinates are world [x,z] metres.
// The original garden survey, street references and handoff are in data/big-school-garden.md.
import {Group} from 'three';
import {FlatBuilder,pointInRing,rgb,ringOf} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {makeArt,seededRandom} from './world-art.js';
import {streetRoute} from './roadscape.js';
import {drawBigSchoolArtCases} from './big-school-art-cases.js';
import {drawBigSchoolGardenPlants} from './big-school-garden-plants.js';

// PD-0020 shows the long angular island, two rounded shrubs and the strip
// of grass bending past its streetward edge. The northern taper meets the
// existing garden under the deciduous trees towards The Plain.
const island=[[40.36,31.10],[42.55,32.61],[45.62,37.79],[44.36,44.01],[40.69,43.00],
  [42.07,37.24],[42.96,37.29],[43.29,35.97],[42.52,35.93],[42.84,34.53],
  [41.85,33.00],[41.10,33.44],[39.12,31.69]];
const frontBed=[[41.76,27.31],[51.86,43.97],[49.63,45.11],[45.27,44.24],
  [46.89,37.45],[40.88,27.84]];
const turf=[[30.70,29.80],[30.80,22.70],[34.80,20.70],[39.50,21.80],[40.65,26.45],[40.88,27.84],
  [46.89,37.45],[45.27,44.24],[49.63,45.11],[51.86,43.97],[55.65,50.28],
  [52.40,52.20],[51.40,52.80],[50.15,53.55],[49.40,54.19],[48.2,54.80],[44.10,56.95],
  [36.02,52.85],[39.21,40.45],[39.84,35.36],[32.77,30.21],[31.38,30.85]];
const turfRibbon=[[40.88,27.84],[46.84,37.44],[45.24,44.26],[44.36,44.01],
  [45.62,37.79],[42.55,32.61],[40.36,31.10],[40.73,30.37],[38.73,29.17]];
const southeastBed=[[47.08,46.37],[49.07,45.67],[52.88,51.93],[51.40,52.80],[50.15,53.55],
  [47.56,49.20],[46.98,48.6],[43.26,47.73],[42.85,47.38]];
const wallBorder=[[32.68,30.03],[39.82,35.36],[40.05,34.70],[39.57,33.98],
  [35.7,30.62],[34.35,29.92],[33.16,29.68]];

// Fit the survey to the simulator's slightly offset pavement. In the narrow
// gap between the mapped beds and the back of the plinth the street photograph
// shows exposed mulch and foliage, especially under the overhanging trees.
function pavementBorder(route) {
  const stations=[[13.90,1.88],[16.4,3.32],[20.6,3.58],[24.2,3.00],
    [28.5,4.12],[32.4,4.15],[36.7,3.86],[39.7,3.26],[43.3,2.77],[44.4,1.86]];
  const front=stations.map(([u])=>route.at(u,-1.62));
  return [...front,...stations.reverse().map(([u,v])=>route.at(u,-v))];
}

// Corner pairs register the walk to the adjoining Science paving footprint.
// The last pair is the transverse seam between the two finishes.
const pathSections=[
  [[42.088798,48.540409],[41.817353,49.529155]],
  [[47.590933,49.944339],[46.529420,50.465866]],
  [[49.828881,53.813769],[48.807421,54.404547]],
];
function gardenWalk(flags) {
  const mix=(p,q,t)=>[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])];
  const colours=['#b0ad9f','#aba99b','#b2ada0','#aaa79b'];
  for(let i=1;i<pathSections.length;i++) {
    const [a,b]=pathSections[i-1],[c,d]=pathSections[i];
    flags.poly([[a,c,d,b]],.091,rgb('#8b8678'));
    const length=(Math.hypot(c[0]-a[0],c[1]-a[1])+Math.hypot(d[0]-b[0],d[1]-b[1]))/2;
    const count=Math.max(1,Math.round(length/.73)), gap=.012/length;
    for(let j=0;j<count;j++) {
      const start=j/count+gap,end=(j+1)/count-gap;
      flags.poly([[mix(a,c,start),mix(a,c,end),mix(b,d,end),mix(b,d,start)]],.096,rgb(colours[(i+j)%4]));
    }
  }
}

// The shared roadside planting supplies the open ironwork. Four low courses
// of dark brick carry it at the back of the footway, capped by a weathered sill.
function wallBase(art,route,terrain) {
  const point=(u,depth,h)=>{
    const [x,z]=route.at(u,-depth);return [x,terrain.height(x,z)+h,z];
  };
  const start=14,end=34.4,back=1.64,front=1.31;
  const count=Math.round((end-start)/.74);
  const paint=(a,b,side,low,high,tint,mat)=>art.surface([
    point(a,side,low),point(b,side,low),point(b,side,high),point(a,side,high),
  ],tint,mat);
  for(let i=0;i<count;i++) {
    const a=start+i*(end-start)/count,b=start+(i+1)*(end-start)/count;
    paint(a,b,front,-.03,.265,'#525049','brick');
    paint(b,a,back,-.03,.265,'#57554e','brick');
    const f=front-.025,v=back+.025;
    const tint=['#67655a','#726f63','#67665e','#736e60','#6c695e'][i%5];
    paint(a,b,f,.261,.314,tint);
    paint(b,a,v,.261,.314,tint);
    art.surface([point(a,f,.314),point(b,f,.314),point(b,v,.314),point(a,v,.314)],'#68655c');
    art.surface([point(a+.009,f,.316),point(b-.009,f,.316),point(b-.009,v,.316),point(a+.009,v,.316)],tint);
  }
  for(const u of [start,end]) {
    art.surface([point(u,front,-.03),point(u,back,-.03),point(u,back,.315),point(u,front,.315)],'#55524c','brick');
  }
}

function gardenPlants(route) {
  const plants=[
    {kind:'conifer',x:37.6,z:30.78,radius:1.50,height:4.55},
    {kind:'column',x:42.29,z:40.57,radius:.49,height:2.45},
    {kind:'silver',x:41.85,z:42.3,radius:.71,height:.79},
  ];
  const random=seededRandom(452116);
  function drift(kind,points,radius,height,spacing) {
    let station=0;
    for(let i=1;i<points.length;i++) {
      const [x,z]=points[i-1],[bx,bz]=points[i],dx=bx-x,dz=bz-z,len=Math.hypot(dx,dz);
      while(station<len) {
        const size=.79+.34*random(),side=(random()-.5)*.33;
        plants.push({kind,x:x+(dx*station-dz*side)/len,z:z+(dz*station+dx*side)/len,
          radius:radius*size,height:height*(.90+.23*random())});
        station+=spacing*(.84+.35*random());
      }
      station-=len;
    }
  }
  // A continuous low silver border and irregular cream flowerheads in front
  // of the existing shrubs. Dark soil remains visible between the drifts.
  const along=(s,v)=>route.at(s,-v);
  for(const [s,v,radius,height] of [[15.9,3.2,.58,.72],[18.2,3.5,.77,.86],
    [23.2,3.66,.83,.81],[26.4,3.88,.65,.72],[31.7,4.05,.82,1.0],
    [35.1,4.12,.73,.82],[37.8,3.72,.74,.81],[40.6,3.34,.58,.66]]) {
    const [x,z]=along(s,v);
    plants.push({kind:'shrub',x,z,radius,height});
  }
  drift('silver',[along(16,2.34),along(21,2.44),along(25.9,2.36)],.53,.48,.78);
  drift('cream',[along(18.6,2.11),along(21.1,2.29),along(23.8,2.03)],.40,.60,.83);
  drift('cream',[along(25.2,2.04),along(27.7,2.44),along(29.4,2.34)],.44,.63,.79);
  drift('silver',[[40.40,31.59],[42.1,32.63],[44.95,37.85],[44.57,40.46]],.48,.44,.84);
  drift('cream',[[44.3,36.91],[44.63,38.24],[44.05,40.20]],.40,.59,.90);
  return plants;
}

/** Original exterior scenery beside Big School. Call once from createWorld. */
export function drawBigSchoolGarden(scene,data,terrain,{quality='high',season='summer'}={}) {
  const hall=data.buildings?.find(b=>b.id==='w130878465');
  const sidewalk=data.roads?.find(r=>r.id==='w1154991959');
  if(!hall || !sidewalk)return null;
  const route=streetRoute(ringOf(sidewalk.p));
  if(!route || route.length<46)return null;
  const group=new Group();group.name='Big School Iffley Road garden';
  const measured=terrain.bounds?terrain:null;
  const grass=new FlatBuilder(measured,1.45),soil=new FlatBuilder(measured,1.4),flags=new FlatBuilder(measured,.9);
  const plantBeds=[island,frontBed,southeastBed,wallBorder,pavementBorder(route)];
  grass.poly([turf],.058,rgb('#7d955e'));
  grass.poly([turfRibbon],.081,rgb('#85985f'));
  for(const bed of plantBeds)soil.poly([bed],.085,rgb('#645443'));
  gardenWalk(flags);
  for(const [builder,style,name,order] of [[grass,'grass','Hall lawn',-67.5],
    [soil,'path','Hall ornamental beds',-65.8],[flags,'path','Hall garden path',-65.6]]) {
    const mesh=builder.mesh(groundMaterial(style),order);mesh.name=name;mesh.frustumCulled=true;group.add(mesh);
  }

  const art=makeArt(group), flowerGroup=new Group(), blooms=makeArt(flowerGroup);
  flowerGroup.name='Hall cream flowers';
  wallBase(art,route,terrain);
  drawBigSchoolArtCases(art,route,terrain);
  const plants=gardenPlants(route);
  drawBigSchoolGardenPlants(art,{height:(x,z)=>terrain.height(x,z)+.087},plants,quality,blooms);
  // Bark pieces and the papery leaves trapped underneath the plants.
  const random=seededRandom(196605);
  for(const bed of plantBeds) {
    const xx=bed.map(p=>p[0]),zz=bed.map(p=>p[1]);
    const minX=Math.min(...xx),minZ=Math.min(...zz),w=Math.max(...xx)-minX,d=Math.max(...zz)-minZ;
    for(let i=0;i<w*d*(quality==='low'?.8:2.3);i++) {
      const x=minX+random()*w,z=minZ+random()*d;
      if(!pointInRing(x,z,bed))continue;
      const y=terrain.height(x,z)+.103,a=random()*Math.PI,dx=Math.cos(a),dz=Math.sin(a),r=.025+.040*random();
      const tip=(u,v,h)=>[x+r*(u*dx-v*dz),y+h,z+r*(u*dz+v*dx)];
      art.surface([tip(-1,0,0),tip(0,.43,.011),tip(1,0,0),tip(0,-.37,.004)],
        ['#826746','#897b5e','#534b3b','#9a8861'][i%4]);
    }
  }
  art.finish();blooms.finish();group.add(flowerGroup);scene.add(group);
  const setSeason=key=>{flowerGroup.visible=key==='summer';};
  setSeason(season);
  return {group,setSeason};
}
