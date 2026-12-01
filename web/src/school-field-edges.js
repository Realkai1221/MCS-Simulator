// Short spectator-side details composed for the simulator's playing surfaces.
import {centerOfRecord} from './world-data.js';
import {seededRandom} from './world-art.js';

const oak = ['#887659','#958268','#9d8b70','#82755e'];
const chalk = ['#dedac7','#e8e4d1','#d3d2c1','#e4e0cc'];
const leaves = ['#63764f','#6a8451','#768e55','#85995c','#8f9d65'];

function section(terrain, sample) {
  // A post is vertical, while the rails and hedge follow the ground between posts.
  return (t,side=0,height=0) => {
    const [x,z]=sample(t), [ax,az]=sample(t-.0005), [bx,bz]=sample(t+.0005);
    const scale=side/Math.hypot(bx-ax,bz-az);
    const px=x-(bz-az)*scale, pz=z+(bx-ax)*scale;
    return [px,terrain.height(px,pz)+height,pz];
  };
}

function straight(start,end) {
  return t=>[start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t];
}

function yawAt(at,t) {
  const a=at(t-.001), b=at(t+.001);
  return -Math.atan2(b[2]-a[2],b[0]-a[0]);
}

// A long face along local X keeps square posts, sawn boards and their edges
// aligned even where the spectator section curves around the cricket oval.
function board(art,at,t0,t1,offset,height,depth,width,color,material='plain') {
  const a=at(t0,offset,height), b=at(t1,offset,height);
  const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
  art.box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
    Math.hypot(dx,dy,dz),width,depth,color,[0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz))],material);
}

function timberPost(art,at,t,height,width,color) {
  const [x,y,z]=at(t), yaw=yawAt(at,t);
  art.box(x,y+height*.5-.015,z,width,height+.03,width,color,[0,yaw,0],'timber');
  // Four small bevels leave the flat end grain visible from above.
  const half=width/2, inner=half-.018, top=height+.028;
  const px=(u,v,h)=>[x+u*Math.cos(yaw)+v*Math.sin(yaw),y+h,z-u*Math.sin(yaw)+v*Math.cos(yaw)];
  const outer=[[-half,-half],[half,-half],[half,half],[-half,half]].map(([u,v])=>px(u,v,height));
  const cap=[[-inner,-inner],[inner,-inner],[inner,inner],[-inner,inner]].map(([u,v])=>px(u,v,top));
  for(let i=0;i<4;i++) art.surface([outer[i],outer[(i+1)%4],cap[(i+1)%4],cap[i]],color,'timber');
  art.surface(cap,color,'timber');
}

function cricketFence(art,at) {
  const bays=5;
  for(let i=0;i<=bays;i++) {
    const t=i/bays;
    timberPost(art,at,t,.83,.135,chalk[i%chalk.length]);
    if(i===bays) break;
    const next=(i+1)/bays;
    for(const h of [.27,.57]) board(art,at,t,next,.04,h,.045,.07,'#b9baa9','timber');
    for(let j=1;j<=8;j++) {
      const u=t+j/(9*bays), [x,y,z]=at(u,-.018), yaw=yawAt(at,u);
      const paint=chalk[(i*3+j)%chalk.length];
      art.box(x,y+.39,z,.135,.64,.045,paint,[0,yaw,0],'timber');
      // A triangular top gives the pickets their silhouette from the grass.
      const l=at(u-.00475,-.041,.71), r=at(u+.00475,-.041,.71);
      const ll=at(u-.00475,.005,.71), rr=at(u+.00475,.005,.71);
      const back=at(u,.005,.771);
      const front=at(u,-.041,.771);
      art.surface([l,r,front],paint,'timber');
      art.surface([ll,back,rr],paint,'timber');
      art.surface([l,front,back,ll],paint,'timber');
      art.surface([r,rr,back,front],paint,'timber');
    }
  }
}

function postAndRail(art,at) {
  const bays=6;
  for(let i=0;i<=bays;i++) {
    const t=i/bays;
    timberPost(art,at,t,.87,.15,oak[i%oak.length]);
    if(i===bays) break;
    for(const h of [.32,.68]) board(art,at,t,(i+1)/bays,-.065,h,.052,.10,oak[(i+2)%oak.length],'timber');
  }
}

