// Building masses, gables, mullioned windows and roof furniture are drawn in game metres.
const schoolStone = '#b6a589', wingStone = '#bbaa8d', stone = '#e1cfaa', slate = '#526069';
const glass = ['#536b72','#587780','#6b848b','#455e67','#74909a'];
const metal = '#3c5053';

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
  function gableFront(x,z,w,d,y,rise,col=wingStone) {
    const l=x-w/2, r=x+w/2, a=z-d, t=y+rise;
    surface([[l,y,z],[x,t,z],[r,y,z]],col,'rubble');
    surface([[l-.27,y-.14,z+.28],[x,t+.1,z+.28],[x,t+.1,a],[l-.27,y-.14,a]],slate,'slate');
    surface([[x,t+.1,z+.28],[r+.27,y-.14,z+.28],[r+.27,y-.14,a],[x,t+.1,a]],slate,'slate');
    beam([l-.17,y,z+.31],[x,t+.19,z+.31],.27,.32,stone);
    beam([x,t+.19,z+.31],[r+.17,y,z+.31],.27,.32,stone);
    box(x,t+.45,z+.29,.25,.67,.3,stone);
  }
  function chimney(x,z,y) {
    box(x,y+1.65,z,1.47,3.3,1.03,'#ac7058',null,'masonry');
    box(x,y+3.18,z,1.67,.33,1.24,stone);
    for(const dx of [-.43,.36]) {
      add('round',x+dx,y+3.77,z,.23,.9,.23,'#a26147');
      add('round',x+dx,y+4.18,z,.29,.17,.29,'#a9694f');
    }
  }
  function cupola(x,z,y) {
    box(x,y,z,3.75,.48,3.75,stone);
    box(x,y+1.35,z,3,2.5,3,'#ccbc99');
    for (let side=0;side<4;side++) {
      const a=side*Math.PI/2, c=Math.cos(a), s=Math.sin(a);
      const fx=x+s*1.55, fz=z+c*1.55;
      const faceRot=[Math.PI*.5,a,0,'YXZ'];
      add('disc',fx,y+1.25,fz,.89,.1,.89,metal,faceRot);
      add('disc',fx+s*.07,y+1.25,fz+c*.07,.74,.08,.74,'#e9dfc6',faceRot);
      const p=(u,v)=>[fx+c*u+s*.14,y+1.25+v,fz-s*u+c*.14];
      for(let i=0;i<12;i++) {
        const rad=i*Math.PI/6;
        beam(p(Math.sin(rad)*.59,Math.cos(rad)*.59),p(Math.sin(rad)*.67,Math.cos(rad)*.67),.035,.036,metal);
      }
      beam(p(0,0),p(-.38,.18),.065,.065,metal); beam(p(0,0),p(.12,.5),.06,.06,metal);
    }
    box(x,y+2.7,z,3.5,.33,3.5,stone);
    add('hex',x,y+3.38,z,1.22,1.2,1.22,'#424f4f');
    for (const dx of [-1,1]) for (const dz of [-1,1]) box(x+dx,y+3.43,z+dz,.25,1.4,.25,stone);
    add('cone',x,y+4.13,z,1.95,.6,1.95,'#515d59');
    add('crown',x,y+4.8,z,1.18,1.05,1.18,'#697773');
    add('cone',x,y+5.85,z,.67,1.65,.67,'#52635f');
    box(x,y+7.1,z,.085,1.4,.085,'#414e4d');
    box(x+.25,y+7.52,z,.8,.13,.09,'#b69a62');
  }
  if (kind === 'school-house') {
    const x=0,z=0,w=54,d=15,h=12.2;
    box(x,h/2,z,w,h,d,schoolStone,null,'rubble');
    box(x,.45,z,w+.4,.85,d+.4,'#bdac91',null,'masonry');
    for(const y of [4.1,8.13,12.06]) box(x,y,z,w+.4,.20,d+.4,stone);
    for(const side of [-1,1]) {
      box(x,11.80,z+side*(d/2+.22),w+.60,.14,.32,'#514f43');
      for(const dx of [-23,10.7,23]) {
        const pipeZ=z+side*(d/2+.30);
        add('round',x+dx,5.86,pipeZ,.075,11.37,.075,metal);
        for(const y of [1.1,4.35,8.35]) box(x+dx,y,pipeZ,.20,.065,.19,'#686759');
      }
    }
    roofX(x,z,w+1.2,d+1.2,h,5.9);
    for(const dx of [-25,-20,-14,-7.6,-3.8,3.8,7.6,14,20,25]) {
      for(const side of [-1,1]) for(const [i,y] of [2.18,6.08,10.12].entries())
        windowAt(x+dx,y,z+side*(d/2+.12),2.4,2.45,side===1?0:Math.PI,3,i+Math.floor(dx));
    }
    // Three front projections break up the long slate ridge and give the formation its silhouette.
    for (const [i,dx] of [-18,0,18].entries()) {
      const bx=x+dx, width=i===1?8.7:7.6, depth=i===1?4.05:3, bz=z+d/2+depth;
      box(bx,h/2,bz-depth/2,width,h,depth,wingStone,null,'rubble');
      for(const y of [4.1,8.13]) box(bx,y,bz-depth/2,width+.23,.2,depth+.32,stone);
      gableFront(bx,bz,width,11.3,h,i===1?5.9:4.8);
      for(const y of [6.14,10.15]) windowAt(bx,y,bz+.1,width*.64,2.55,0,4,i);
      windowAt(bx,13.62,bz+.1,width*.33,1.67,0,2,i+1);
      if(i===1) {
        box(bx,2.05,bz+.15,3.71,4.1,.36,stone);
        box(bx,1.82,bz+.37,3.05,3.65,.18,'#634d41');
        for(const off of [-.71,.71]) {
          box(bx+off,2.52,bz+.5,.95,1.42,.08,'#4a6264');
          box(bx+off,1.18,bz+.5,.95,.75,.08,'#79604b');
        }
        box(bx,.11,bz+1,4.25,.22,1.5,'#d4c2a3');
      } else windowAt(bx,2.19,bz+.1,width*.64,2.55,0,4,i+2);
      for(const scale of [-1,1]) for(let level=0;level<9;level++)
        box(bx+scale*(width*.5-.2),.98+level*1.38,bz+.09,.47,.46,.27,stone);
    }
    for(const s of [-1,1]) {
      for(const oz of [-4.4,0,4.4]) for(const y of [2.18,6.08,10.12])
        windowAt(x+s*w/2,y,z+oz,2.35,2.45,s*Math.PI/2,3,Math.floor(oz));
      for(const dx of [-19,-4,13]) chimney(x+dx,z+s*3.5,15.15);
    }
    cupola(x+.05,z,18.2);

  } else if (kind === 'pavilion') {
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

// Concrete ribs and glazing follow the mapped polygon of the 1960s assembly hall.
export function drawAssemblyHall(art,ring,center) {
  const {box,surface} = art;
  const cx=center.x,cz=center.z;
  const roof=ring.map(([x,z])=>[cx+(x-cx)*1.045,cz+(z-cz)*1.045]);
  for (let i=0;i<ring.length;i++) {
    const j=(i+1)%ring.length;
    const [ax,az]=ring[i], [bx,bz]=ring[j];
    const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
    if(length<.04) continue;
    const [x,z]=[(ax+bx)/2,(az+bz)/2];
    const angle=-Math.atan2(dz,dx);
    let nx=dz/length,nz=-dx/length;
    if((x-cx)*nx+(z-cz)*nz<0){nx=-nx;nz=-nz;}
    const strip=(y,h,depth,col,offset=0)=>box(x+nx*offset,y,z+nz*offset,length,h,depth,col,[0,angle,0]);
    strip(3.58,7.16,.30,'#aa755b');
    strip(7.54,.85,.32,'#53676b');
    strip(8.12,.38,.7,'#cdbfa7');
    box(ax,3.98,az,.64,7.96,.64,'#d5c6ad',[0,angle,0]);
    const bays=Math.max(1,Math.round(length/3.0));
    for(let k=0;k<bays;k++) {
      const t=(k+.5)/bays, fx=ax+t*dx, fz=az+t*dz;
      const pane=(y,h,w,depth,offset,col)=>box(fx+nx*offset,y,fz+nz*offset,w,h,depth,col,[0,angle,0]);
      const w=Math.min(1.68,length/bays*.61);
      pane(3.65,4.42,w+.19,.19,.16,'#cbbba0');
      pane(3.65,4.22,w,.11,.29,glass[(i+k)%glass.length]);
      pane(3.92,.075,w,.11,.38,'#bcb799');
    }
    const [u,v]=roof[i], [m,n]=roof[j];
    surface([[u,8.28,v],[m,8.28,n],[cx,8.95,cz]],'#687476','slate');
  }
}
