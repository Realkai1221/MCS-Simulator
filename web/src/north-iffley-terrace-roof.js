// Nos. 1–15 are one mapped outline. The 2020 last-return survey resolves separate
// ridges and the changes of height down the rear additions. Model y=0 is 59.626 m ODN.
export function drawTerraceRoof(art,record,frame,units) {
  const {face,box,beam,point}=frame;
  const origin=point(0,0,0), along=point(1,0,0), inward=point(0,1,0);
  const ring=record.r[0];
  const outline=[];
  for(let i=0;i<ring.length;i+=2) {
    const x=ring[i]-origin[0],z=ring[i+1]-origin[2];
    outline.push([x*(along[0]-origin[0])+z*(along[2]-origin[2]),
      x*(inward[0]-origin[0])+z*(inward[2]-origin[2])]);
  }
  // OSM rings may start at any vertex and run in either direction. Start at
  // the street's NW corner and follow its short flank into the garden.
  if(outline.length>1 && Math.hypot(outline[0][0]-outline.at(-1)[0],outline[0][1]-outline.at(-1)[1])<.01) outline.pop();
  const count=outline.length;
  const first=outline.reduce((best,p,i)=>Math.hypot(...p)<Math.hypot(...outline[best])?i:best,0);
  const step=outline[(first+1)%count][1]>outline[(first+count-1)%count][1]?1:-1;
  const corner=outline.map((_,i)=>outline[(first+step*i+count)%count]);
  const slate=['#5d6168','#63636c','#575d62','#62646a','#615f65','#5b6268','#625f66','#62636b'];
  const rearEaves=[10.95,10.93,10.10,9.82,7.95,9.77,8.76,8.15];
  const skirt=-1.04;
  const mix=(a,b,t)=>a+(b-a)*t;
  const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  function wall(a,b,lowA,lowB,topA,topB,colour) {
    if(Math.abs(topA-lowA)+Math.abs(topB-lowB)<.003) return;
    const pts=[[...a,lowA],[...b,lowB],[...b,topB],[...a,topA]];
    if(Math.abs(topA-lowA)<.001) pts.pop();
    else if(Math.abs(topB-lowB)<.001) pts.splice(1,1);
    face(pts,colour,'masonry');
  }
  // Follow the rear wall behind each projection; intermediate rings in the
  // OSM outline run out and back around a wing rather than across the garden.
  const knots=[2,3,6,7,12,13,16,17,22,23].map(i=>corner[i]);
  function backV(u) {
    const i=knots.findIndex(p=>p[0]>=u);
    if(i===0) return knots[0][1];
    if(i<0) return knots[knots.length-1][1];
    const [a,b]=[knots[i-1],knots[i]];
    return mix(a[1],b[1],(u-a[0])/(b[0]-a[0]));
  }
  const start=units[0].lo, end=units[units.length-1].hi;
  function edgeU(u,v) {
    if(Math.abs(u-start)<.001) return mix(start,corner[2][0],
      Math.max(0,(v-units[0].front)/(corner[2][1]-units[0].front)));
    if(Math.abs(u-end)<.001) return mix(end,corner[23][0],
      Math.max(0,(v-units[units.length-1].front)/(corner[23][1]-units[units.length-1].front)));
    return u;
  }
  const section=(u,v)=>[edgeU(u,v),v];
  function profile(unit,v,rear,backHeight) {
    if(v<=unit.front) return unit.eave;
    if(v<=unit.ridgeV) return mix(unit.eave,unit.ridge,(v-unit.front)/(unit.ridgeV-unit.front));
    return mix(unit.ridge,backHeight,(v-unit.ridgeV)/(rear-unit.ridgeV));
  }
  for(const [i,unit] of units.entries()) {
    const {lo,hi,eave,ridge,front,ridgeV,brick}=unit;
    const cuts=[lo,...knots.slice(1,-1).map(q=>q[0]).filter(u=>u>lo+.001&&u<hi-.001),hi];
    for(let j=1;j<cuts.length;j++) {
      const u0=cuts[j-1],u1=cuts[j],rear0=backV(u0),rear1=backV(u1);
      const p0=section(u0,front),p1=section(u1,front);
      const r0=section(u0,ridgeV),r1=section(u1,ridgeV);
      const b0=section(u0,rear0),b1=section(u1,rear1),backHeight=rearEaves[i];
      face([[...p0,eave],[...p1,eave],[...r1,ridge],[...r0,ridge]],slate[i],'slate');
      face([[...r0,ridge],[...r1,ridge],[...b1,backHeight],[...b0,backHeight]],slate[i],'slate');
      wall(b1,b0,skirt,skirt,backHeight,backHeight,brick);
      beam([...b0,backHeight],[...b1,backHeight],.11,.11,'#514e4a');
    }
    beam([...section(lo,ridgeV),ridge+.03],[...section(hi,ridgeV),ridge+.03],.12,.13,'#766e68');
  }

  // The outside ends slope in plan. Across an internal party wall, only the
  // portion exposed by different roof pitches and levels needs a brick face.
  for(const [unit,u,i] of [[units[0],start,0],[units[units.length-1],end,units.length-1]]) {
    const runs=[unit.front,unit.ridgeV,backV(u)], top=[unit.eave,unit.ridge,rearEaves[i]];
    for(let j=1;j<runs.length;j++) wall(section(u,runs[j-1]),section(u,runs[j]),skirt,skirt,top[j-1],top[j],unit.brick);
  }
  for(let i=1;i<units.length;i++) {
    const a=units[i-1],b=units[i],u=b.lo,rear=backV(u);
    const cuts=[...new Set([a.front,b.front,a.ridgeV,b.ridgeV,rear])].sort((x,y)=>x-y);
    for(let j=1;j<cuts.length;j++) {
      const v0=cuts[j-1],v1=cuts[j],mid=(v0+v1)/2;
      const aY=v=>mid<a.front?skirt:profile(a,v,rear,rearEaves[i-1]);
      const bY=v=>mid<b.front?skirt:profile(b,v,rear,rearEaves[i]);
      const d0=aY(v0)-bY(v0),d1=aY(v1)-bY(v1);
      const boundary=d0*d1<0?[v0,mix(v0,v1,d0/(d0-d1)),v1]:[v0,v1];
      for(let k=1;k<boundary.length;k++) {
        const vs=boundary[k-1],ve=boundary[k],left=aY((vs+ve)/2)>bY((vs+ve)/2);
        if(ve-vs<.001) continue;
        wall([u,vs],[u,ve],Math.min(aY(vs),bY(vs)),Math.min(aY(ve),bY(ve)),
          Math.max(aY(vs),bY(vs)),Math.max(aY(ve),bY(ve)),left?a.brick:b.brick);
      }
    }
  }

  // Each return uses its own measured corners. Extending the main block to
  // maximum depth would fill the narrow garden slots between these roofs.
  function addition(l,r,farL,farR,eave,peak,brick,boxes=0) {
    const ridgeL=between(l,r,.5),ridgeR=between(farL,farR,.5);
    face([[...l,eave],[...ridgeL,peak],[...ridgeR,peak],[...farL,eave]],'#656368','slate');
    face([[...ridgeL,peak],[...r,eave],[...farR,eave],[...ridgeR,peak]],'#5f5e63','slate');
    wall(l,farL,skirt,skirt,eave,eave,brick);
    wall(farR,r,skirt,skirt,eave,eave,brick);
    wall(farL,ridgeR,skirt,skirt,eave,peak,brick);
    wall(ridgeR,farR,skirt,skirt,peak,eave,brick);
    if(boxes) {
      const [u,v]=between(farL,farR,.5);
      for(let j=0;j<boxes;j++) {
        const y=1.87+j*2.53;
        box(u,v+.033,y,.89,.073,1.16,'#c7bfae');
        box(u,v+.076,y,.73,.033,1.01,'#748084','glass');
        box(u,v+.105,y+.06,.72,.025,.053,'#d5cdbc');
      }
    }
  }
  function stem(l,r,farL,farR,shoulder,highEave,highPeak,lowEave,lowPeak,brick) {
    const midL=between(l,farL,(shoulder-l[1])/(farL[1]-l[1]));
    const midR=between(r,farR,(shoulder-r[1])/(farR[1]-r[1]));
    addition(l,r,midL,midR,highEave,highPeak,brick);
    addition(midL,midR,farL,farR,lowEave,lowPeak,brick,lowEave>1.9?1:0);
  }
  const foot=u=>[u,backV(u)];
  addition(corner[3],corner[6],corner[4],corner[5],7.78,8.30,units[2].brick,2);
  addition(corner[7],foot(corner[9][0]),corner[8],corner[9],9.12,10.28,units[3].brick,2);
  stem(foot(corner[9][0]),corner[12],corner[10],corner[11],14.45,5.02,7.01,1.90,2.06,units[4].brick);
  stem(corner[13],corner[16],corner[14],corner[15],14.12,9.62,11.22,4.11,4.25,units[5].brick);
  stem(corner[17],foot(corner[19][0]),corner[18],corner[19],15.38,5.74,6.72,3.16,3.86,units[6].brick);
  addition(foot(corner[19][0]),corner[22],corner[20],corner[21],6.41,7.55,units[7].brick,2);

  // The 5/7 buff stack and the narrower red stack beyond No. 9 are visible
  // in the No. 7 entrance photograph. The next party stack is clear in the DSM.
  const stacks=[[16.90,6.64,14.57,.76,1.67,'#a49271'],
    [27.78,7.66,11.68,.50,1.86,'#966749'],[33.36,6.05,12.03,.68,1.40,'#8a674f']];
  for(const [u,v,h,w,d,brick] of stacks) {
    box(u,v,h-.84,w,d,1.72,brick,'masonry');
    box(u,v,h+.045,w+.13,d+.14,.16,'#8b6b57','masonry');
    for(let j=-1;j<=1;j++) {
      const pv=v+j*.42;
      const [x,y,z]=point(u,pv,h+.30);
      art.add('round',x,y,z,.13,.41,.13,'#a07553');
    }
  }
}
