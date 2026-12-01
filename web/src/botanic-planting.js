import {ringOf} from './geom.js';
import {seededRandom} from './world-art.js';

// Looking up the steps, the Rose Garden lies on the left and the broadleaf
// evergreen on the right. The access-survey photograph shows both the open
// stair cheek and the low bed. Individual plants are not surveyed OSM objects.
export function drawBotanicEdgePlanting(art,data,terrain) {
  const steps = data.roads.find(r => r.id==='w1155000144');
  const rose = data.areas.find(a => a.id==='w850057831');
  if (!rose || !steps || steps.p.length!==4) return [];
  const [top,foot] = ringOf(steps.p).sort((a,b)=>a[1]-b[1]);
  const len = Math.hypot(foot[0]-top[0],foot[1]-top[1]);
  if (len<1) return [];
  const dx=(foot[0]-top[0])/len, dz=(foot[1]-top[1])/len;
  const site=(s,w)=>[top[0]+s*dx+w*dz,top[1]+s*dz-w*dx];
  const local=([x,z])=>[(x-top[0])*dx+(z-top[1])*dz,(x-top[0])*dz-(z-top[1])*dx];
  const ring=ringOf(rose.r[0]).map(local);
  const random=seededRandom(802734);

  // Intersect each hedge cross section with the actual street-facing edge
  // of the Rose Garden. Its outermost leaves stay on the garden side.
  const rows=[];
  for (let i=0;i<=30;i++) {
    const w=-18.7+i*.44;
    let edge=Infinity;
    for (let j=0;j<ring.length;j++) {
      const [s0,w0]=ring[j], [s1,w1]=ring[(j+1)%ring.length];
      if ((w0>w)!==(w1>w)) edge=Math.min(edge,s0+(s1-s0)*(w-w0)/(w1-w0));
    }
    if (!Number.isFinite(edge)) continue;
    const middle=edge+1.03, [x,z]=site(middle,w), y=terrain.height(x,z);
    const h=.83+.07*random(), spread=.39+.055*random();
    const outline=[[-.72*spread,.13],[-spread,h*.66],[-.94*spread,h-.09],[-.64*spread,h],
      [.62*spread,h+.015],[.97*spread,h-.08],[spread,h*.57],[.74*spread,.11]];
    const row=outline.map(([offset,rise])=>{
      const [px,pz]=site(middle+offset,w);
      return [px,y+rise,pz];
    });
    rows.push(row);
    // Small sprays break up the clipped upper edge. Most of the hedge stays
    // flat topped, with darker wood and tiny hollows toward its base.
    for (let j=0;j<4;j++) {
      const sign=random()<.5 ? -1 : 1, v=middle+sign*spread*(.70+.22*random());
      const [lx,lz]=site(v,w+.28*random()), lift=y+h-.055+.07*random();
      art.surface([[lx-.052,lift-.015,lz],[lx+.038,lift,lz+.023],
        [lx+.012,lift+.038,lz-.042]],j%3 ? '#59633b' : '#677349');
    }
  }
  const hedgeColors=['#3d4935','#435137','#50603c','#5b6942','#52613b','#455339','#384734'];
  for (let i=1;i<rows.length;i++) {
    const a=rows[i-1],b=rows[i];
    for (let k=0;k<a.length-1;k++)
      art.surface([a[k],b[k],b[k+1],a[k+1]],hedgeColors[k]);
  }
  if (rows.length) for (const end of [rows[0],rows.at(-1)]) art.surface(end,'#465338');

  // The soft bed is tucked behind the east cheek, below the pavement and
  // clear of the approach below. Its compact, spreading evergreen is formed
  // by shaded branch tips and long folded leaves around the silhouette.
  const [bx,bz]=site(len*.78,3.78), base=terrain.height(bx,bz);
  const bed=[];
  for (let i=0;i<17;i++) {
    const a=2*Math.PI*i/17, [x,z]=site(len*.78+1.50*Math.cos(a),3.78+1.10*Math.sin(a));
    bed.push([x,terrain.height(x,z)+.066,z]);
  }
  for (let i=0;i<bed.length;i++)
    art.surface([[bx,base+.12,bz],bed[i],bed[(i+1)%bed.length]],'#6b6452');
  const deep=['#344b3d','#3c5140','#415943','#455f4b'];
  const tips=['#455e47','#4d6650','#51694c','#59724e'];
  for (let i=0;i<26;i++) {
    const t=(i+.5)/26, a=i*2.39996, radius=.28+.7*Math.sin(t*Math.PI);
    const x=bx+Math.cos(a)*radius*.86, z=bz+Math.sin(a)*radius*.72;
    const y=base+.34+1.89*t+.09*random();
    art.add('leaf',x,y,z,.59+.15*random(),.41+.13*random(),.45+.11*random(),
      deep[i%deep.length],[0,a,.15*Math.sin(a)]);
    for (let j=0;j<6;j++) {
      const angle=a+(j-2.5)*.40, ux=Math.cos(angle), uz=Math.sin(angle);
      const l=.19+.17*random(), width=.047+.020*random();
      const px=x+ux*.40, pz=z+uz*.39, py=y+.15+.12*random();
      const start=[px,py,pz], ridge=[px+l*.52*ux,py+.06,pz+l*.52*uz];
      const tip=[px+l*ux,py-.10*random(),pz+l*uz];
      for (const sign of [-1,1]) {
        const edge=[ridge[0]-uz*width*sign,ridge[1]-.035,ridge[2]+ux*width*sign];
        art.surface([start,edge,ridge],tips[(i+j)%4]);
        art.surface([ridge,edge,tip],tips[(i+j+(sign>0 ? 1 : 0))%4]);
      }
    }
  }
  return [];
}
