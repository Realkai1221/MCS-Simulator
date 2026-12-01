import {seededRandom} from './world-art.js';

const turn=2*Math.PI;
const needles=['#2d4a3d','#375a46','#456750','#506f56'];
const cypress=['#33513d','#3e6047','#4d7050','#587654'];
const sage=['#738675','#869987','#9da991','#a4b3a0'];
const borderGreen=['#4c6946','#5f7e52','#739365','#87a16d'];
const shrubGreen=['#395740','#49664a','#5b7853','#6e865b'];
const shrubTips=['#859363','#989467','#7d8d5e'];
const ivory=['#f7edd0','#eee5c0','#fff5da'];

// Local horizontal dimensions are fractions of the plant radius and Y is a
// fraction of its height. A folded spray makes a fine silhouette under the
// stained-glass window, with a shadowed underside and finer green tips.
function conifer(art,at,random,high,column) {
  const colour=column?cypress:needles;
  const reach=y=>column
    ? Math.min(.91,.45+4.6*y,1.62*(1-y)**.53)
    : Math.min(.98,1.15*(1-y)**.90);
  const ringCount=high?10:7;
  let previous;
  for(const y of [.025,.13,.36,.59,.78,.91]) {
    const ring=[];
    for(let j=0;j<ringCount;j++) {
      const a=j*turn/ringCount+.12*Math.sin(y*5);
      const fill=column?.52:.18+.17*Math.min(1,y*4);
      const r=reach(y)*fill*(.78+.36*random());
      ring.push(at(r*Math.cos(a),y,r*Math.sin(a)));
    }
    if(previous)for(let j=0;j<ringCount;j++) {
      const k=(j+1)%ringCount;
      art.surface([previous[j],previous[k],ring[k],ring[j]],colour[j%3]);
    }
    previous=ring;
  }
  for(let j=0;j<ringCount;j++)art.surface([previous[j],previous[(j+1)%ringCount],at(0,1,0)],colour[j%3]);

  const layers=column?(high?9:7):(high?10:7);
  for(let layer=0;layer<layers;layer++) {
    const tier=.060+.88*layer/(layers-1), count=(high?14:9)-Math.floor(4*tier);
    const phase=random()*turn, maxR=reach(tier);
    for(let j=0;j<count;j++) {
      const y=tier+(random()-.5)*(column?.023:.057);
      const a=phase+(j+.45*random())*turn/count;
      const baseTaper=column?1:Math.min(1,.76+tier*1.35);
      const dx=Math.cos(a),dz=Math.sin(a),r=maxR*baseTaper*(.64+.35*random());
      const rise=Math.min((1-y)*.73,column?.115:.095), t=random();
      const p=(fraction,side,h)=>at(r*(fraction*dx-side*dz),h,r*(fraction*dz+side*dx));
      const root=p(.15,0,y+rise*.96), mid=p(.65,0,y+rise*.42);
      const tip=p(1,.045*(random()-.5),y+(column?rise:.04*rise));
      const w=(column?.16:.165)*(.78+.25*t);
      for(const side of [-1,1]) {
        const elbow=p(.63,side*w,y);
        art.surface([root,elbow,tip,mid],colour[1+(j+layer+(side>0?1:0))%3]);
        // Short forks break the radial outline into individual flattened branchlets.
        const forks=high?3:2;
        for(let k=0;k<forks;k++) {
          const v=(k+.5)/forks;
          const a=p(.48+.36*v,side*w*.36,y+rise*.43);
          const b=p(.56+.32*v,side*w*(1.3-.45*v),y+rise*.03);
          const c=p(.62+.32*v,side*w*(1.45-.62*v),y+rise*(column?1.06:.38));
          art.surface([a,b,c],colour[(j+k+layer)%3+1]);
        }
      }
    }
  }
}

// Two gently folded halves share the blade's midrib.
function leaf(art,at,x,y,z,angle,reach,lift,width,colour) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const root=at(x,y,z), tip=at(x+c*reach,y+lift,z+s*reach);
  const mx=x+c*reach*.53,mz=z+s*reach*.53,my=y+lift*.69;
  art.surface([root,at(mx-s*width,my,mz+c*width),tip],colour);
  art.surface([root,tip,at(mx+s*width,my-width*.16,mz-c*width)],colour);
}

// Broad evergreen foliage rises in overlapping, unequal tufts. The outer
// shoots show opposite pairs of leaves and a few warmer unfolding tips.
function shrub(art,at,random,high) {
  const phase=random()*turn, lobes=high?7:5, shoots=high?9:6;
  for(let i=0;i<lobes;i++) {
    const bearing=phase+(i+.28*random())*turn/(lobes-1);
    const offset=i===0?.07:.34+.14*random();
    const x=offset*Math.cos(bearing),z=offset*Math.sin(bearing);
    const size=i===0?.42:.32+.09*random(),h=i===0?.84:.55+.21*random();
    for(let j=0;j<shoots;j++) {
      const a=bearing+(j+.40*random())*turn/shoots,c=Math.cos(a),s=Math.sin(a);
      const run=size*(.51+.33*random()), tall=j%3===0;
      const rise=h*(tall?.90+.10*random():.48+.33*random());
      const point=t=>[x+c*run*t,.075+rise*t,z+s*run*t];
      const [tx,ty,tz]=point(1);
      art.surface([at(x,.055,z),at(x+.012,.055,z),at(tx+.008,ty,tz),at(tx,ty,tz)],shrubGreen[0]);
      const pairs=high?4:3;
      for(let k=0;k<pairs;k++) {
        const t=(k+.50)/pairs,reach=size*(.65-.24*t)*(.86+.19*random());
        const [px,py,pz]=point(t);
        for(const side of [-1,1]) {
          const lift=t<.40?-py*(.50+.35*random()):(.10*t-.03)*(.65+.43*random());
          leaf(art,at,px,py,pz,a+side*(.65+.48*random()),reach,lift,reach*.32,shrubGreen[(j+k+i)%3+(t>.5?1:0)]);
        }
      }
      const tint=tall && i%2===0?shrubTips[i%3]:shrubGreen[2+j%2];
      leaf(art,at,tx,ty,tz,a,size*.30,.035+.038*random(),.042,tint);
    }
  }
}

