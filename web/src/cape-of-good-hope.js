// The Cape of Good Hope at the fork of Cowley Road and Iffley Road.
// The council's conservation appraisal dates H. G. W. Drinkwater's rebuilding to 1892.
// https://www.oxford.gov.uk/downloads/file/114/st-clements-and-iffley-road-conservation-area-appraisal
// CAMRA Oxford's November 2024 exterior and the pub's own front photograph show
// the buff mullions, leaded transoms, navy shopfront and cream/navy timber gable.
// https://camra.org.uk/pubs/cape-of-good-hope-oxford-157017
// https://www.thecapeofgoodhopeoxford.co.uk/
// The pierced chimney and the larger cross gable on Iffley Road are visible at
// https://commons.wikimedia.org/wiki/File:The_Cape_Of_Good_Hope_pub_in_Oxford._UK.jpg
// https://www.geograph.org.uk/photo/4842059
// The 2014 EA aerial and 2020 1 m SP50nw last-return survey show the front roof,
// central valley and 12 m cross ridge. Narrow chimney heights and the rear
// openings are estimates. No source photograph or artwork is used as a texture.
import {ringOf,ringArea} from './geom.js';

export const CAPE_ID='w130877942';
const brick='#aa654b', sandstone='#d5ba85', darkStone='#c2a87e';
const boards='#293439', charcoal='#34363a', tile='#796459', ridge='#985f4a';
const lead='#77756f', gold='#e9d399', glass='#657778';
const origin=[63.75,27.55], dx=.6630352527,dz=.7485881770;
const at=(u,y,v)=>[origin[0]+u*dx-v*dz,y,origin[1]+u*dz+v*dx];
const toLocal=([x,z])=>[(x-origin[0])*dx+(z-origin[1])*dz,-(x-origin[0])*dz+(z-origin[1])*dx];
const lerp=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));

function facade(art,a,b) {
  const [x,,z]=at(a[0],0,a[1]),[X,,Z]=at(b[0],0,b[1]);
  const length=Math.hypot(X-x,Z-z),tx=(X-x)/length,tz=(Z-z)/length,yaw=-Math.atan2(tz,tx);
  const point=(s,y,out=0)=>[x+tx*s+tz*out,y,z+tz*s-tx*out];
  function block(s,y,out,w,h,d,col,mat) { art.box(...point(s,y,out),w,h,d,col,[0,yaw,0],mat); }
  return {length,point,block};
}

function window(art,f,s,base,w,h,lights,door=false,leaded=false) {
  const top=base+h,transom=top-(leaded?.70:.64);
  f.block(s,(base+top)/2,.032,w+.22,h+.16,.14,sandstone);
  f.block(s,(base+top)/2,.112,w-.11,h-.12,.055,charcoal);
  f.block(s,(base+top)/2,.145,w-.2,h-.19,.022,glass,'glass');
  const cell=w/lights;
  for(let i=1;i<lights;i++) f.block(s-w/2+i*cell,(base+top)/2,.175,.105,h-.14,.08,sandstone);
  f.block(s,transom,.166,w-.13,.102,.095,sandstone);
  f.block(s,base+.018,.105,w+.27,.105,.27,darkStone);
  if(leaded) {
    for(let i=0;i<lights;i++) {
      for(let k=1;k<4;k++) f.block(s-w/2+(i+k/4)*cell,(top+transom)/2,.167,.018,top-transom-.12,.020,'#535855');
    }
    for(let k=1;k<3;k++) f.block(s,lerp(transom,top,k/3),.167,w-.21,.018,.023,'#535855');
  }
  if(door) {
    const width=lights>=4?cell*2-.16:cell*1.5;
    f.block(s,transom/2,.17,width,transom,.11,boards);
    for(const sign of [-1,1]) {
      const middle=s+sign*width*.25;
      f.block(middle,transom*.71,.233,width*.35,transom*.42,.031,'#647879','glass');
      f.block(middle,transom*.25,.232,width*.35,transom*.28,.028,'#3c4646');
      f.block(s+sign*.075,1.02,.260,.022,.17,.034,'#c0a77c');
    }
  }
}

