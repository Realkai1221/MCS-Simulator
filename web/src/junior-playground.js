// The Spit is the Junior School's mapped riverside playground. The play surface,
// painted games and furniture are illustrative. See data/junior-playground.md.
import {SplineCurve, Vector2} from 'three';
import {FlatBuilder, pointInRing, rgb, ringOf} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {drawJuniorPlayFurniture} from './junior-play-furniture.js';

export const JUNIOR_PLAYGROUND_ID='w904311981';
const tileSide=.76, pitch=.82;
const right=[.96,-.28], forward=[-.28,-.96];
function offset(x,z,u,v) { return [x+u*right[0]+v*forward[0], z+u*right[1]+v*forward[1]]; }
const yard=(u,v)=>offset(-91.4,-89.9,u,v);
const rows=[[0],[-.5,.5],[0],[-.5,.5],[0],[-.5,.5],[0]];
export const hopscotchTiles=rows.flatMap((columns,row)=>columns.map(column=>{
  const [x,z]=yard(column*pitch,row*pitch);
  return {x,z};
}));
export const hopscotchCourse={tiles:hopscotchTiles,width:tileSide,length:tileSide,angle:Math.atan2(right[1],right[0])};

const groundY=.03, matY=.042, inkY=.052;
const cream=rgb('#f6eed8');
const colors=['#287877','#a85342','#a85342','#536e80','#8d6a39','#8d6a39','#50765f','#845765','#845765','#286868'].map(c=>rgb(c));

// Corner cutting keeps the smooth play island strictly inside the drawn control polygon.
function rounded(points) {
  for(let k=0;k<2;k++)points=points.flatMap(([x,z],i)=>{
    const [bx,bz]=points[(i+1)%points.length];
    return [[.75*x+.25*bx,.75*z+.25*bz],[.25*x+.75*bx,.25*z+.75*bz]];
  });
  return points;
}
const island=rounded([[-6.5,-2.8],[-4.6,-4],[-1.8,-4.4],[.8,-3.15],[3.3,-2.9],[5.45,-1.25],
  [6,1.4],[5.48,4.46],[4.24,6.2],[4.0,8.55],[2.45,10.18],[-.45,10.5],[-2.92,9.37],
  [-4.02,7.6],[-3.83,5.35],[-4.35,3.73],[-6.22,2.12],[-6.82,-.42]]);
const matRing=island.map(([u,v])=>yard(u,v));
const xs=matRing.map(p=>p[0]), zs=matRing.map(p=>p[1]);
const matBounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
const layout={
  benches:[[-5.18,4.65,1.17],[4.95,8.22,1.93]].map(([u,v,a])=>[...yard(u,v),a]),
  pods:[[-2.46,2.06],[-3.02,2.89],[-2.60,3.74],[-3.02,4.61],[-2.55,5.49]].map(([u,v])=>yard(u,v)),
};

// Normalised single-stroke numerals, drawn in the ground batch on both render profiles.
const digits={
  0:[[.50,1],[.80,.94],[.97,.72],[.97,.28],[.80,.06],[.50,0],[.20,.06],[.03,.28],[.03,.72],[.20,.94],[.50,1]],
  1:[[.16,.75],[.54,1],[.54,.02]],
  2:[[.04,.76],[.17,.94],[.46,1],[.79,.95],[.96,.77],[.89,.56],[.04,.02],[.97,.02]],
  3:[[.06,.88],[.33,.99],[.71,.96],[.93,.79],[.87,.61],[.57,.51],[.36,.51],[.66,.50],[.94,.37],[.97,.19],[.75,.04],[.40,0],[.08,.13]],
  4:[[.77,.02],[.77,1],[.05,.34],[.97,.34]],
  5:[[.92,.99],[.15,.99],[.10,.57],[.45,.61],[.77,.56],[.96,.39],[.92,.18],[.71,.04],[.35,.01],[.07,.13]],
  6:[[.85,.91],[.61,1],[.28,.88],[.08,.58],[.06,.26],[.21,.07],[.51,.01],[.81,.07],[.96,.27],[.87,.45],[.63,.56],[.33,.55],[.08,.42]],
  7:[[.04,.98],[.97,.98],[.33,.02]],
  8:[[.50,.51],[.21,.63],[.09,.79],[.22,.95],[.50,1],[.79,.95],[.91,.79],[.79,.63],[.50,.51],[.18,.38],[.05,.20],[.22,.05],[.50,0],[.78,.05],[.95,.20],[.82,.38],[.50,.51]],
  9:[[.15,.09],[.39,.01],[.70,.14],[.92,.43],[.94,.74],[.79,.93],[.49,.99],[.19,.91],[.04,.71],[.13,.52],[.37,.44],[.67,.47],[.9,.59]],
};
function square(x,z,r) {
  return [[-r,-r],[r,-r],[r,r],[-r,r]].map(([u,v])=>offset(x,z,u,v));
}
function paintHopscotch(ink) {
  hopscotchTiles.forEach(({x,z},i)=>{
    ink.poly([square(x,z,tileSide/2)],inkY,cream);
    ink.poly([square(x,z,tileSide/2-.037)],inkY+.001,colors[i]);
    const label=String(i+1), width=label.length===1?.235:.174;
    for(let d=0;d<label.length;d++) {
      const shift=(d-(label.length-1)/2)*(width+.074);
      const points=digits[label[d]].map(([u,v])=>offset(x,z,(u-.5)*width+shift,(v-.5)*.378));
      ink.ribbon(points,.045,inkY+.003,cream);
      for(const [px,pz] of [points[0],points.at(-1)])ink.disc(px,pz,.0225,inkY+.003,cream,8);
    }
  });
}

