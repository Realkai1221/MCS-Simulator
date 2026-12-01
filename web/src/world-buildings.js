// Building masses, gables, mullioned windows and roof furniture are drawn in game metres.
const schoolStone = '#b6a589', stone = '#e1cfaa', slate = '#526069';
const glass = ['#536b72','#587780','#6b848b','#455e67','#74909a'];

export function drawBuildingModel(art, kind) {
  const { box, add, beam, surface } = art;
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
  function roofX(x,z,w,d,y,rise,col=slate,wall=schoolStone) {
    const l=x-w/2, r=x+w/2, a=z-d/2, b=z+d/2, top=y+rise;
    surface([[l,y,a],[r,y,a],[r,top,z],[l,top,z]],col,'slate');
    surface([[l,top,z],[r,top,z],[r,y,b],[l,y,b]],col,'slate');
    for(const xx of [l+.22,r-.22]) surface([[xx,y,a+.25],[xx,top,z],[xx,y,b-.25]],wall,'masonry');
    box(x,top,z,w,.22,.26,'#4b5354');
    for(const zz of [a,b]) box(x,y,zz,w,.19,.24,'#584b43');
  }
  function chimney(x,z,y) {
    box(x,y+1.65,z,1.47,3.3,1.03,'#ac7058',null,'masonry');
    box(x,y+3.18,z,1.67,.33,1.24,stone);
    for(const dx of [-.43,.36]) {
      add('round',x+dx,y+3.77,z,.23,.9,.23,'#a26147');
      add('round',x+dx,y+4.18,z,.29,.17,.29,'#a9694f');
    }
  }
  if (kind === 'pavilion') {
    // The field pavilion faces the river and playing field, with a shallow timber veranda.
    const px=0,pz=0,pw=24,pd=11;
    box(px,2.25,pz,pw,4.5,pd,'#d8c7a5');
    roofX(px,pz,pw+1.75,pd+1.75,4.62,3.1,'#536663','#cebc9c');
    for(let n=-2;n<=2;n++) {
      if(n!==0) windowAt(px+n*4.5,2.35,pz-5.59,2.85,2.2,Math.PI,3,n,'#f0e3c9');
      else box(px,1.45,pz-5.61,2.12,2.9,.15,'#50645a');
    }
    for(let i=0;i<13;i++) box(px, .33+i*.31,pz+5.54,24,.04,.08,'#baaa91');
    box(px,.18,pz-7.35,pw+1,.36,4,'#ac8b69');
    box(px,3.61,pz-7.55,pw+1,.22,5.1,'#526760',[-.14,0,0]);
    for(let i=-3;i<=3;i++) {
      const xx=px+3.85*i;
      box(xx,1.77,pz-9.3,.22,3.55,.22,'#f0e6cd');
      for(const side of [-1,1]) beam([xx,2.76,pz-9.3],[xx+side*.73,3.42,pz-9.3],.13,.13,'#f0e6cd');
      if(i<3 && i!==-1 && i!==0) {
        box(xx+1.925,1.27,pz-9.3,3.85,.14,.17,'#ece1c4');
        for(let j=1;j<7;j++) box(xx+j*.54,.78,pz-9.3,.075,.89,.075,'#ede2c8');
      }
    }
    for(const s of [-1,1]) for(const zz of [-2.3,2.3]) windowAt(px+s*pw/2,2.1,pz+zz,2.5,1.95,s*Math.PI/2,2);
    chimney(px+7,pz+1,6.2);

  } else if (kind === 'tower-view') {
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