// A clipped hedge has a continuous body and an irregular shoulder. Modelling
// a handful of faces per slice keeps the crown readable when walking past it.
function hedge(art,at,start,end,offset,random) {
  const slices=10;
  let previous;
  for(let i=0;i<=slices;i++) {
    const t=start+(end-start)*i/slices;
    const taper=(i===0 || i===slices) ? .59 : 1;
    const spread=(.42+random()*.10)*taper, top=(.76+random()*.13)*(.75+.25*taper);
    const shift=offset+(random()-.5)*.09;
    const row=[[-spread*.68,.055],[-spread,top*.63],[-spread*.67,top*.95],
      [spread*.12,top+.035],[spread*.78,top*.9],[spread,top*.53],[spread*.69,.055]]
      .map(([s,h])=>at(t,shift+s,h));
    if(previous) {
      for(let j=0;j<row.length-1;j++) {
        const palette=j===0||j===5 ? 0 : j===2||j===3 ? 2 : 1;
        art.surface([previous[j],row[j],row[j+1],previous[j+1]],
          leaves[palette+Math.floor(random()*3)],'grass');
      }
    } else art.surface(row,leaves[0],'grass');
    if(i===slices) art.surface(row,leaves[1],'grass');
    previous=row;
  }
  for(let i=0;i<slices*3;i++) {
    const t=start+(end-start)*(.04+.92*random());
    const [x,y,z]=at(t,offset+(random()>.5?1:-1)*(.30+.12*random()),.54+.24*random());
    art.add('leaf',x,y,z,.16+.08*random(),.09+.07*random(),.16,
      leaves[1+Math.floor(random()*4)],[.12,random()*6,.1]);
  }
}

function courtRail(art,at) {
  // A powder-coated spectator leaning rail with cast feet and lapped collars.
  const paint='#466259', joint='#738277', foot='#68716b', bays=4;
  function tube(start,end,radius,color) {
    const a=at(start,0,.84), b=at(end,0,.84);
    const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
    const rotation=[0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz))-Math.PI/2];
    art.add('hex',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
      radius,Math.hypot(dx,dy,dz),radius,color,rotation);
  }
  for(let i=0;i<=bays;i++) {
    const t=i/bays, [x,y,z]=at(t);
    art.box(x,y+.035,z,.20,.11,.19,foot,[0,yawAt(at,t),0]);
    art.add('hex',x,y+.45,z,.045,.79,.045,paint);
    tube(Math.max(0,t-.011),Math.min(1,t+.011),.049,joint);
    if(i<bays) tube(t,(i+1)/bays,.036,paint);
  }
}

// Two ornamental beds composed for the simulation's Iffley Road view.
export function drawQuinnBeds(art,data,terrain) {
  if(!data.mapFeatures?.some(f=>f.id==='quincentenary')) return [];
  const plots=[[[95.08,122.03],[97.41,126.22]],[[102.28,135.76],[104.76,140.21]]];
  const random=seededRandom(0x5155494e), steel='#48564f', coping='#a39a80';
  return plots.map(([start,end])=>{
    const at=section(terrain,straight(start,end)), halfWidth=.72;
    for(let i=0;i<3;i++) {
      const a=i/3,b=(i+1)/3;
      art.surface([at(a,-halfWidth,.10),at(b,-halfWidth,.10),at(b,halfWidth,.10),at(a,halfWidth,.10)],'#665444');
      for(const side of [-halfWidth,halfWidth]) board(art,at,a,b,side,.095,.10,.15,coping);
    }
    for(const t of [0,1]) {
      const [x,y,z]=at(t);
      art.box(x,y+.095,z,.10,.15,2*halfWidth+.10,coping,[0,yawAt(at,t),0]);
    }
    hedge(art,at,.065,.935,.10,random);
    // A short open iron rail with ball-topped ends fronts each individual bed.
    const side=-.55;
    for(const h of [.26,.55]) board(art,at,.07,.93,side,h,.035,.035,steel);
    for(let i=0;i<=12;i++) {
      const t=.07+.86*i/12, endPost=i===0 || i===12;
      const [x,y,z]=at(t,side), h=endPost ? .75 : .63, width=endPost ? .065 : .032;
      art.box(x,y+(.12+h)/2,z,width,h-.12,width,steel,[0,yawAt(at,t),0]);
      if(endPost) art.add('leaf',x,y+h+.034,z,.054,.054,.054,'#68746a');
    }
    const ring=[[0,-halfWidth],[1,-halfWidth],[1,halfWidth],[0,halfWidth]].map(([t,s])=>{
      const [x,,z]=at(t,s);
      return [x,z];
    });
    return [ring];
  });
}

export function drawSchoolFieldEdges(art,data,terrain) {
  const field=data.areas.find(a=>a.id==='w3662793');
  const random=seededRandom(0x50495443);
  if(field) {
    const {x,z}=centerOfRecord(field), c=Math.cos(-.32), s=Math.sin(-.32);
    // Follow the simulator's mown oval, with room beyond its chalk boundary.
    const oval=(start,end)=>section(terrain,t=>{
      const a=(start+(end-start)*t)*Math.PI/180, u=64.5*Math.cos(a), v=61.5*Math.sin(a);
      return [x+u*c-v*s,z+u*s+v*c];
    });
    cricketFence(art,oval(23,36));
    const side=oval(78,94);
    postAndRail(art,side);
    hedge(art,side,.13,.68,-1.15,random);
  }
  if(data.mapFeatures?.some(f=>f.id==='milham-ford')) {
    courtRail(art,section(terrain,straight([23.8,175],[33.1,169.5])));
  }
  if(data.mapFeatures?.some(f=>f.id==='christ-church-sports-ground')) {
    const lawn=section(terrain,straight([44.4,219.6],[56.9,212.2]));
    hedge(art,lawn,0,.39,0,random);
    hedge(art,lawn,.67,1,-.13,random);
  }
}