// Two tiled slopes rise from the diverging streets to separate ridge lines.
// Between them is a small low valley before the high cross wing at the rear.
const stations=[
  // along, outer Cowley, inner Cowley, centre, inner Iffley, outer Iffley
  [0,7.67,9.55,10.60,9.55,7.67],[2.68,7.69,8.80,10.64,8.44,7.69],
  [5.80,7.68,10.37,10.65,10.46,7.69],[7.40,7.68,10.46,9.58,10.51,7.69],
  [10.45,7.69,10.42,7.12,10.50,7.72],[11.62,8.47,10.42,7.15,10.51,8.55],
  [12.90,9.94,10.54,9.99,10.76,9.93],[14.98,12.20,12.18,12.20,12.18,12.20],
  [17.40,9.55,10.08,11.80,10.04,9.53],[19.38,8.69,9.85,11.69,9.77,8.65]
];
function limits(u) {
  const t=Math.min(u/2.68,1);
  return u<2.68?[lerp(-2.34,-4.49,t),lerp(2.34,5.16,t)]:
    [-4.49-(u-2.68)*.221,5.16+(u-2.68)*.233];
}
function roofHeight(u,v) {
  const u0=Math.max(0,Math.min(19.38,u));
  let j=1;while(j<stations.length-1 && stations[j][0]<u0) j++;
  const a=stations[j-1],b=stations[j],n=(u0-a[0])/(b[0]-a[0]);
  const [lo,hi]=limits(u0),knots=[lo,lo*.43,0,hi*.43,hi];
  let k=1;while(k<4 && v>knots[k]) k++;
  const s=Math.max(0,Math.min(1,(v-knots[k-1])/(knots[k]-knots[k-1])));
  return lerp(lerp(a[k],a[k+1],s),lerp(b[k],b[k+1],s),n);
}
function cut(poly,value) {
  if(poly.length===0)return [];
  const result=[];let a=poly.at(-1),fa=value(a);
  for(const b of poly) {
    const fb=value(b);
    if((fa>=0)!==(fb>=0)) result.push(blend(a,b,fa/(fa-fb)));
    if(fb>=0) result.push(b);
    a=b;fa=fb;
  }
  return result;
}
function roofs(art,ring) {
  const line=(a,b,w,c)=>art.beam(at(a[0],roofHeight(...a)+.028,a[1]),at(b[0],roofHeight(...b)+.028,b[1]),w,w,c);
  // Each clipped strip is convex. Split the footprint at the two re-entrant
  // back corners first so a roof triangle cannot span either missing corner.
  const main=ring.slice(0,4).concat(ring.slice(6)),rear=ring.slice(3,7);
  for(let i=1;i<stations.length;i++) {
    const u=stations[i-1][0],v=stations[i][0],lo0=limits(u),lo1=limits(v);
    const knots=([a,b])=>[a,a*.43,0,b*.43,b];
    const start=knots(lo0),end=knots(lo1);
    for(const outline of [main,rear]) {
      const strip=cut(cut(outline,p=>p[0]-u),p=>v-p[0]);
      if(strip.length<3)continue;
      for(let k=1;k<5;k++) {
        const side=(p,j)=>lerp(start[j],end[j],(p[0]-u)/(v-u));
        const part=cut(cut(strip,p=>p[1]-side(p,k-1)),p=>side(p,k)-p[1]);
        if(part.length>2) art.surface(part.map(([a,b])=>at(a,roofHeight(a,b),b)),tile,'slate');
      }
    }
  }
  line([.02,0],[5.80,0],.105,ridge);
  line([14.98,limits(14.98)[0]],[14.98,limits(14.98)[1]],.135,ridge);
  line([14.98,0],[19.04,0],.11,ridge);
  for(const side of [-1,1]) {
    const l=u=>limits(u)[side<0?0:1]*.43;
    line([5.8,l(5.8)],[10.45,l(10.45)],.075,ridge);
  }
}

function gable(art,f,centre,width,y,peak) {
  const half=width/2;
  const crown=s=>y+(peak-y)*(1-Math.abs(s-centre)/half);
  art.surface([f.point(centre-half,y,.065),f.point(centre,peak,.065),f.point(centre+half,y,.065)],'#e4dfc7');
  const stroke=(a,ay,b,by,w)=>art.beam(f.point(a,ay,.112),f.point(b,by,.112),w,w,charcoal);
  stroke(centre-half,y,centre,peak,.135);stroke(centre,peak,centre+half,y,.135);
  f.block(centre,y+.04,.11,width,.12,.15,charcoal);
  const cross=y+(peak-y)*.43;
  f.block(centre,cross,.11,width*.57,.10,.10,charcoal);
  for(let i=-3;i<=3;i++) {
    const s=centre+i*width/8, h=crown(s)-y;
    f.block(s,y+h/2,.108,i===0?.145:.095,h,.094,charcoal);
  }

}

