import {ringOf} from './geom.js';
import {frameOf} from './world-data.js';
import {SportsNet} from './sports-net.js';

// The six surveyed pitch polygons are the marked courts (roughly 24 × 11 m).
export function drawMilhamFord(scene, art, data, ground) {
  const venue = data.mapFeatures?.find(f => f.id === 'milham-ford');
  const ids = new Set(venue?.courtIds);
  return drawTennisCourts(scene,art,data.areas.filter(a=>ids.has(a.id)),ground,'Milham Ford',false,{ballStops:true});
}

// Freestanding practice equipment. Dimensions are illustrative. Each screen
// sits behind its own baseline, with room on both sides to walk around it.
function drawBallStop(netting,art,at,u) {
  const half=4, steel='#425d54', bottom=.15, top=2.65;
  for(const v of [-half,0,half]) {
    art.beam(at(u,v,.04),at(u,v,top+.045),.075,.075,steel);
  }
  for(const v of [-half,0]) {
    const a=at(u,v,bottom), b=at(u,v+half,bottom), c=at(u,v+half,top), d=at(u,v,top);
    netting.panel(a,b,c,d,.065,'#435e53',true);
    art.beam(a,b,.046,.046,steel);
    art.beam(d,c,.065,.065,steel);
  }
  for(const end of [-half,half]) {
    art.beam(at(u-.33,end,.075),at(u+.33,end,.075),.085,.075,steel);
  }
  // The low stabilising feet project either side of the thinner screen.
  const edge=[[-half-.05,.33],[-half+.05,.33],[-half+.05,.07],
    [half-.05,.07],[half-.05,.33],[half+.05,.33]];
  const corner=(v,depth)=>{const [x,,z]=at(u+depth,v,0);return [x,z];};
  return [[...edge.map(([v,depth])=>corner(v,depth)),...edge.reverse().map(([v,depth])=>corner(v,-depth))]];
}

export function drawTennisCourts(scene,art,courts,ground,venue,grass,{ballStops=false,netsOnly=false,surfaceRise=.125}={}) {
  const netting = new SportsNet(), barriers = [];
  for (const court of courts) {
    const frame = frameOf(ringOf(court.r[0])), l = frame.length/2, w = frame.width/2;
    const c = Math.cos(frame.angle), s = Math.sin(frame.angle);
    const at = (u,v,h) => {
      const x=frame.x+u*c-v*s, z=frame.z+u*s+v*c;
      return [x,ground(x,z)+h+surfaceRise-.125,z];
    };
    if(!netsOnly) {
      const paint = (u,v,uu,vv) => art.beam(at(u,v,.16),at(uu,vv,.16),.056,.025,'#eceadf');
      // Subdivide the surface so that the baselines and net follow the surveyed ground.
      for (let u = -l; u < l; u += 3) {
        const end = Math.min(u+3,l);
        art.surface([at(u,-w,.125),at(end,-w,.125),at(end,w,.125),at(u,w,.125)],
          grass?'#8ca872':'#598878',grass?'grass':'plain');
        for(const v of [-w,-w*.75,w*.75,w]) paint(u,v,end,v);
      }
      for (const end of [-1,1]) {
        paint(end*l,-w,end*l,w);
        paint(end*6.40,-w*.75,end*6.40,w*.75);
        paint(0,0,end*6.40,0);
        paint(end*l,0,end*(l-.20),0);
      }
    }
    const reach = w+.45, top = v => .125+.914+.155*(v/reach)**2;
    for (let i=0; i<8; i++) {
      const va=-reach+2*reach*i/8, vb=va+2*reach/8;
      const a=at(0,va,.17), b=at(0,vb,.17), d=at(0,va,top(va)), e=at(0,vb,top(vb));
      netting.panel(a,b,e,d,.045,'#364849');
      art.beam(d,e,.034,.045,'#e4e1cf');
    }
    for (const v of [-reach,reach]) art.beam(at(0,v,.1),at(0,v,1.26),.07,.07,'#475754');
    barriers.push([[[-.07,-reach],[.07,-reach],[.07,reach],[-.07,reach]].map(([u,v])=>{
      const [x,,z] = at(u,v,0);
      return [x,z];
    })]);
    if (ballStops) barriers.push(drawBallStop(netting,art,at,(s>=0?1:-1)*(l+5.7)));
  }
  netting.finish(scene,venue+' tennis nets');
  return barriers;
}
