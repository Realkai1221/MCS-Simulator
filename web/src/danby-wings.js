import {centroidOf, ringOf} from './geom.js';

// Danby's measured plan places the approximately 65 cm perimeter wall across
// the middle of the gateway. The north elevation gives the square postern and
// projecting coping. Its centre follows the mapped public ticket-office path.
export function drawDanbyWings(art, data, terrain) {
  const building = id => data.buildings.find(b => b.id === id);
  const gate = building('w112185735'), west = building('w38255376'), east = building('w38255377');
  const walk = data.roads.find(r => r.id === 'w992042275');
  if (!gate || !west || !east || !walk) return [];

  const [cx, cz] = centroidOf(ringOf(gate.r[0]));
  // Eastward along the gate's north elevation, then southward into the garden.
  const angle = Math.atan2(4.9, 8.6), c = Math.cos(angle), s = Math.sin(angle);
  const xy = (u, v) => [cx + u*c - v*s, cz + u*s + v*c];
  const wallV = .18, half = .32;
  function intersections(flat, closed) {
    const pts = ringOf(flat).map(([x,z]) => [(x-cx)*c + (z-cz)*s, -(x-cx)*s + (z-cz)*c]);
    const hits = [];
    for (let i=0; i<(closed ? pts.length : pts.length-1); i++) {
      const [a,b] = pts[i], [d,e] = pts[(i+1)%pts.length];
      if ((b > wallV) !== (e > wallV)) hits.push(a+(d-a)*(wallV-b)/(e-b));
    }
    return hits.sort((a,b) => a-b);
  }
  const [gateWest,gateEast] = intersections(gate.r[0],true);
  const westEnd = intersections(west.r[0],true).at(-1);
  const eastEnd = intersections(east.r[0],true)[0];
  const door = intersections(walk.p,false)[0];
  if (!(westEnd<gateWest && gateWest<gateEast && gateEast<door-.9 && door+.9<eastEnd)) return [];

  const grade = terrain.height(...xy(door,wallV));
  const base = Math.min(...[westEnd,gateWest,gateEast,door,eastEnd].map(u => terrain.height(...xy(u,wallV)))) - grade - .16;
  const pt = (u,h,v) => {
    const [x,z] = xy(u,wallV+v);
    return [x,grade+h,z];
  };
  function block(a,b,lo,hi,depth,offset,color,material='plain') {
    const [x,z] = xy((a+b)/2,wallV+offset);
    art.box(x,grade+(lo+hi)/2,z,b-a,hi-lo,depth,color,[0,-angle,0],material);
  }

  const faceColors = [['#99957e','#a19c85','#ada48b','#93917a','#a9a08a','#9d9683'],
    ['#b7aa90','#b3a58e','#bdb197','#a79e85','#b0a58d','#baad97']];
  function masonry(a,b,lo,hi) {
    block(a,b,lo,hi,half*2,0,'#827f6e');
    // Staggered ashlar with worn arrises and smaller replacement stones. The
    // north face accumulates more damp staining than the garden elevation.
    for (let row=0,y=lo; y<hi-.02; row++) {
      const top = Math.min(hi,y+[.34,.40,.29,.38,.33][row%5]);
      let left = a, col = 0;
      while (left<b-.02) {
        const span = col===0 && row%2 ? .43 : [.88,.74,1.12,.94,.66][(col+2*row)%5];
        const right = Math.min(b,left+span);
        for (let side=0; side<2; side++) {
          const sign = side ? 1 : -1, v = sign*(half+.010);
          const shade = faceColors[side][Math.abs(col*7+row*11+Math.floor(left*.7))%6];
          art.surface([pt(left+.008,y+.008,v),pt(right-.009,y+.008,v),
            pt(right-.009,top-.008,v),pt(left+.008,top-.008,v)],shade,'rubble');
        }
        left=right; col++;
      }
      y=top;
    }
  }
  function coping(a,b) {
    block(a,b,3.20,3.29,.73,0,'#8d8974');
    block(a,b,3.29,3.39,.85,0,'#a49d87');
    block(a,b,3.39,3.47,.78,0,'#817e6e');
    const count = Math.ceil((b-a)/1.18);
    for (let i=0; i<count; i++) {
      const l=a+(b-a)*i/count, r=a+(b-a)*(i+1)/count;
      const tint=['#aaa48e','#a39e86','#999780'][i%3];
      block(l+.006,r-.006,3.47,3.68,.76,0,tint);
      for (const sign of [-1,1]) art.surface([pt(l,3.68,sign*.38),pt(r,3.68,sign*.38),
        pt(r,3.76,0),pt(l,3.76,0)],tint);
    }
  }
  const gapL=door-.9, gapR=door+.9, head=2.25;
  masonry(westEnd,gateWest,base,3.20);
  masonry(gateEast,gapL,base,3.20);
  masonry(gapR,eastEnd,base,3.20);
  masonry(gapL,gapR,head+.29,3.20);
  // A single deep, darkened lintel bridges the opening. The boarded leaf
  // rests against the east jamb on the garden side during the day.
  block(gapL-.23,gapR+.23,head,head+.29,.68,0,'#8f8872','rubble');
  block(gapR-.085,gapR-.015,.025,head-.04,.89,.69,'#74543c','timber');
  coping(westEnd,gateWest);
  coping(gateEast,eastEnd);

  const solids = [[westEnd,gateWest,-half,half], [gateEast,gapL,-half,half], [gapR,eastEnd,-half,half],
    [gapR-.085,gapR-.015,.245,1.135]];
  return solids.map(([a,b,near,far]) => [
    [xy(a,wallV+near),xy(b,wallV+near),xy(b,wallV+far),xy(a,wallV+far)]
  ]);
}