// Capital outlines are simple original strokes of raised lettering. The sign
// wraps around the change of plane between the Cowley bevel and the front.
const letters={
 A:[[[0,0],[.49,1],[1,0]],[[.21,.39],[.81,.39]]],
 C:[[[1,.85],[.76,1],[.33,.99],[.09,.79],[0,.49],[.08,.19],[.31,.018],[.74,0],[1,.17]]],
 D:[[[.08,0],[.08,1],[.48,1],[.79,.91],[.98,.69],[.99,.36],[.8,.13],[.52,0],[.08,0]]],
 E:[[[.93,1],[.08,1],[.08,0],[1,0]],[[.09,.53],[.76,.53]]],
 F:[[[.93,1],[.08,1],[.08,0]],[[.09,.53],[.75,.53]]],
 G:[[[1,.85],[.76,1],[.32,.99],[.09,.79],[0,.49],[.08,.19],[.31,.018],[.73,0],[.98,.16],[.98,.46],[.59,.46]]],
 H:[[[.06,0],[.06,1]],[[.94,0],[.94,1]],[[.06,.52],[.94,.52]]],
 O:[[[.5,1],[.78,.93],[.98,.7],[1,.46],[.91,.18],[.73,.025],[.46,0],[.17,.10],[.015,.35],[0,.61],[.13,.85],[.31,.98],[.5,1]]],
 P:[[[.06,0],[.06,1],[.63,1],[.89,.91],[.98,.74],[.89,.57],[.66,.48],[.075,.48]]],
};
function inscription(art,path) {
  const phrase='CAPE OF GOOD HOPE',w=.342,h=.506,advance=.446, start=.83,y=3.93;
  function point(s,v) {
    for(const f of path) {
      if(s<=f.length) return f.point(f.length-s,v,.243);
      s-=f.length;
    }
    return path.at(-1).point(0,v,.243);
  }
  for(let i=0;i<phrase.length;i++) for(const stroke of letters[phrase[i]]??[]) {
    for(let k=1;k<stroke.length;k++) {
      const [a,b]=stroke[k-1],[c,d]=stroke[k],sx=(c-a)*w,sy=(d-b)*h,len=Math.hypot(sx,sy);
      const dy=sx/len*.034,ds=-sy/len*.034,begin=start+i*advance;
      art.surface([point(begin+a*w-ds,y+b*h-dy),point(begin+c*w-ds,y+d*h-dy),
        point(begin+c*w+ds,y+d*h+dy),point(begin+a*w+ds,y+b*h+dy)],gold);
    }
  }
}

function chimney(art,u,v,w,d,top,pots,pierced=false) {
  const yaw=-Math.atan2(dz,dx),start=roofHeight(u,v)-1.15;
  const block=(a,y,b,width,h,depth,c)=>art.box(...at(a,y,b),width,h,depth,c,[0,yaw,0],'masonry');
  if(pierced) {
    const hole=.70,each=(d-hole)/2;
    for(const sign of [-1,1]) block(u,(start+top-.62)/2,v+sign*(d-each)/2,w,top-.62-start,each,brick);
    block(u,top-.43,v,w,.66,d,brick);
    // The paired piers meet over a small open arch on the ridge.
    for(let i=0;i<9;i++) {
      const a=Math.PI*i/9,b=Math.PI*(i+1)/9;
      const s=(angle,r)=>at(u-w/2-.012,top-.78+Math.sin(angle)*r,v+Math.cos(angle)*r);
      art.surface([s(a,hole/2),s(b,hole/2),s(b,hole/2+.14),s(a,hole/2+.14)],'#ac7559','masonry');
    }
  } else block(u,(start+top)/2,v,w,top-start,d,brick);
  for(const [rise,extra,h,col] of [[-.28,.07,.13,'#976b55'],[-.12,.13,.16,'#a98167'],[.015,.08,.11,'#8f745f']])
    block(u,top+rise,v,w+extra,h,d+extra,col);
  for(let i=0;i<pots;i++) {
    if(pierced && i===Math.floor(pots/2))continue;
    const x=v+d*((i+.5)/pots-.5);
    art.add('round',...at(u,top+.20,x),.118,.34,.118,'#975f4e');
    art.add('disc',...at(u,top+.375,x),.123,.027,.123,'#63493e');
  }
}

