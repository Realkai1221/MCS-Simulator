// The twelve OSM lamps sit on the stone dies. Keep the six pairs in order
// from the Botanic Garden to The Plain, with upstream on the left of each pair.
const lampPairs = [
  [[-106.2,-148.4],[-114.7,-137.9]],
  [[-84.3,-129.8],[-93.5,-120.0]],
  [[-67.1,-114.9],[-74.9,-103.5]],
  [[-51.2,-101.2],[-60.8,-90.4]],
  [[-30.9,-84.7],[-41.9,-72.7]],
  [[-9.4,-67.2],[-21.5,-52.9]]
];
const benches = [
  [-72.2,-99.6,2.40],[-68.7,-96.0,2.40],[-64.1,-92.3,2.40],
  [-62.6,-113.5,-.66],[-57.8,-110.0,-.66],[-52.6,-105.6,-.66]
];
// The bundled street-lamp fill algorithm put five extra ordinary columns on
// this same road. Identify only these records; a lamp on the approach survives.
const streetFill = [[-94.8,-138.4],[-79.6,-110.0],[-49.1,-99.5],[-34.2,-70.9],[-3.9,-60.0]];
const replacements = new Map();
for(const [x,z] of lampPairs.flat()) replacements.set(`lamp/${x}/${z}`, 'lamp');
for(const [x,z] of benches) replacements.set(`bench/${x}/${z}`, 'bench');
for(const [x,z] of streetFill) replacements.set(`lamp/${x}/${z}`, 'synthetic');

export function magdalenBridgeFixture(kind,x,z) {
  return replacements.get(`${kind}/${x}/${z}`);
}

// Use the same stations for the masonry dies and the ironwork. Keep the two
// terminal dies entirely on the bridge where the centreline ends at a skew.
export function magdalenLampStations(b,side) {
  const limit=b.length/2-.42;
  return lampPairs.map(pair=>{
    const [x,z]=pair[side<0 ? 0 : 1];
    const u=(x-b.x)*b.c+(z-b.z)*b.s;
    return Math.max(-limit,Math.min(limit,u));
  });
}

const iron='#33383a', edgeIron='#42484a';
function lantern(art,base,angle) {
  const [x,y,z]=base;
  const box=(h,w,d,height,colour)=>art.box(x,y+h,z,w,height,d,colour,[0,angle,0]);
  const collar=(h,r,height,colour=iron)=>art.add('round',x,y+h,z,r,height,r,colour);
  box(.035,.47,.47,.07,edgeIron);
  box(.29,.37,.37,.47,iron);
  box(.545,.40,.40,.055,edgeIron);
  collar(.602,.175,.065);
  collar(.69,.115,.15);
  collar(.80,.135,.052,edgeIron);
  collar(1.47,.066,1.34);
  collar(2.115,.090,.085,edgeIron);
  collar(2.191,.127,.075);
  // The lantern broadens towards the hood. Separate its glazed faces and
  // narrow corner bars so the sky shows in each facet from the pavement.
  const ring=(r,h)=>Array.from({length:6},(_,i)=>{
    const a=i*Math.PI/3-angle;
    return [x+r*Math.cos(a),y+h,z+r*Math.sin(a)];
  });
  const foot=ring(.142,2.22), brim=ring(.234,2.64), eaves=ring(.270,2.68);
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    art.surface([foot[i],foot[j],brim[j],brim[i]],'#c6cdc7','lanternGlass');
    art.beam(foot[i],brim[i],.019,.019,iron);
    art.surface([brim[i],brim[j],eaves[j],eaves[i]],edgeIron);
    art.surface([eaves[i],eaves[j],[x,y+2.82,z]],iron);
  }
  collar(2.865,.037,.102);
}

function bench(art,x,y,z,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  function board(u,n,h,width,depth,height,colour,material='plain',tilt=0) {
    art.box(x+c*u+s*n,y+h,z-s*u+c*n,width,height,depth,colour,[tilt,angle,0,'YXZ'],material);
  }
  // Narrow slats leave light between the back boards. The backs face the
  // river; each mapped centre and rotation also supplies its existing collider.
  const wood='#795d4b', frame='#414b4e';
  for(const u of [-.70,.70]) {
    for(const n of [-.154,.154]) board(u,n,.215,.05,.054,.43,frame);
    board(u,0,.398,.065,.45,.052,frame);
    board(u,-.184,.68,.043,.046,.55,frame,'plain',-.10);
  }
  for(let i=0;i<4;i++) board(0,-.151+i*.101,.447,1.7,.087,.058,wood,'timber');
  for(const h of [.60,.72,.84]) board(0,-.176-(h-.6)*.10,h,1.7,.04,.091,wood,'timber',-.10);
}

export function drawMagdalenBridgeFixtures(art,b,point,edgeAt) {
  for(const side of [-1,1]) for(const u of magdalenLampStations(b,side)) {
    lantern(art,point(u,edgeAt(u,side),1.16),-Math.atan2(b.s,b.c));
  }
  for(const [x,z,angle] of benches) {
    const u=(x-b.x)*b.c+(z-b.z)*b.s, v=-(x-b.x)*b.s+(z-b.z)*b.c;
    bench(art,x,point(u,v,.055)[1],z,angle);
  }
}
