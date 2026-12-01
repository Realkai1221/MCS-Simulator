import { Color } from 'three';

const linear = hex => new Color(hex).toArray();
const trim=linear('#ddd2b9'), shadow=linear('#887d70'), glass=linear('#576973');
const redBrick=linear('#a6634e'), darkBrick=linear('#8a5c4b'), firedClay=linear('#af7057');
const doors=['#454f54','#455b54','#764f49','#575464'].map(linear);

// The builder already batches each street into its surrounding city mesh.
// Model openings in the wall itself so the reveal is visible from the pavement.
export function streetElevation(builder, a, b, height, wall, front, seed) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
  const tx=dx/length, tz=dz/length;
  function world([u,y,d]) { return [a[0]+tx*u+tz*d,y,a[1]+tz*u-tx*d]; }
  function quad(local,col,style=0,light=0) {
    const p=local.map(world);
    const ab=p[1].map((n,i)=>n-p[0][i]), ac=p[2].map((n,i)=>n-p[0][i]);
    const nx=ab[1]*ac[2]-ab[2]*ac[1], ny=ab[2]*ac[0]-ab[0]*ac[2], nz=ab[0]*ac[1]-ab[1]*ac[0];
    const size=Math.hypot(nx,ny,nz);
    if (size<1e-8) return;
    for (const i of [0,1,2,0,2,3]) {
      // Glazing uses normalised pane coordinates. Brickwork uses local metres.
      const u=style===4 ? Number(i>=2) : local[i][0];
      const v=style===4 ? Number(i===1 || i===2) : local[i][1];
      builder.v(...p[i],nx/size,ny/size,nz/size,col,u,v,light,style,height);
    }
  }
  function panel(l,r,bottom,top,d,col,style=0,light=0) {
    if (r>l && top>bottom) quad([[l,bottom,d],[l,top,d],[r,top,d],[r,bottom,d]],col,style,light);
  }
  function moulding(l,r,bottom,top,depth,col) {
    panel(l,r,bottom,top,depth,col);
    quad([[l,top,depth],[l,top,0],[r,top,0],[r,top,depth]],col);
    quad([[l,bottom,0],[l,bottom,depth],[r,bottom,depth],[r,bottom,0]],shadow);
    quad([[l,bottom,0],[l,top,0],[l,top,depth],[l,bottom,depth]],col);
    quad([[r,bottom,depth],[r,top,depth],[r,top,0],[r,bottom,0]],col);
  }
  const levelHeight=height/front.levels;
  const wallStyle=front.finish==='brick' ? 3 : 0;
  const units=front.units;
  const firstWidth=front.doubleFrontedEnd ? Math.min(7.4,length*.3) : length/units;
  const regularWidth=units>1 ? (length-firstWidth)/(units-1) : length;
  if(front.shop) {
    const timber=doors[seed%doors.length], d=-.15, rail=levelHeight-.47;
    const jamb=.19, doorWidth=1.02, doorEnd=jamb+doorWidth;
    panel(0,length,0,levelHeight,d,timber);
    panel(jamb+.10,doorEnd-.10,.48,rail-.17,d+.013,glass,4,1);
    panel(doorEnd+.17,length-jamb,.55,rail-.06,d+.013,glass,4,1);
    for(const u of [0,doorEnd,length-jamb]) moulding(u,u+jamb,0,rail,.09,timber);
    moulding(0,length,.04,.49,.055,timber);
    panel(jamb,doorEnd,.035,.55,.06,timber);
    moulding(0,length,rail,levelHeight-.08,.13,timber);
    moulding(0,length,levelHeight-.14,levelHeight-.05,.17,trim);
  }
  for(let unit=0;unit<units;unit++) {
    const doubleFronted=front.doubleFrontedEnd && unit===0;
    const width=unit===0 ? firstWidth : regularWidth;
    const bays=doubleFronted || width>7.5 ? 3 : 2, bayWidth=width/bays;
    const offset=unit===0 ? 0 : firstWidth+(unit-1)*regularWidth;
    const doorBay=doubleFronted ? 1 : (seed+unit)%2 ? 0 : bays-1;
    for(let bay=0;bay<bays;bay++) {
      const start=offset+bay*bayWidth, end=start+bayWidth, mid=(start+end)/2;
      for(let row=front.shop ? 1 : 0;row<front.levels;row++) {
        const door=row===0 && bay===doorBay;
        const width=Math.min(door ? 1.05 : 1.35, bayWidth*.69);
        const l=mid-width/2, r=mid+width/2, floor=row*levelHeight;
        const sill=floor+(door ? .07 : Math.min(.83,levelHeight*.23));
        const head=Math.min(floor+levelHeight-.35,sill+(door ? 2.12 : Math.min(1.73,levelHeight*.56)));
        panel(start,l,floor,floor+levelHeight,0,wall,wallStyle);
        panel(r,end,floor,floor+levelHeight,0,wall,wallStyle);
        panel(l,r,floor,sill,0,wall,wallStyle);
        panel(l,r,head,floor+levelHeight,0,wall,wallStyle);
        const depth=door ? -.22 : -.14;
        quad([[l,sill,0],[l,head,0],[l,head,depth],[l,sill,depth]],shadow);
        quad([[r,sill,depth],[r,head,depth],[r,head,0],[r,sill,0]],shadow);
        quad([[l,head,0],[r,head,0],[r,head,depth],[l,head,depth]],shadow);
        quad([[l,sill,depth],[r,sill,depth],[r,sill,0],[l,sill,0]],trim);
        if(front.redDressings) {
          panel(l-.12,l,sill,head,.014,redBrick,3);
          panel(r,r+.12,sill,head,.014,redBrick,3);
        }
        moulding(l-.085,r+.085,head,head+.13,.055,front.redDressings ? redBrick : trim);
        if(door) {
          const color=doors[(seed+unit)%doors.length];
          panel(l,r,sill,head,depth,color);
          panel(l+.10,r-.10,head-.37,head-.075,depth+.01,glass,4,0);
          for(const u of [l+.11,mid+.045]) {
            panel(u,u+width*.30,sill+.21,head-.57,depth+.012,color.map(n=>n*.65));
          }
        } else {
          panel(l,r,sill,head,depth,trim);
          const inset=.06;
          panel(l+inset,r-inset,sill+inset,head-inset,depth+.008,glass,4,Number((seed+unit*7+bay*3+row)%5===0));
          moulding(l-.095,r+.095,sill-.09,sill,.105,trim);
        }
      }
    }
  }
  if(front.redDressings) panel(0,length,levelHeight-.20,levelHeight-.04,.018,redBrick,3);
  moulding(.02,length-.02,height-.13,height-.035,.095,trim);
}

