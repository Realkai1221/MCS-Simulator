import {ringOf} from './geom.js';
import {frameOf} from './world-data.js';

// The council's courtside photograph shows one pale column near the
// Sanders/Quinn corner, with two tiers of three independently aimed heads.
export function addMilhamLamps(art,venue,ground) {
  if(!venue?.r?.[0]) return [];
  const frame=frameOf(ringOf(venue.r[0]));
  const sign=Math.cos(frame.angle)<0 ? -1 : 1;
  const c=sign*Math.cos(frame.angle), s=sign*Math.sin(frame.angle);
  const along=frame.length/2-1.4, across=-frame.width/2-.35;
  const x=frame.x+along*c-across*s, z=frame.z+along*s+across*c;
  const base=ground(x,z), yaw=Math.atan2(-s,c);
  const at=(u,h,v)=>[x+c*u-s*v,base+h,z+s*u+c*v];
  const steel='#a8aeac', bracket='#747e7c';

  // Keep the slender octagonal column with the existing court faces. Putting
  // it in the campus cylinder batch extends that batch over all six courts.
  const sections=[[0,.17],[.14,.17],[.145,.103],[6.6,.09],[6.61,.074],[11.60,.062]];
  const ring=(i,[height,radius])=>at(radius*Math.cos(i*Math.PI/4),height,radius*Math.sin(i*Math.PI/4));
  for (let j=1;j<sections.length;j++) {
    for (let i=0;i<8;i++) {
      const bottom=sections[j-1],top=sections[j];
      art.surface([ring(i,bottom),ring(i,top),ring(i+1,top),ring(i+1,bottom)],j<3?'#89908b':steel);
    }
  }
  for(const [h,tilt] of [[11.03,.55],[11.55,.36]]) {
    art.beam(at(-.55,h,0),at(.55,h,0),.064,.075,bracket);
    for(const column of [-1,0,1]) {
      const turn=yaw+.24*column, rot=[tilt,turn,0,'YXZ'];
      const [hx,hy,hz]=at(column*.52,h,.12);
      art.box(hx,hy,hz,.37,.35,.20,bracket,rot);
      const reach=.105*Math.cos(tilt);
      art.box(hx+reach*Math.sin(turn),hy-.105*Math.sin(tilt),hz+reach*Math.cos(turn),
        .30,.28,.018,'#d6d8cd',rot);
    }
  }
  return [[Array.from({length:8},(_,i)=>[x+.17*Math.cos(i*Math.PI/4),z+.17*Math.sin(i*Math.PI/4)])]];
}
