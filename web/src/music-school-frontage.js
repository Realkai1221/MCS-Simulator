// The two low elevations seen from the public road. The measured eaves,
// deck and hip come from the same roof model as the raised central lantern.
import {ShapeUtils, Vector2} from 'three';

function roofApron(art, eaveA, eaveB, topA, topB, lights, colour, glass) {
  const length = Math.hypot(eaveB[0]-eaveA[0], eaveB[2]-eaveA[2]);
  const dx = (eaveB[0]-eaveA[0])/length, dz = (eaveB[2]-eaveA[2])/length;
  const along = p => (p[0]-eaveA[0])*dx + (p[2]-eaveA[2])*dz;
  const start = along(topA), end = along(topB);
  // u is horizontal distance along the gutter. t is the rise up the roof
  // expressed as a fraction. Plumb seam lines and casements retain their
  // width where the triangular hip cuts across the top of the pitch.
  function point(u,t,lift=0) {
    const f = (u-start)/(end-start);
    const ex = eaveA[0]+dx*u, ez = eaveA[2]+dz*u;
    return [ex+(topA[0]+(topB[0]-topA[0])*f-ex)*t,
      eaveA[1]+(topA[1]-eaveA[1])*t+lift,
      ez+(topA[2]+(topB[2]-topA[2])*f-ez)*t];
  }
  const outline = [[0,0],[length,0],[end,1],[start,1]];
  const opening = (u,half,lo,hi) => [[u-half,lo],[u+half,lo],[u+half,hi],[u-half,hi]];
  const apertures = lights.map(u => opening(u,.405,.38,.73));
  const vectors = loop => loop.map(([x,y]) => new Vector2(x,y));
  const points = [outline,...apertures].flat();
  for (const face of ShapeUtils.triangulateShape(vectors(outline),apertures.map(vectors))) {
    art.surface(face.map(i=>point(...points[i])),colour);
  }
  for (const u of lights) {
    const curb = opening(u,.47,.356,.758), pane = opening(u,.372,.394,.716);
    for (let i=0;i<4;i++) {
      const j=(i+1)%4;
      art.surface([point(...curb[i],.014),point(...curb[j],.014),point(...pane[j],.102),
        point(...pane[i],.102)],i===0?'#9ba8a5':'#546463');
    }
    art.surface(pane.map(p=>point(...p,.099)),'#64808b',glass);
  }

  // Standing seams finish under the flashing and stop exactly at the hip.
  // Short, low ribs leave the glazed openings clear even in a grazing view.
  for(let u=.32;u<length-.05;u+=.56) {
    let top=1;
    if(u<start)top=u/start;
    if(u>end)top=(length-u)/(length-end);
    const interrupted=lights.some(c=>Math.abs(c-u)<.5);
    const runs=interrupted?[[0,Math.min(top,.35)],[.77,top]]:[[0,top]];
    for(const [a,b] of runs) {
      if(b-a>.025)art.beam(point(u,a,.018),point(u,b,.018),.033,.048,'#73877e');
    }
  }
}

// Leave openings in the wall so the reveal, mullions and glazing have
// distinct depths when viewed obliquely along the hedge.
function recessedWindows(art, edge, top, sill, head, bays, glass) {
  const brick='#c6ae8b', joinery='#8c443b', rebate='#493c36';
  const wall = (l,r,low,high) => edge.slab((l+r)/2,(low+high)/2,-.14,r-l,high-low,.28,brick,'brick');
  wall(0,edge.length,0,sill);
  wall(0,edge.length,head,top);
  let last=0;
  for(const [fraction,width,lights] of bays) {
    const u=edge.length*fraction, l=u-width/2, r=u+width/2;
    wall(last,l,sill,head); last=r;
    const mid=(sill+head)/2,h=head-sill;
    edge.slab(u,mid,-.18,width,h,.065,rebate);
    edge.slab(u,mid,-.135,width-.14,h-.14,.024,'#748888',glass);
    for(const jamb of [l+.045,r-.045])edge.slab(jamb,mid,-.087,.09,h,.102,joinery);
    for(const y of [sill+.05,head-.05,head-h*.25])edge.slab(u,y,-.087,width,.10,.102,joinery);
    for(let i=1;i<lights;i++)edge.slab(l+width*i/lights,mid,-.087,.078,h,.102,joinery);
    edge.slab(u,sill-.025,.005,width+.11,.074,.28,'#b2ad98');
  }
  wall(last,edge.length,sill,head);
}

export function drawMusicFrontage(art, edges, at, eaves, deck, northeast, southeast, west, glass) {
  // The street photo shows a paired rhythm of rooflights on both pitches.
  // Densities at their tree-screened ends are fitted to the measured aprons.
  roofApron(art,at(2,eaves),at(3,eaves),northeast,southeast,
    [1.08,2.25,3.75,4.92,6.54,7.71],'#859790',glass);
  roofApron(art,at(3,eaves),at(4,eaves),southeast,west,
    [3.13,4.3,5.90,7.07,8.67,9.84,11.44,12.61],'#91a299',glass);
  art.beam(at(3,eaves+.03),southeast,.105,.12,'#707d74');

  // The tall red-framed light is set in the north-east footprint notch,
  // between the Music School's metal pitch and the Quinn's buff brick cheek.
  const scale=eaves/3.35;
  recessedWindows(art,edges[0],deck,2.03*scale,4.76*scale,[[.51,2.45,2]],glass);
  edges[0].slab(edges[0].length*.51,4.82*scale,.013,2.72,.095,.27,'#8a9990');
  recessedWindows(art,edges[2],eaves,.87*scale,2.74*scale,
    [[.18,2.52,2],[.51,2.9,3],[.83,2.58,2]],glass);
  recessedWindows(art,edges[3],eaves,.85*scale,2.77*scale,
    [[.14,3.13,3],[.38,3.18,3],[.62,3.18,3],[.86,3.13,3]],glass);
  for(const i of [2,3]) {
    const edge=edges[i],u=edge.length/2;
    edge.slab(u,eaves-.10,.042,edge.length,.19,.16,'#646d66');
    edge.slab(u,eaves-.205,.04,edge.length,.035,.19,'#919789');
  }
}