export function drawCapeOfGoodHope(art,record) {
  if(record.id!==CAPE_ID)return false;
  let ring=ringOf(record.r[0]).map(toLocal);
  if(ring.length!==10)return false;
  if(ringArea(ring)<0)ring.reverse();
  const first=ring.reduce((a,p,i)=>Math.hypot(p[0],p[1]+2.34)<Math.hypot(ring[a][0],ring[a][1]+2.34)?i:a,0);
  ring=ring.slice(first).concat(ring.slice(0,first));
  const sides=ring.map((a,i)=>facade(art,a,ring[(i+1)%10]));
  roofs(art,ring);
  for(let i=0;i<10;i++) {
    const a=ring[i],b=ring[(i+1)%10],f=sides[i],n=Math.ceil(f.length/.6);
    for(let k=0;k<n;k++) {
      const left=blend(a,b,k/n),right=blend(a,b,(k+1)/n),u=left[0],v=left[1],U=right[0],V=right[1];
      art.surface([at(u,-.65,v),at(U,-.65,V),at(U,roofHeight(U,V),V),at(u,roofHeight(u,v),v)],brick,'masonry');
    }
    f.block(f.length/2,.17,.045,f.length,.22,.18,'#a38e75');
    if([0,8,9].includes(i)) {
      window(art,f,f.length/2,.88,f.length-.66,2.56,4,i!==9,true);
      window(art,f,f.length/2,4.68,f.length-.66,2.46,3);
      f.block(f.length/2,4.16,.108,f.length+.028,.80,.23,boards);
      for(const y of [3.74,4.58]) f.block(f.length/2,y,.128,f.length+.09,.09,.27,darkStone);
      if(i!==9) {
        const hanger=f.length*.84,anchor=f.point(hanger,3.63,.19),hook=f.point(hanger,3.50,.51);
        art.beam(anchor,hook,.033,.033,boards);
        const p=f.point(hanger,3.19,.48);
        art.beam(hook,p,.018,.018,boards);
        art.add('leaf',p[0],p[1],p[2],.255,.17,.21,'#526243');
        for(let n=0;n<11;n++) {
          const angle=n*2.40, px=p[0]+.21*Math.cos(angle),pz=p[2]+.17*Math.sin(angle);
          art.add('leaf',px,p[1]+.075+(n%3)*.025,pz,.066,.065,.057,['#98485c','#b56672','#ad7184'][n%3]);
        }
      }
      // Banded sandstone pilasters return round the corner shopfront.
      for(const s of [.13,f.length-.13]) {
        f.block(s,2.05,.095,.24,3.28,.22,sandstone);
        f.block(s,1.05,.16,.33,.12,.26,darkStone);
        f.block(s,3.56,.17,.34,.14,.27,sandstone);
      }
    } else if(i===1 || i===7) {
      const road=i===1?f:{...f,block:(s,...args)=>f.block(f.length-s,...args),point:(s,...args)=>f.point(f.length-s,...args)};
      for(const t of [.175,.48,.77,.91]) {
        const width=t>.7?1.30:1.64;
        window(art,road,t*f.length,.89,width,2.05,2);
        window(art,road,t*f.length,4.52,width,2.28,2);
      }
      f.block(f.length/2,3.70,.03,f.length,.13,.12,'#936e54');
      // Little cross dormer over the secondary doorway on each flank.
      const ctr=road.length*.32;
      road.block(ctr,4.08,.11,1.44,.34,.25,darkStone);
      road.block(ctr,1.52,.13,1.1,3.04,.15,boards);
      road.block(ctr,1.97,.216,.81,1.36,.042,'#647572','glass');
      window(art,road,ctr,4.82,1.22,2.64,2);
      const head=road.point(ctr,8.96,.19),l=road.point(ctr-1.30,7.57,.19),r=road.point(ctr+1.30,7.57,.19);
      const back=road.point(ctr,9.12,-1.70);
      art.surface([l,r,head],brick,'masonry');
      art.surface([l,head,back],tile,'slate');art.surface([head,r,back],tile,'slate');
      art.beam(l,head,.08,.08,boards);art.beam(head,r,.08,.08,boards);
      // The broad half-timbered rear gable runs to the end of each street
      // frontage. Its ridge is off-centre on the splayed footprint.
      const toS=u=>(u-a[0])/(b[0]-a[0])*f.length, along=Math.max(a[0],b[0]);
      const gableHeight=u=>roofHeight(u,lerp(a[1],b[1],(u-a[0])/(b[0]-a[0])));
      const gableStart=11.12,base=gableHeight(gableStart),ridgeU=14.98;
      for(const [u,U] of [[gableStart,11.62],[11.62,12.9],[12.9,ridgeU],[ridgeU,along]]) {
        art.surface([f.point(toS(u),base,.09),f.point(toS(U),base,.09),
          f.point(toS(U),gableHeight(U),.09),f.point(toS(u),gableHeight(u),.09)],'#e1dcc6');
        art.beam(f.point(toS(u),gableHeight(u),.143),f.point(toS(U),gableHeight(U),.143),.129,.129,charcoal);
      }
      const s0=toS(gableStart),s1=toS(along);
      f.block((s0+s1)/2,base+.035,.14,Math.abs(s1-s0),.14,.15,charcoal);
      for(let u=gableStart+.27;u<along;u+=.53) {
        const h=gableHeight(u)-base;
        f.block(toS(u),base+h/2,.136,.112,h,.088,charcoal);
      }
      const windowY=9.69, width=1.81, top=10.94, mid=(top+windowY)/2,station=toS(ridgeU);
      f.block(station,mid,.182,width,top-windowY,.097,'#d4d2bf');
      f.block(station,mid,.24,width-.13,top-windowY-.13,.035,'#606d70','glass');
      for(const t of [-.25,0,.25]) f.block(station+t*width,mid,.269,.041,top-windowY-.05,.030,'#d4d2bf');
      f.block(station,mid,.271,width-.08,.042,.031,'#d4d2bf');
    } else if(f.length>4) {
      for(const frac of [.27,.73]) window(art,f,f.length*frac,4.7,1.0,1.45,2);
    }
  }
  gable(art,sides[9],sides[9].length/2,sides[9].length,7.67,10.60);
  inscription(art,[sides[0],sides[9],sides[8]]);
  chimney(art,6.35,-.35,.68,2.76,13.29,7,true);
  chimney(art,12.15,3.22,.90,1.58,12.78,4);
  chimney(art,12.72,-3.19,.76,1.22,12.52,3);
  chimney(art,15.05,-6.55,.61,.56,12.69,1);

  // Fixed double-sided hanging sign and its two wrought-metal brackets.
  const front=sides[9],s=-.18;
  const inner=front.point(.24,5.93,.10),outer=front.point(s,5.93,.96);
  art.beam(inner,outer,.059,.059,boards);
  art.beam(front.point(.24,5.52,.11),front.point(s,5.92,.80),.038,.038,boards);
  front.block(s,5.14,.83,.94,1.29,.116,boards);
  for(const ds of [-.32,.32]) art.beam(front.point(s+ds,5.79,.83),front.point(s+ds,5.94,.83),.03,.03,boards);
  for(const sign of [-1,1]) {
    const p=(a,y)=>front.point(s+sign*(a-.60),y,.83+sign*.069);
    const edge=(x,y,X,Y,w)=>art.beam(p(x,y),p(X,Y),w,w,'#dfd7bf');
    for(const [out,cy,rad] of [[.45,5.16,.165],[.78,5.09,.095]]) {
      for(let k=0;k<14;k++) {
        const a=k*Math.PI/7,b=(k+1)*Math.PI/7;
        edge(out+rad*Math.cos(a),cy+rad*Math.sin(a),out+rad*Math.cos(b),cy+rad*Math.sin(b),.020);
      }
    }
    edge(.45,5.16,.55,5.46,.022);edge(.55,5.46,.77,5.09,.022);
    edge(.24,4.92,.95,4.92,.018);edge(.22,5.62,.97,5.62,.018);
    const row='OXFORD',glyph={...letters,X:[[[0,0],[1,1]],[[1,0],[0,1]]],
      R:[...letters.P,[[.45,.49],[1,0]]]};
    for(let j=0;j<row.length;j++) for(const path of glyph[row[j]]) {
      for(let k=1;k<path.length;k++) {
        const [a,b]=path[k-1],[c,d]=path[k],start=.26+j*.116;
        edge(start+a*.085,4.68+b*.15,start+c*.085,4.68+d*.15,.012);
      }
    }
  }
  return true;
}