// Split each footprint triangle on the measured ridge. Clipping triangles
// individually preserves concave outlines and holes in the triangulated shell.
export function roofSurface(fit) {
  const [x,z,dx,dz]=fit.ridge;
  const side=p=>(p[0]-x)*dz-(p[1]-z)*dx;
  function elevation(p) {
    const d=side(p);
    if(d<0 && fit.rear) {
      const [depth,height]=fit.rear;
      return fit.peak+(height-fit.peak)*Math.min(-d/depth,1);
    }
    return fit.peak-fit.slope*Math.abs(d);
  }
  return {side,elevation,ridge:fit.ridge,stacks:fit.stacks,cuts:fit.rear ? [-fit.rear[0],0] : [0]};
}

function chimney(builder, profile, [x,z,height]) {
  const [,,dx,dz]=profile.ridge, base=profile.elevation([x,z]);
  const point=(u,v)=>[x+u*dx-v*dz,z+u*dz+v*dx];
  function course(width,depth,bottom,top,color) {
    const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>point(u*width/2,v*depth/2));
    builder.walls(ring,base+bottom,base+top,color);
    builder.flat([ring],base+top,color);
  }
  course(1.04,.54,-.44,height-.31,darkBrick);
  course(1.15,.64,height-.41,height-.26,redBrick);
  for(const offset of [-.25,.25]) {
    const pot=Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4;
      return point(offset+.137*Math.cos(a),.137*Math.sin(a));
    });
    builder.walls(pot,base+height-.27,base+height,firedClay);
    builder.flat([pot],base+height,darkBrick);
  }
}

export function surveyedRoof(builder, rings, triangulation, profile, roof, wall) {
  const {side,elevation,cuts}=profile;
  const vertex=p=>[p[0],elevation(p),p[1]];
  function intersection(a,b,sa,sb) {
    const t=sa/(sa-sb);
    return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
  }
  const {all,tris}=triangulation;
  for (const tri of tris) {
    let faces=[tri.map(i=>[all[i].x,all[i].y])];
    for (const cut of cuts) {
      const split=[];
      for(const points of faces) for(const sign of [-1,1]) {
        const half=[];
        for(let i=0;i<points.length;i++) {
          const a=points[i], b=points[(i+1)%points.length];
          const sa=(side(a)-cut)*sign, sb=(side(b)-cut)*sign;
          if(sa>=0) half.push(a);
          if(sa*sb<0) half.push(intersection(a,b,sa,sb));
        }
        if(half.length>=3) split.push(half);
      }
      faces=split;
    }
    for(const face of faces) for(let i=2;i<face.length;i++)
      builder.tri(vertex(face[0]),vertex(face[i-1]),vertex(face[i]),roof,null,false,profile.ridge);
  }
  for (const ring of rings) for(let i=0;i<ring.length;i++) {
    const a=ring[i], b=ring[(i+1)%ring.length], sa=side(a), sb=side(b);
    const facadeHeight=Math.min(elevation(a),elevation(b));
    const between=cuts.filter(c=>(sa-c)*(sb-c)<0);
    if(sa>sb) between.reverse();
    const edge=[a,...between.map(c=>intersection(a,b,sa-c,sb-c)),b];
    for(let j=1;j<edge.length;j++) {
      const p=edge[j-1], q=edge[j], vp=vertex(p), vq=vertex(q);
      const lowP=[p[0],facadeHeight,p[1]], lowQ=[q[0],facadeHeight,q[1]];
      const inside=[(p[0]+q[0])*.5-(q[1]-p[1]),facadeHeight,(p[1]+q[1])*.5+(q[0]-p[0])];
      builder.tri(lowP,vp,vq,wall,inside);
      builder.tri(lowP,vq,lowQ,wall,inside);
    }
  }
  for(const stack of profile.stacks || []) chimney(builder,profile,stack);
}