function border(art,blooms,at,random,high,flowering) {
  const colours=flowering?borderGreen:sage;
  const phase=random()*turn;
  if(!flowering) {
    // Older sprays trail over one another down to the soil around each tuft.
    const n=high?15:10;
    for(let j=0;j<n;j++) {
      const a=phase+(j+.46*random())*turn/n,c=Math.cos(a),s=Math.sin(a);
      const r=.26+.18*random(),h=.23+.20*random(),run=.28+.11*random();
      const x=c*r,z=s*r;
      leaf(art,at,x,h,z,a,run,-h*.64,.067,sage[j%2+1]);
      for(const side of [-1,1])
        leaf(art,at,x+c*run*.57,h*.61,z+s*run*.57,a+side*.69,.18+.07*random(),-h*.46,.040,sage[(j+1)%3]);
    }
  }
  // Arch the shoots from the lower margin towards a full central cushion.
  for(let shell=0;shell<3;shell++) {
    const n=[high?11:7,high?8:5,high?5:3][shell],spread=[.51,.27,.055][shell];
    for(let j=0;j<n;j++) {
      const a=phase+(j+.42*random())*turn/n+shell*1.57, r=spread*(.78+.22*random());
      const x=Math.cos(a)*r,z=Math.sin(a)*r;
      const h=(.49+.14*shell)*(.83+.18*random())*(flowering?.69:1);
      const end=r+(1-r)*(.38+.18*random());
      const tx=Math.cos(a)*end,tz=Math.sin(a)*end;
      // Overlapping sprays retain body and leaf shadow at street distance.
      leaf(art,at,x,.04,z,a,end-r,h,.11+.018*shell,colours[(shell+j)%3]);
      const leafPairs=high?2:1;
      for(let k=0;k<leafPairs;k++) {
        const v=.22+k*.58/leafPairs;
        const reach=(1-end)*(.59-.20*v);
        for(const sign of [-1,1]) {
          const tint=colours[(shell+j+k+(sign>0?1:0))%4];
          leaf(art,at,x+(tx-x)*v,.04+h*v,z+(tz-z)*v,a+sign*(.80+.28*random()),reach,
            h*(.19+.16*random()),reach*(flowering?.22:.15),tint);
        }
      }
      leaf(art,at,tx,.04+h,tz,a+.24*(random()-.5),(1-end)*.56,h*.20,.038,colours[(j+1)%4]);
    }
  }
  if(!flowering)return;

  // Short branching flower heads rise out of the basal foliage. Individual
  // florets have four cupped petals that still read as cream from the pavement.
  const count=high?7:5;
  for(let j=0;j<count;j++) {
    const a=phase+j*turn/count,r=j===0?.08:.20+.34*random();
    const x=r*Math.cos(a),z=r*Math.sin(a),y=.75+.14*random();
    const end=at(x,y,z),base=at(x*.85,.15,z*.85);
    blooms.surface([base,at(x*.85+.015,.15,z*.85),at(x+.009,y,z),end],'#6c814b');
    const heads=high?7:5;
    for(let k=0;k<heads;k++) {
      const b=a+k*2.4, d=.135*Math.sqrt(k/(heads-1));
      const fx=x+Math.cos(b)*d,fz=z+Math.sin(b)*d,fy=y+.062-.32*d;
      const throat=at(fx,fy,fz), rad=.046+.017*random();
      blooms.surface([end,throat,at(fx+.009,fy,fz)],'#869253');
      for(let p=0;p<4;p++) {
        const c=b+turn*p/4;
        const point=(s,v,oy)=>at(fx+rad*(Math.cos(c)*s-Math.sin(c)*v),fy+oy,
          fz+rad*(Math.sin(c)*s+Math.cos(c)*v));
        blooms.surface([throat,point(.63,-.48,.015),point(1,0,.032),point(.63,.48,.021)],ivory[(p+k)%3]);
      }
    }
  }
}

/** Draw fixed evergreen planting. The caller owns summerFlowers and toggles it with the season. */
export function drawBigSchoolGardenPlants(art,terrain,plants,quality='high',summerFlowers=art) {
  for(const {x,z,radius,height,kind} of plants) {
    const random=seededRandom(Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663));
    const ground=terrain.height(x,z);
    const at=(u,y,v)=>[x+u*radius,ground+y*height,z+v*radius];
    if(kind==='conifer' || kind==='column')conifer(art,at,random,quality!=='low',kind==='column');
    else if(kind==='shrub')shrub(art,at,random,quality!=='low');
    else border(art,summerFlowers,at,random,quality!=='low',kind==='cream');
  }
}