function riverInlay(ink) {
  const curve=new SplineCurve([[3.25,-2.2],[3.68,-.45],[2.40,1.35],[2.36,2.91],
    [3.05,4.63],[2.45,6.08],[.56,7.45],[-.83,9.34]].map(([u,v])=>new Vector2(u,v)));
  const stations=Array.from({length:45},(_,i)=>{
    const t=i/44,p=curve.getPoint(t),dir=curve.getTangent(t);
    const radius=(.37+.42*Math.pow(Math.sin(Math.PI*t),.55)) * Math.min(1,.05+8*t,.05+8*(1-t));
    return side=>yard(p.x-dir.y*radius*side,p.y+dir.x*radius*side);
  });
  for(const [low,high,tint] of [[-1,-.71,'#98bab0'],[-.71,1,'#508a89']]) {
    const color=rgb(tint);
    for(let i=1;i<stations.length;i++) {
      const a=stations[i-1], b=stations[i];
      ink.t(...a(low),...a(high),...b(high),inkY,color);
      ink.t(...a(low),...b(high),...b(low),inkY,color);
    }
  }
  // Three small fish orient the painted river along its bends.
  for(const [u,v,a] of [[3.38,-.40,-.58],[2.55,3.4,.31],[1.34,6.98,-.83]]) {
    const fish=(across,along)=>yard(u+Math.cos(a)*across+Math.sin(a)*along,v-Math.sin(a)*across+Math.cos(a)*along);
    const part=pts=>pts.map(([x,y])=>fish(x,y));
    ink.poly([part([[0,.39],[.12,.23],[.145,.04],[.06,-.18],[0,-.23],[-.10,-.15],[-.145,.05],[-.09,.27]])],inkY+.001,cream);
    ink.poly([part([[0,-.18],[.15,-.34],[0,-.30],[-.14,-.35]])],inkY+.001,cream);
    ink.disc(...fish(.052,.20),.021,inkY+.003,rgb('#426c6c'),8);
  }
}

function drawPaint(ink) {
  ink.poly([matRing],matY,rgb('#b8ad91'));
  ink.poly([island.map(([u,v])=>yard(u*.979,2.7+(v-2.7)*.981))],matY+.002,rgb('#566c66'));
  riverInlay(ink);
  const [x,z]=yard(-3.53,-.42);
  // A beanbag target with three scoring bands on the open side of the mat.
  const rings=[[1.25,'#ece3cc'],[1.19,'#77968a'],[.84,'#e9d7a5'],[.77,'#b88850'],[.42,'#e9d7a5'],[.35,'#9f574b']];
  const radial=(i,r)=>[x+Math.cos(i*Math.PI/20)*r,z+Math.sin(i*Math.PI/20)*r];
  for(let band=0;band<rings.length-1;band++) {
    const [outer,tint]=rings[band], inner=rings[band+1][0], color=rgb(tint);
    for(let i=0;i<40;i++) {
      const a=radial(i,outer), b=radial(i+1,outer), c=radial(i+1,inner), d=radial(i,inner);
      ink.t(...a,...b,...c,inkY,color); ink.t(...a,...c,...d,inkY,color);
    }
  }
  const [bullseye,tint]=rings.at(-1);
  ink.disc(x,z,bullseye,inkY,rgb(tint),40);
  paintHopscotch(ink);
}

/** Add before landscape.finish(). Spread obstacles into Footprints. Use heightAt
 * when it returns a number, including for the tops of the five stepping pods. */
export function drawJuniorPlayground(scene,landscape,data,terrain) {
  const area=data.areas.find(a=>a.id===JUNIOR_PLAYGROUND_ID && a.k===9);
  if(!area)return {obstacles:[],heightAt:()=>undefined};
  const rings=area.r.map(ringOf), measured=terrain.bounds?terrain:null;
  const yardFloor=new FlatBuilder(measured,1.5), ink=new FlatBuilder(measured,.82);
  yardFloor.poly(rings,groundY,rgb('#a7987a'));
  drawPaint(ink);
  // An island of bare wood fibre around four existing mapped tree trunks.
  for(const [x,z] of [[-101,-100],[-100,-91],[-90,-107],[-86,-98]]) {
    yardFloor.disc(x,z,1.16,groundY+.005,rgb('#8b8065'),24);
    yardFloor.disc(x,z,.91,groundY+.006,rgb('#827457'),24);
  }
  // Draw after the mapped playground fill and before water, streets and the bridge.
  for(const [builder,style,name,order] of [[yardFloor,'path','The Spit wood-fibre ground',-97.8],
    [ink,'court','Junior School playground markings',-97.7]]) {
    const mesh=builder.mesh(groundMaterial(style),order);
    mesh.name=name; mesh.frustumCulled=true; scene.add(mesh);
  }
  const surfaceHeight=(x,z)=>terrain.height(x,z)+(pointInRing(x,z,matRing)?matY:groundY);
  const furniture=drawJuniorPlayFurniture(landscape,surfaceHeight,layout);
  return {hopscotch:hopscotchCourse,obstacles:furniture.obstacles,heightAt(x,z) {
    if(x<matBounds[0] || z<matBounds[1] || x>matBounds[2] || z>matBounds[3])return;
    const top=furniture.heightAt(x,z);
    if(top!==undefined)return top;
    if(pointInRing(x,z,matRing))return terrain.height(x,z)+matY;
  }};
}
