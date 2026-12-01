// Building masses, gables, mullioned windows and roof furniture are drawn in game metres.
const schoolStone = '#b6a589', wingStone = '#bbaa8d', stone = '#e1cfaa', slate = '#526069';
const glass = ['#536b72','#587780','#6b848b','#455e67','#74909a'];
const metal = '#3c5053';

export function drawBuildings(art) {
  const { box, add, beam, surface } = art;
  // Local elevations keep glazing, sills and projecting stonework aligned on every façade.
  function windowAt(x,y,z,w,h,angle=0, lanes=3, tint=0, trim=stone) {
    const c=Math.cos(angle), s=Math.sin(angle);
    const slab=(u,v,n,ww,hh,dd,col)=>box(x+u*c+n*s,y+v,z-u*s+n*c,ww,hh,dd,col,[0,angle,0]);
    slab(0,0,0,w+.22,h+.26,.19,trim);
    slab(0,0,.11,w,h,.09,glass[Math.abs(tint)%glass.length]);
    for(let i=1;i<lanes;i++) slab((i/lanes-.5)*w,0,.17,.095,h+.03,.08,trim);
    slab(0,h*.12,.17,w,.105,.08,trim);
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
  const x=-10,z=-47,w=54,d=15,h=12.2;
  box(x,h/2,z,w,h,d,schoolStone,null,'rubble');
  box(x,.45,z,w+.4,.85,d+.4,'#bdac91',null,'masonry');
  for(const y of [4.1,8.13,12.06]) box(x,y,z,w+.4,.20,d+.4,stone);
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

  // 1960s hexagonal hall: brick infill, pale concrete ribs and a glazed clerestory.
  const hx=51,hz=-49, radius=13.2;
  add('hex',hx,3.65,hz,radius,7.3,radius,'#a27059',null,'masonry');
  add('hex',hx,7.7,hz,radius+.15,.9,radius+.15,'#475e65');
  add('hex',hx,8.45,hz,radius+.74,.65,radius+.74,'#cbbda5');
  add('hex',hx,8.84,hz,radius+.2,.24,radius+.2,'#686e6d');
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, fa=a+Math.PI/6, wallR=radius*Math.cos(Math.PI/6);
    box(hx+Math.sin(a)*radius,4.07,hz+Math.cos(a)*radius,.68,8.1,.68,'#d8c8ab',[0,a,0]);
    for(let j=-2;j<=2;j++) {
      const u=j*2.22, sx=hx+Math.sin(fa)*wallR+u*Math.cos(fa), sz=hz+Math.cos(fa)*wallR-u*Math.sin(fa);
      windowAt(sx,3.83,sz,1.45,4.8,fa,1,i+j,'#c5ae8e');
    }
  }

  // The field pavilion faces the river and playing field, with a shallow timber veranda.
  const px=60,pz=49,pw=24,pd=11;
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

  function range(rx,rz,rw,rd,height,wall,rooftone) {
    box(rx,height/2,rz,rw,height,rd,wall,null,'masonry');
    roofX(rx,rz,rw+.8,rd+.8,height,Math.min(rd*.38,4.9),rooftone,wall);
    for(let i=1;i<=Math.floor(rw/5);i++) for(const side of [-1,1])
      windowAt(rx-rw/2+i*(rw/(Math.floor(rw/5)+1)),height*.51,rz+side*(rd/2+.12),2.4,Math.min(height*.58,3.1),side===1?0:Math.PI,3,i);
  }
  range(-11,-76,48,10,5.9,'#c9bd9f','#656d6b');
  range(84,-59,12,33,6.8,'#b48366','#738782');
  // Distant city panorama; the Great Tower belongs to the College.
  const tx=-75,tz=-124, tw=9.8;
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
  range(-77,-139,61,14,8.6,'#c3ae8b','#7e786c');
  for(let i=0;i<16;i++) {
    const xx=-156+i*21, zz=-165-(i%4)*5;
    const width=14+(i%3)*2.4, height=6+(i%5)*.85;
    range(xx,zz,width,9.7,height,['#ba967a','#bcad8f','#b78d77','#c5ae90'][i%4],'#687072');
    chimney(xx+width*.28,zz,height+2.7);
  }
  for(const [cx,cz,h] of [[-129,-181,21],[-12,-172,26],[116,-164,20]]) {
    box(cx,h/2,cz,5.4,h,5.4,'#c3b398',null,'masonry');
    add('tip',cx,h+5.8,cz,3.5,13,3.5,'#777c77',[0,Math.PI/4,0]);
  }
}
