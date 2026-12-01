import { bounds, bridges, buildings, landmarks, paths, pitch, riverCenter, riverHalfWidth, spawn } from './world-data.js';
import { makeArt, seededRandom } from './world-art.js';
import { drawBuildings } from './world-buildings.js';

const river = [];
for (let x=-200; x<=200; x+=4) river.push([x,riverCenter(x)]);
const map = { paths, buildings, river, riverWidth:13, field:pitch, bridges:bridges.map(b=>({...b,z:riverCenter(b.x)})) };
const bridgeRise=(t)=>.05+1.55*Math.max(0,1-t*t);
const onBridge=(x,z,extra=0)=>bridges.find(b=>Math.abs(x-b.x)<b.width/2-extra && Math.abs(z-riverCenter(b.x))<=b.length/2);
const treeColors=['#739366','#6d9368','#7f9c64','#5f855e','#83a76c','#648c72'];
const trunkColor='#74654c';

export function createWorld(scene) {
  const art=makeArt(scene);
  const { add,box,beam,surface }=art;
  const random=seededRandom(1480);
  const trunks=[], furniture=[];
  const flat=(x,z,w,d,y,col,rot=0,mat='plain')=>box(x,y-.02,z,w,.04,d,col,[0,rot,0],mat);
  const grass='#86aa73', riverColor='#609e9b';
  // The river is cut into both banks so its surface sits below the meadow.
  for(let i=0;i<river.length-1;i++) {
    const [a,za]=river[i], [b,zb]=river[i+1], wa=riverHalfWidth(a),wb=riverHalfWidth(b);
    for(const s of [-1,1]) {
      const z0=za+s*wa,z1=zb+s*wb;
      surface([[a,0,s*300],[a,0,z0],[b,0,z1],[b,0,s*300]],grass,'grass');
      surface([[a,0,z0],[a,-.58,z0-s*.27],[b,-.58,z1-s*.27],[b,0,z1]],'#8e9063');
      surface([[a,.013,z0+s*.08],[a,.013,z0+s*.5],[b,.013,z1+s*.5],[b,.013,z1+s*.08]],'#97ad77');
    }
    surface([[a,-.52,za-wa],[b,-.52,zb-wb],[b,-.52,zb+wb],[a,-.52,za+wa]],riverColor,'water');
  }
  // Narrow bands follow each bend in the field paths. At bridges the deck hides their ends.
  for(const {width,points} of paths) {
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i], dx=b[0]-a[0],dz=b[1]-a[1], length=Math.hypot(dx,dz);
      for(let j=0, n=Math.ceil(length/2.5);j<n;j++) {
        const t=(j+.5)/n, xx=a[0]+dx*t,zz=a[1]+dz*t;
        if(Math.abs(zz-riverCenter(xx))<riverHalfWidth(xx)+.15) continue;
        flat(xx,zz,width,length/n+.09,.018,'#c9ba97',Math.atan2(dx,dz));
      }
    }
    for (const [x,z] of points) {
      if (Math.abs(z-riverCenter(x))>riverHalfWidth(x)+1) add('disc',x,.008,z,width/2,.026,width/2,'#c9ba97');
    }
  }
  for(const b of bridges){
    const z=riverCenter(b.x),w=b.width,half=b.length/2,segments=12;
    for(let i=0;i<segments;i++) {
      const t=i/segments*2-1, t2=(i+1)/segments*2-1;
      const z0=z+t*half,z1=z+t2*half,y0=bridgeRise(t),y1=bridgeRise(t2);
      const slant=-Math.atan2(y1-y0,z1-z0), length=Math.hypot(z1-z0,y1-y0);
      box(b.x,(y0+y1)/2-.112,(z0+z1)/2,w,.22,length+.02,'#b99e7e',[slant,0,0]);
      for(let plank=1;plank<=5;plank++){
        const f=plank/5;
        box(b.x,y0+(y1-y0)*f+.009,z0+(z1-z0)*f,w-.13,.014,.014,'#9d836c',[slant,0,0]);
      }
      for(const s of [-1,1]){
        const xx=b.x+s*(w/2-.06);
        const cross=(a,d)=>beam([xx,y0+a,z0],[xx,y1+d,z1],.08,.095,'#e7e4cf');
        cross(.15,1.06);cross(1.06,.15);
        for(const h of [.13,1.14]) beam([xx,y0+h,z0],[xx,y1+h,z1],.15,.14,'#f1edda');
        box(xx,y0+.61,z0,.16,1.27,.16,'#f4eedc');
        if(i===segments-1) box(xx,y1+.61,z1,.16,1.27,.16,'#f4eedc');
        beam([xx,y0-.16,z0],[xx,y1-.16,z1],.27,.28,'#d9d3b9');
        if(i===3||i===9) box(xx,(y0-1.4)/2,z0,.29,y0+1.4,.34,'#c2bca5');
      }
    }
  }

  function tree(x,z,h,type='broad', solid=true) {
    if(solid) trunks.push([x,z,Math.max(.36,h*.033)]);
    // Flattened shapes give foliage an irregular canopy and soft contact with the ground.
    add('disc',x,.012,z,h*.28,.014,h*.2,'#74976a');
    add('hex',x,h*.25,z,h*.034,h*.5,h*.04,trunkColor,[0,random()*3,0]);
    const k=Math.floor(random()*treeColors.length), leaf=treeColors[k];
    if(type==='poplar') {
      add('crown',x,h*.61,z,h*.19,h*.43,h*.17,leaf,[0,random()*5,0]);
      add('crown',x+h*.064,h*.51,z+h*.07,h*.145,h*.27,h*.15,treeColors[(k+2)%6]);
      return;
    }
    for(let j=0;j<4;j++) {
      const a=j*1.57+random()*.55, spread=h*(.12+random()*.08);
      const bx=x+Math.cos(a)*spread,bz=z+Math.sin(a)*spread;
      beam([x,h*.32,z],[bx,h*.6,bz],h*.032,h*.032,trunkColor);
      add('crown',bx,h*(.57+random()*.10),bz,h*.26,h*(type==='willow'?.25:.23),h*.25,
        treeColors[(k+(j===0?1:0))%6],[random()*.2,a,random()*.2]);
      if(type==='willow') {
        for(let curtain=0;curtain<3;curtain++) {
          const arc=a+(curtain-1)*.48;
          add('leaf',bx+Math.cos(arc)*h*.17,h*.43,bz+Math.sin(arc)*h*.17,h*.095,h*(.18+random()*.08),h*.075,
            ['#80a16a','#83a675','#789a67'][curtain],[0,arc,0]);
        }
      }
    }
    add('crown',x,h*.77,z,h*.26,h*.25,h*.26,leaf,[0,k,0]);
  }
  // Keep the principal view from the bridge open to the gables and clock.
  for(const [x,z,h,type] of [
    [-98,4,14,'willow'],[-67,3,11,'willow'],[-51,-15,12,'willow'],[-34,.7,9,'willow'],[31,-14,10,'willow'],
    [43,4,12,'willow'],[70,7,13,'willow'],[97,6,12,'willow'],[-93,-32,15],[-62,-43,13],[-54,-59,13],
    [23,-37,10],[31,-56,12,'poplar'],[73,-33,14],[100,-39,12],[87,-24,11],[102,33,15],
    [92,61,14],[80,83,12],[33,70,10],[-92,40,12],[-78,64,15],[-63,84,11],[-96,78,15],
  ]) tree(x,z,h,type);
  for(let i=0;i<83;i++) {
    const side=i%3, a=random()*278-139, b=94+random()*15;
    const x=side===0?a:(side===1?-122-random()*16:120+random()*25);
    const z=side===0?-b:random()*205-90;
    tree(x,z,8+random()*8,i%4===0?'poplar':'broad',false);
  }
  for(let i=0;i<25;i++) tree(-143+random()*287,105+random()*23,8+random()*8,i%4===0?'poplar':'broad',false);

  function bench(x,z,angle=0) {
    const c=Math.cos(angle),s=Math.sin(angle);
    function slat(u,v,n,w,h,d,col) {box(x+u*c+n*s,v,z-u*s+n*c,w,h,d,col,[0,angle,0]);}
    for(const u of [-.85,.85]){
      for(const n of [-.23,.24])slat(u,.22,n,.13,.44,.14,metalColor);
      slat(u,.61,-.24,.1,.84,.1,metalColor);
    }
    for(const n of [-.23,0,.23]) slat(0,.51,n,2.38,.11,.17,'#9b7050');
    for(const y of [.84,1.07]) slat(0,y,-.24,2.38,.15,.1,'#a37851');
    furniture.push({x,z,w:2.2,d:.66,angle});
  }
  const metalColor='#485953';
  for(const [x,z,a] of [[-30,-23,.12],[-7,-23,0],[24,-23,0],[-60,8,3.06],
    [27,26,3.4],[44,39,-.4],[49,39,-.4],[-68,35,-1.3]]) bench(x,z,a);

  function lamp(x,z) {
    add('round',x,.22,z,.28,.44,.28,metalColor);
    add('round',x,1.8,z,.085,3.55,.085,metalColor);
    add('cone',x,3.65,z,.34,.35,.34,metalColor);
    box(x,3.93,z,.49,.6,.49,'#e6d8a7',[0,.78,0]);
    add('tip',x,4.38,z,.48,.34,.48,metalColor);
    for(const dx of [-.18,.18]) for(const dz of [-.18,.18]) box(x+dx,3.97,z+dz,.04,.58,.04,metalColor);
  }
  for(const [x,z] of [[-42,-25],[18,-26],[9,-22],[-77,-23],[60,-28],[13,18]]) lamp(x,z);

  // Closely mown cricket outfield, boundary rope, score hut, creases and wickets.
  const {x:px,z:pz,rx,rz}=pitch;
  for(let band=0;band<16;band++) {
    const x0=px-rx+band*rx/8,x1=x0+rx/8;
    for(let sl=0;sl<4;sl++) {
      const xa=x0+(x1-x0)*sl/4,xb=x0+(x1-x0)*(sl+1)/4;
      const ra=rz*Math.sqrt(Math.max(0,1-((xa-px)/rx)**2)),rb=rz*Math.sqrt(Math.max(0,1-((xb-px)/rx)**2));
      surface([[xa,.024,pz-ra],[xa,.024,pz+ra],[xb,.024,pz+rb],[xb,.024,pz-rb]],band%2?'#8db37b':'#85ac71','grass');
    }
  }
  for(let i=0;i<96;i++) {
    const a=i*Math.PI/48,b=(i+1)*Math.PI/48;
    beam([px+rx*Math.sin(a),.055,pz+rz*Math.cos(a)],[px+rx*Math.sin(b),.055,pz+rz*Math.cos(b)],.09,.09,'#e1ddba');
  }
  flat(px,pz,3.5,20.15,.047,'#c5b384');
  for(const s of [-1,1]) {
    flat(px,pz+s*8.85,4.07,.1,.056,'#ece7ce');
    flat(px,pz+s*9.9,3.38,.09,.056,'#ece7ce');
    for(const dx of [-1.32,1.32]) flat(px+dx,pz+s*9.53,.08,1.38,.056,'#ece7ce');
    for(const dx of [-.14,0,.14]) add('round',px+dx,.43,pz+s*9.75,.032,.79,.032,'#d2ad70');
    box(px,.84,pz+s*9.75,.37,.044,.045,'#b38d51');
  }
  box(-68,1.55,58,4.4,3.1,.38,'#425a54');
  for(const dx of [-1.8,1.8]) box(-68+dx,.55,58,.16,1.1,.16,'#786a50');
  // A simple depicted scoreboard uses cutout-style tally bars, readable from the pitch.
  for(let i=0;i<3;i++) {
    const sx=-69.18+i*1.14;
    box(sx,2.48,57.78,.74,.065,.05,'#ede1c0');
    for(const dx of [-.22,.22]) box(sx+dx,1.72,57.76,.065,.7,.05,'#e5d9b8');
    for(const y of [1.39,2.05]) box(sx,y,57.76,.48,.063,.05,'#e5d9b8');
  }
  // Punts and reeds along the gently recessed shore.
  for(const [x,side] of [[-55,-1],[46,1],[83,-1]]) {
    const z=riverCenter(x)+side*(riverHalfWidth(x)-1.3),y=-.43;
    box(x,y,z,5.7,.18,1.19,'#82664f');
    for(const s of [-1,1]){
      box(x,y+.18,z+s*.6,6.1,.34,.12,'#ad8155');
      box(x+s*2.91,y+.18,z,.12,.34,1.18,'#ab855e');
    }
    for(const dx of [-1.8,0,1.8]) box(x+dx,y+.22,z,.4,.12,1.02,'#b99564');
    beam([x-2.85,y+.24,z+.46],[x+2.6,y+.48,z-.32],.063,.063,'#d0b47e');
  }
  for(let i=0;i<350;i++) {
    const x=random()*244-122,s=random()>.5?1:-1;
    if(bridges.some(b=>Math.abs(x-b.x)<b.width/2+.8))continue;
    const z=riverCenter(x)+s*(riverHalfWidth(x)+random()*.85-.48),h=.29+random()*.7;
    add('cone',x,h*.32,z,.085+random()*.08,h,.07,['#91a16c','#758d5c','#91a670'][i%3],[random()*.2,random()*4,random()*.2]);
  }
  drawBuildings(art);
  art.finish();

  const obstacles = [
    ...buildings.filter(a=>a.w),
    ...[-18,0,18].map(dx=>({x:-10+dx,z:-38,w:dx===0?8.7:7.6,d:dx===0?5.1:4.1})),
    ...furniture,
  ];
  function collides(x,z,r=.34) {
    if(x<bounds.minX+r || x>bounds.maxX-r || z<bounds.minZ+r || z>bounds.maxZ-r)return true;
    const crossing=onBridge(x,z,r);
    if (!crossing && Math.abs(z-riverCenter(x))<riverHalfWidth(x)+r) return true;
    // Prevent stepping through the rails on the raised part of the bridge.
    if (bridges.some(b=>Math.abs(z-riverCenter(b.x))<b.length*.48 && Math.abs(Math.abs(x-b.x)-b.width/2)<r+.085)) return true;
    for(const ob of obstacles) {
      const dx=x-ob.x, dz=z-ob.z, a=ob.angle||0;
      if(Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<ob.w/2+r && Math.abs(dx*Math.sin(a)+dz*Math.cos(a))<ob.d/2+r) return true;
    }
    // Centered regular hexagon, with its apex on the z axis.
    const dx=Math.abs(x-51),dz=Math.abs(z+49),rad=13.2+r;
    if(dx<rad*Math.sqrt(3)/2 && dz<rad-dx/Math.sqrt(3)) return true;
    return trunks.some(([tx,tz,tr])=>(x-tx)**2+(z-tz)**2<(r+tr)**2);
  }
  function heightAt(x,z) {
    const b=onBridge(x,z);
    if(b)return bridgeRise((z-riverCenter(b.x))/(b.length*.5));
    if(Math.abs(x-60)<12.5 && z>=39.75 && z<=43.6) return .36;
    return 0;
  }
  return { collides, heightAt, landmarks, bounds, spawn, map: {...map, trees: trunks.map(([x,z])=>[x,z])} };
}
