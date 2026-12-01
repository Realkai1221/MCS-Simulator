// Bridge-facing range of School House, now the Junior School. Distances are
// measured along the north-east elevation from its north-west gable end.
// Oxford's conservation appraisal fig. 22 and N Chadwick's 2014 photograph
// show the canted bay. A period postcard from Magdalen Bridge shows the three
// cross-gables. See data/junior-school.md for the photographs and survey.
const stone='#c5b69c', dressing='#d5c6a7', weathered='#a39780', slate='#646c6e';

function crossGable(f,centre,halfWidth,peak) {
  // The north wall drifts from v=32.74 to 31.96 along the existing roof.
  // Tie the two valleys into its existing slate plane, terminating the
  // cross-ridge on the old ridge rather than running over the far slope.
  const ridgeDepth=s=>32.74-.0364*s-29.43;
  const eave=s=>13.4-.93*ridgeDepth(s);
  const left=centre-halfWidth, right=centre+halfWidth;
  const crown=[centre,peak,.03], back=[centre,13.4,-ridgeDepth(centre)];
  f.face([[left,eave(left),.03],[right,eave(right),.03],crown],stone,'rubble');
  for(const s of [left,right]) {
    f.face([[s,eave(s),.03],crown,back],slate,'slate');
    f.beam([s,eave(s)+.025,.075],[centre,peak+.025,.075],.09,dressing);
  }
  // Paired attic lights sit under individual drip moulds.
  const h=1.15, y=peak-1.66, w=1.15;
  f.box(centre,y,.067,w+.20,h+.19,.12,dressing);
  f.box(centre,y,.139,w,h,.038,'#63767a','glass');
  f.box(centre,y,.162,.092,h+.02,.065,dressing);
  f.box(centre,y-h/2-.07,.111,w+.32,.11,.21,weathered);
  f.box(centre,y+h/2+.10,.115,w+.30,.10,.22,dressing);
}

export function drawJuniorSchoolOriel(f) {
  // SP50nw last-return peaks along the street eave, independent of the
  // cross-gables on Cowley Place. Spacing and ridge heights are in metres.
  crossGable(f,5.7,2.36,13.58);
  crossGable(f,12.8,2.73,13.78);
  crossGable(f,19.8,1.60,13.24);

  const centre=12.8, width=3.20, cheek=.60, projection=.78;
  function outline(y,w,p) {
    return [[centre-w/2,y,.008],[centre-w/2+cheek,y,p],
      [centre+w/2-cheek,y,p],[centre+w/2,y,.008]];
  }
  function band(low,high,w0,w1,p0,p1,colour,material) {
    const a=outline(low,w0,p0), b=outline(high,w1,p1);
    for(let i=0;i<3;i++)f.face([a[i],a[i+1],b[i+1],b[i]],colour,material);
  }
  // The lower dressed surround is shallow at street level. The sill steps
  // forward under two stacked storeys of canted, mullioned casements.
  band(-.35,3.15,3.0,3.0,.19,.19,stone,'masonry');
  // The garden view shows a weathered plinth, a hood mould and a shallow
  // arched panel directly beneath the projecting bay.
  band(.15,.28,3.15,3.15,.27,.27,weathered);
  band(.28,.35,3.15,3.0,.27,.19,dressing);
  const hoodY=2.62;
  f.box(centre,1.51,.198,1.32,1.94,.035,weathered,'masonry');
  f.box(centre,1.53,.228,1.08,1.68,.035,stone,'masonry');
  for(const s of [-.71,.71])f.box(centre+s,1.58,.215,.11,2.10,.115,dressing);
  f.box(centre,hoodY,.25,1.72,.13,.18,dressing);
  const archPoint=t=>[centre+.82*Math.cos(t),hoodY+.085+.30*Math.sin(t),.262];
  for(let i=0;i<12;i++)f.beam(archPoint(Math.PI*i/12),archPoint(Math.PI*(i+1)/12),.095,dressing);
  band(3.15,3.50,3.0,width+.16,.19,projection+.08,weathered,'masonry');
  band(3.50,3.67,width+.16,width+.16,projection+.08,projection+.08,dressing);
  band(3.67,3.76,width+.16,width,projection+.08,projection,weathered);
  band(3.76,9.68,width,width,projection,projection,stone,'masonry');

  const corners=outline(0,width,projection);
  for(let i=0;i<3;i++) {
    const [s0,,n0]=corners[i], [s1,,n1]=corners[i+1];
    const ds=s1-s0, dn=n1-n0, length=Math.hypot(ds,dn);
    const yaw=Math.atan2(dn,ds), lights=i===1 ? 2 : 1;
    // Slide each flat pane along its own canted face. These are the same
    // instanced glass and dressing batches used on the original School House.
    function slab(t,y,out,w,h,depth,c,material) {
      f.box(s0+ds*t-dn/length*out,y,n0+dn*t+ds/length*out,w,h,depth,c,material,yaw);
    }
    for(const [sill,head] of [[3.96,6.10],[7.35,9.39]]) {
      const h=head-sill, y=(sill+head)/2;
      slab(.5,y,.018,length-.06,h+.17,.07,dressing);
      slab(.5,y,.066,length-.21,h,.029,'#60747a','glass');
      if(lights===2)slab(.5,y,.093,.11,h+.025,.079,dressing);
      slab(.5,sill+h*.63,.098,length-.14,.098,.083,dressing);
    }
  }
  for(const y of [6.21,7.18,9.65]) {
    band(y,y+.09,width,width+.13,projection,projection+.065,dressing);
    band(y+.09,y+.155,width+.13,width,projection+.065,projection,weathered);
  }
  f.face(outline(9.805,width,projection),'#85877c');
}
