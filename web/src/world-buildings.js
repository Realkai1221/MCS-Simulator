// Building masses, gables, mullioned windows and roof furniture are drawn in game metres.
const stone = '#e1cfaa';
const glass = ['#536b72','#587780','#6b848b','#455e67','#74909a'];

export function drawBuildingModel(art, kind) {
  const { box, add } = art;
  // Local elevations keep glazing, sills and projecting stonework aligned on every façade.
  function windowAt(x,y,z,w,h,angle=0, lanes=3, tint=0, trim=stone) {
    const c=Math.cos(angle), s=Math.sin(angle);
    const slab=(u,v,n,ww,hh,dd,col,material)=>box(x+u*c+n*s,y+v,z-u*s+n*c,ww,hh,dd,col,[0,angle,0],material);
    slab(0,0,.015,w+.15,h+.17,.13,'#5f594c');
    slab(0,0,.103,w-.06,h-.07,.045,glass[Math.abs(tint)%glass.length],'glass');
    for (const side of [-1,1]) slab(side*(w/2+.065),0,.17,.18,h+.24,.34,trim);
    for(let i=1;i<lanes;i++) slab((i/lanes-.5)*w,0,.185,.095,h+.03,.16,trim);
    slab(0,h*.12,.185,w,.105,.15,trim);
    slab(0,-h*.5-.15,.14,w+.48,.2,.45,trim);
    slab(0,h*.5+.13,.07,w+.37,.13,.32,trim);
  }
  if (kind === 'tower-view') {
    // Distant city panorama; the Great Tower belongs to the College.
    const tx=0,tz=0, tw=9.8;
    box(tx,16.5,tz,tw,33,tw,'#c5b390',null,'masonry');
    for (const y of [8,17,28,32.8]) box(tx,y,tz,tw+.8,.43,tw+.8,'#d7c7a7');
    for (const sx of [-1,1]) for(const sz of [-1,1]){
      const cx=tx+sx*4.7,cz=tz+sz*4.7;
      box(cx,17,cz,1.22,34,1.22,'#d3c3a1');
      box(cx,34.2,cz,1.68,.65,1.68,stone);
      add('tip',cx,36.4,cz,.95,4.2,.95,'#ccbb9c',[0,Math.PI/4,0]);
    }
    for(let side=0;side<4;side++) {
      const a=side*Math.PI/2, c=Math.cos(a),s=Math.sin(a);
      for(const u of [-2.4,0,2.4]) {
        const wx=tx+s*4.96+c*u,wz=tz+c*4.96-s*u;
        windowAt(wx,24,wz,1.55,6.4,a,2,1,'#c4b492');
        add('tip',wx,27.4,wz,1.11,1.45,1.11,'#56615c',[0,a+Math.PI/4,0]);
      }
      for(let i=-2;i<=2;i++) box(tx+s*4.88+c*i*1.8,33.6,tz+c*4.88-s*i*1.8,.97,1.25,.65,stone,[0,a,0]);
      add('tip',tx+s*4.9,34.7,tz+c*4.9,.82,3,.82,stone,[0,Math.PI/4+a,0]);
    }
  }
}

// Keep the existing exterior-builder entry point used by the Oxford world.
export {SCHOOL_HOUSE_ID,drawSchoolHouse} from './school-house.js';
export {drawBigSchool as drawAssemblyHall} from './big-school.js';
