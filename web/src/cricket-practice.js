import {FlatBuilder,rgb,ringOf} from './geom.js';
import {frameOf} from './world-data.js';
import {turfMaterial} from './playing-turf.js';

// S&C Slatter's installation photographs show four light-green run-ups,
// dark-green margins, fine white creases and a yellow portable wicket.
export function drawPracticeNets(scene,art,nets,record,terrain,obstacles) {
  const frame=frameOf(ringOf(record.r[0]));
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  const xy=(u,v)=>[frame.x+u*c-v*s,frame.z+u*s+v*c];
  function at(u,v,h=0) {
    const [x,z]=xy(u,v);
    return [x,terrain.height(x,z)+h,z];
  }
  function footprint(u0,u1,v0,v1) {
    return [[xy(u0,v0),xy(u1,v0),xy(u1,v1),xy(u0,v1)]];
  }
  const lanes=4,stations=4,halfLength=frame.length/2,halfWidth=frame.width/2;
  const back=s>0?-halfLength:halfLength;
  const uAt=i=>back*(1-2*i/stations),vAt=i=>-halfWidth+frame.width*i/lanes;
  const steel='#39674f',cord='#344e40';
  for(let row=0;row<stations;row++) {
    const u=uAt(row),next=uAt(row+1);
    for(let lane=0;lane<=lanes;lane++) {
      const v=vAt(lane),a=at(u,v),b=at(next,v),d=at(u,v,4),e=at(next,v,4);
      if(lane===0||lane===lanes) {
        art.beam(a,d,.065,.065,steel);
        if(row===stations-1) art.beam(b,e,.065,.065,steel);
      }
      art.beam(d,e,.034,.034,steel);
      nets.panel(a,b,e,d,.05,cord);
      obstacles.push(footprint(u,next,v-.095,v+.095));
      if(lane===lanes) continue;
      const other=vAt(lane+1);
      nets.panel(d,e,at(next,other,4),at(u,other,4),.05,cord);
      if(row===0) {
        nets.panel(a,at(u,other),at(u,other,4),d,.05,cord);
        obstacles.push(footprint(u-.095,u+.095,v,other));
      }
    }
    art.beam(at(u,-halfWidth,4),at(u,halfWidth,4),.075,.075,steel);
  }
  art.beam(at(-back,-halfWidth,4),at(-back,halfWidth,4),.075,.075,steel);

  const grade=terrain.bounds?terrain:{height:terrain.height,bounds:[-Infinity,-Infinity,Infinity,Infinity]};
  const surface=new FlatBuilder(grade,2);
  const middle=rgb('#99ad59'),margin=rgb('#518356'),white=rgb('#dcdfbd');
  const strips=Math.ceil(frame.length/1.9),finish=.048;
  for(let lane=0;lane<lanes;lane++) {
    const left=vAt(lane),right=vAt(lane+1),inset=.31;
    for(let i=0;i<strips;i++) {
      const u=-halfLength+frame.length*i/strips,next=-halfLength+frame.length*(i+1)/strips;
      surface.poly(footprint(u,next,left,left+inset),finish,margin);
      surface.poly(footprint(u,next,left+inset,right-inset),finish,middle);
      surface.poly(footprint(u,next,right-inset,right),finish,margin);
    }
    // Light-coloured woven crease lines on each strip. The portable wickets
    // can move; their modelled position uses a standard 22-yard pitch.
    for(const end of [-1,1]) {
      for(const crease of [10.0584,10.0584-1.22]) {
        const u=end*crease;
        surface.poly(footprint(u-.018,u+.018,left+inset,right-inset),finish+.004,white);
      }
    }
  }
  const mesh=surface.mesh(turfMaterial('practice'),-95.9);
  mesh.name='Christ Church cricket practice strips and creases';
  mesh.frustumCulled=true;
  scene.add(mesh);

  // The contractor's end-on photograph shows three yellow posts without
  // bails on a low black rubber base. One representative set is laid out.
  // Orient this one set geographically so equivalent OSM box axes produce
  // the same eastern middle lane on all browsers and ring windings.
  const wicketU=-Math.sign(back)*10.0584,wicketV=Math.sign(back)*frame.width/8;
  const [x,y,z]=at(wicketU,wicketV,finish);
  art.box(x,y+.030,z,.24,.06,.35,'#393a34',[0,-frame.angle,0]);
  for(const offset of [-.089,0,.089]) {
    const [sx,,sz]=at(wicketU,wicketV+offset);
    art.add('round',sx,y+.09,sz,.027,.070,.027,'#3c3f37');
    art.add('round',sx,y+.427,sz,.018,.662,.018,'#f1d346');
  }
}
