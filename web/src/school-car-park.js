import * as THREE from 'three';
import {FlatBuilder, rgb, ringOf} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {parkingApron, parkingLayout, parkingVerge, parkedVehicles, schoolParkingId} from './parking-layout.js';
import {drawParkedVehicles, parkingObstacles} from './parked-vehicles.js';
import {addInnerSchoolyard} from './inner-schoolyard.js';

const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const hump={x:-9.8,z:155.1,dx:.49,dz:.872};
const onHump=(across,along)=>[hump.x+hump.dx*along-hump.dz*across,
  hump.z+hump.dz*along+hump.dx*across];

// The statement describes a speed hump and one-way arrows. The section,
// surfacing and arrow positions are representative of the photographed quad.
export function entranceRise(x,z) {
  const dx=x-hump.x,dz=z-hump.z;
  if(Math.abs(dx)>3.6 || Math.abs(dz)>3.6) return 0;
  const along=Math.abs(dx*hump.dx+dz*hump.dz);
  const across=Math.abs(-dx*hump.dz+dz*hump.dx);
  if(along>=.85 || across>=2.7) return 0;
  return .095*(1+Math.cos(Math.PI*along/.85))/2*Math.min(1,(2.7-across)/.45);
}

function arrow(builder,x,z,yaw) {
  const points=[[-.14,-1.3],[.14,-1.3],[.14,.26],[.51,.26],[0,1.28],[-.51,.26],[-.14,.26]];
  builder.poly([points.map(([u,v])=>[x+u*Math.cos(yaw)+v*Math.sin(yaw),
    z-u*Math.sin(yaw)+v*Math.cos(yaw)])],.06,rgb('#d8d3bf'));
}

function raisedKerbs(scene,terrain,rings) {
  const positions=[],colours=[];
  const face=(a,b,c,d,col)=>{
    for(const p of [a,b,c,a,c,d]) { positions.push(...p); colours.push(...col); }
  };
  for(const ring of rings) {
    for(let i=0;i<ring.length;i++) {
      const [x,z]=ring[i],[endX,endZ]=ring[(i+1)%ring.length];
      const length=Math.hypot(endX-x,endZ-z),pieces=Math.ceil(length/.92);
      const tx=(endX-x)/length,tz=(endZ-z)/length;
      const at=(s,w,h)=>{
        const px=x+tx*s-tz*w,pz=z+tz*s+tx*w;
        return [px,terrain.height(px,pz)+h,pz];
      };
      for(let n=0;n<pieces;n++) {
        const start=n*length/pieces+.007,end=(n+1)*length/pieces-.007;
        const shade=.88+.08*Math.sin(7*i+13*n), side=rgb('#a39e92',shade), top=rgb('#c8c2b4',shade);
        const l=at(start,-.09,.13),r=at(start,.09,.13),L=at(end,-.09,.13),R=at(end,.09,.13);
        face(l,r,R,L,top);
        face(l,L,at(end,-.09,.04),at(start,-.09,.04),side);
        face(r,R,at(end,.09,.04),at(start,.09,.04),side);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name='Entrance quad kerbstones';
  mesh.receiveShadow=true;
  scene.add(mesh);
}

export function drawSchoolCarPark(scene,data,terrain) {
  const area=data.areas.find(a=>a.id===schoolParkingId);
  if(!area) return {obstacles:[],rise:()=>0};
  // Fine triangles at walking scale keep painted lines, wheel contact points
  // and the speed hump on the same 2 m survey surface.
  const measured=terrain.bounds?terrain:null, surface=new FlatBuilder(measured,1.5);
  const details=new FlatBuilder(measured,1.5), planting=new FlatBuilder(measured,1.5);
  const asphalt=rgb('#787673'), kerb=rgb('#b4b1a5'), paint=rgb('#e3dfcf');
  addInnerSchoolyard(surface,details,planting);
  surface.poly(area.r.map(ringOf),.045,asphalt);
  surface.poly([parkingApron],.045,asphalt);
  planting.poly([parkingVerge],.05,rgb('#879865'));
  details.ribbon([...parkingVerge,parkingVerge[0]],.18,.065,kerb);

  // Footway under the sixth-form centre's colonnade and its flush stone edge.
  details.poly([[[30.85,147.12],[-.72,164.52],[-1.59,162.98],[29.95,145.54]]],.057,rgb('#b6afa1'));
  details.ribbon([[29.95,145.54],[-1.59,162.98]],.17,.062,kerb);
  for(let i=1;i<30;i++) {
    const edge=mix([29.95,145.54],[-1.59,162.98],i/30);
    details.ribbon([edge,[edge[0]+.89,edge[1]+1.55]],.022,.061,rgb('#99958d'),false);
  }

  // Tree pit recorded on the entrance axis, also visible in Tim Ronalds' quad photographs.
  const bed=[[-1.96,150.30],[.28,149.04],[1.03,150.40],[-1.21,151.66]];
  planting.poly([bed],.055,rgb('#635e48'));
  details.ribbon([...bed,bed[0]],.17,.073,kerb);
  raisedKerbs(scene,terrain,[parkingVerge,bed]);

  for(const ends of parkingLayout.lines) details.ribbon(ends,.095,.062,paint,false);
  const [a,b,c,d]=parkingLayout.accessibleAisle;
  for(let i=0;i<8;i++) {
    const from=i/8,to=(i+1)/8;
    details.ribbon([mix(a,d,from),mix(b,c,to)],.08,.063,paint,false);
    details.ribbon([mix(b,c,from),mix(a,d,to)],.08,.063,paint,false);
  }
  arrow(details,10.6,127.4,-.05);
  arrow(details,11.2,146,-1.07);

  const crown=new FlatBuilder({...terrain,height:(x,z)=>terrain.height(x,z)+entranceRise(x,z)});
  const spans=[-2.7,-2.25,0,2.25,2.7];
  for(let i=0;i<8;i++) {
    const v0=-.85+i*1.7/8,v1=v0+1.7/8;
    for(let j=1;j<spans.length;j++) {
      const a=spans[j-1],b=spans[j];
      crown.poly([[onHump(a,v0),onHump(b,v0),onHump(b,v1),onHump(a,v1)]],.048,rgb('#5a5b5d'));
    }
  }
  for(const direction of [-1,1]) {
    const u=direction*1.12;
    crown.poly([[onHump(u-.37,-direction*.63),onHump(u+.37,-direction*.63),onHump(u,0)]],.055,paint);
  }

  function add(builder,kind,order,name) {
    const mesh=builder.mesh(groundMaterial(kind),order);
    mesh.name=name;
    mesh.frustumCulled=true;
    scene.add(mesh);
  }
  add(surface,'parking',-80,'School car park asphalt');
  add(planting,'grass',-79,'Entrance quad planting');
  add(details,'path',-78,'Entrance quad paving and bay markings');
  add(crown,'road',-77,'Cowley Place entrance hump');
  drawParkedVehicles(scene,terrain,parkedVehicles);
  return {obstacles:parkingObstacles(parkedVehicles),rise:entranceRise};
}
