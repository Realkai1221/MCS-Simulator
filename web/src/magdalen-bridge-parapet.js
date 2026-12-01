// The open limestone parapets are visible from both pavements and both river
// branches. The turned profile follows the close view of the restored rail in
// the June 2025 photograph of National Heritage List entry 1369360.
import * as THREE from 'three';
import { magdalenLampStations } from './magdalen-bridge-fixtures.js';

// Axes of the four river piers as they meet each side of the skew bridge.
const pierCentres = {
  college: [-56.85,-47.52,42.08,47.61],
  field: [-55.98,-47.79,39.76,45.27],
};

const ashlar = ['#b1a992','#b9b09c','#b6ad97','#bfb6a2'];
const spindleStone = ['#bfb6a1','#c7beab','#bab39e','#c6bda8'];
const bed = '#aa9f88', weathered = '#9f9682', pale = '#c9bfaa';

// Uncapped six-sided turned stone. The square foot and abacus close its ends.
// Ring radii capture the low belly, narrow neck and flared capital in profile.
const lathe = [[.539,.073],[.568,.065],[.648,.105],
  [.687,.101],[.850,.052],[.962,.095]];

function addTurnedBodies(scene, spindles) {
  const profile=lathe.map(([h,r])=>new THREE.Vector2(r,h));
  const geometry=new THREE.LatheGeometry(profile,6);
  const material=new THREE.MeshLambertMaterial({flatShading:true});
  const mesh=new THREE.InstancedMesh(geometry,material,spindles.length);
  const matrix=new THREE.Matrix4(), colour=new THREE.Color();
  for (const [i,{centre,tint}] of spindles.entries()) {
    mesh.setMatrixAt(i,matrix.makeTranslation(...centre));
    mesh.setColorAt(i,colour.set(tint));
  }
  mesh.name='Magdalen Bridge turned stone balusters';
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.computeBoundingSphere();
  mesh.computeBoundingBox();
  scene.add(mesh);
}

// Begin and end every moulding at the same plan breaks as the road deck.
// The coping mitres around the noses of the refuges, with enough thickness
// to read against the skyline from the school playing field.
export function drawMagdalenParapets(art,bridge,point,edgeAt,stations,scene) {
  const spindles=[];
  const half=bridge.length/2;
  for (const side of [-1,1]) {
    const edge=u=>edgeAt(u,side);
    const pt=(u,w,h)=>point(u,edge(u)+w,h);

    // Cross-section through a sill or coping, ordered from one edge to the
    // other. The underside closes the overhead view when seen from the river.
    function course(start,end,profile,colour) {
      const cuts=[start,...stations.filter(u=>u>start+.001 && u<end-.001),end];
      const row=u=>profile.map(([w,h])=>pt(u,w,h));
      let prev=row(start);
      for(const u of cuts.slice(1)) {
        const next=row(u);
        for(let j=0;j<profile.length;j++) {
          const k=(j+1)%profile.length;
          art.surface([prev[j],next[j],next[k],prev[k]],colour);
        }
        prev=next;
      }
      art.surface(row(start),colour);
      art.surface(prev.slice().reverse(),colour);
    }
    const rectangle=(width,bottom,top)=>[
      [-width/2,bottom],[-width/2,top],[width/2,top],[width/2,bottom]
    ];
    const coping=[[-.208,.998],[-.208,1.033],[-.251,1.061],[-.251,1.105],
      [-.217,1.134],[.217,1.134],[.251,1.105],[.251,1.061],[.208,1.033],[.208,.998]];

    // Primary dies stand above the river piers and under every mapped lamp.
    // Add shorter dies between them to divide the rail into groups of turned
    // stones. At the angled island refuge those groups follow the parapet.
    const dies=magdalenLampStations(bridge,side).map(u=>({u,width:.84,lamp:true}));
    for(const u of side>0 ? pierCentres.field : pierCentres.college) dies.push({u,width:.69});
    dies.push({u:half-.35,width:.70});
    dies.sort((a,b)=>a.u-b.u);

    function die(a,b,lamp) {
      course(a,b,rectangle(.46,.015,.472),bed);
      course(a,b,rectangle(.48,.472,.50),pale);
      course(a,b,rectangle(.44,.50,1.028),ashlar[1]);
      const top=lamp?1.16:1.144;
      course(a,b,[[-.252,1.026],[-.27,1.060],[-.27,top-.028],[-.241,top],
        [.241,top],[.27,top-.028],[.27,1.060],[.252,1.026]],weathered);
    }
    function openPanel(a,b,index) {
      // Each ashlar bed follows the slight grade of the deck. The plain
      // broad faces meet at dressed joints approximately one metre apart.
      const blocks=Math.max(1,Math.round((b-a)/1.15));
      for(let i=0;i<blocks;i++) {
        const lo=a+(b-a)*i/blocks,hi=a+(b-a)*(i+1)/blocks;
        course(lo,hi,rectangle(.405,.015,.452),ashlar[(index+i)%ashlar.length]);
      }
      course(a,b,rectangle(.431,.451,.485),pale);
      course(a,b,coping,weathered);
      const du=Math.min(.055,(b-a)/4), heading=u=>{
        const p=pt(u-du,0,0),q=pt(u+du,0,0);
        return -Math.atan2(q[2]-p[2],q[0]-p[0]);
      };
      const length=Math.hypot(b-a,edge(b)-edge(a));
      const count=Math.max(1,Math.round(length/.325));
      for(let i=0;i<count;i++) {
        const u=a+(b-a)*(i+.5)/count;
        const centre=pt(u,0,0), [x,y,z]=centre, yaw=heading(u);
        const tint=spindleStone[(i+index)%spindleStone.length];
        // The dressed square ends turn with the local coping round each refuge.
        art.box(x,y+.510,z,.202,.060,.202,tint,[0,yaw,0]);
        art.box(x,y+.980,z,.198,.042,.198,tint,[0,yaw,0]);
        spindles.push({centre,tint});
      }
    }
    for(let i=0;i<dies.length;i++) {
      const {u,width,lamp}=dies[i], a=Math.max(-half,u-width/2), b=Math.min(half,u+width/2);
      die(a,b,lamp);
      if(i===dies.length-1) continue;
      const next=dies[i+1], end=next.u-next.width/2;
      const segments=Math.max(1,Math.round(Math.hypot(end-b,edge(end)-edge(b))/3.30));
      const midWidth=.43;
      for(let k=0;k<segments;k++) {
        const lo=b+(end-b)*k/segments, hi=b+(end-b)*(k+1)/segments;
        if(k) die(lo-midWidth/2,lo+midWidth/2,false);
        openPanel(lo+(k?midWidth/2:0),hi-(k+1<segments?midWidth/2:0),i+k);
      }
    }
  }
  addTurnedBodies(scene,spindles);
}
