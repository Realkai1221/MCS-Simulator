import {drawGardenGate, drawGardenRailing} from './oxford-ironwork.js';
import {seededRandom} from './world-art.js';

// A garden composed for the game's Cowley Place streetscape. Along runs south,
// inward runs east from the ironwork towards the 1928 Building.
const angle = .09545, sin = Math.sin(angle), cos = Math.cos(angle);
function plan(along,inward=0) {
  return [2.65-along*sin+inward*cos, 86+along*cos+inward*sin];
}

function flagstoneFan(art,point) {
  // Lay the setts in semicircular courses. Each stone is a solid patch in a
  // slightly darker mortar bed, so the joints remain visible at walking height.
  const polar=(r,a,y)=>point(Math.sin(a)*r,Math.cos(a)*r,y);
  const tones=['#b6aa99','#c0b4a1','#b6afa1','#c6baa6','#b2a795'];
  for(let row=0;row<8;row++) {
    const inner=row*.32, outer=inner+.32, count=Math.max(4,Math.round(Math.PI*outer/.47));
    for(let i=0;i<count;i++) {
      const a=Math.PI*(i/count-.5), b=Math.PI*((i+1)/count-.5);
      art.surface([polar(inner,a,.087),polar(outer,a,.087),polar(outer,b,.087),polar(inner,b,.087)],'#8d877d');
      const seam=.009/outer, low=inner+.009, high=outer-.009;
      art.surface([polar(low,a+seam,.093),polar(high,a+seam,.093),polar(high,b-seam,.093),
        polar(low,b-seam,.093)],tones[(i*3+row)%tones.length]);
    }
  }
}

function plantedBorder(art,point,start,end,random,crownShape) {
  const greens=['#556749','#64744f','#738259','#859066'];
  const rectangle=(a,b,v,w,h)=>[point(a,v,h),point(b,v,h),point(b,w,h),point(a,w,h)];
  const length=end-start, bays=Math.ceil(length/1.2);
  for(let i=0;i<bays;i++) {
    const a=start+i*length/bays, b=start+(i+1)*length/bays;
    art.surface(rectangle(a,b,.35,1.68,.085),'#645442');
    art.surface(rectangle(a,b,1.64,1.80,.097),i%2?'#ab9e88':'#b2a590');
    const u=(a+b)/2, [x,y,z]=point(u,1.03,.37);
    const tall=i%3===0;
    // Interlocking evergreen crowns cast a scalloped silhouette behind the iron.
    art.add(crownShape,x,y,z,.51,tall ? .51 : .38,.55,greens[i%3],[.06,random()*Math.PI,.04],'grass');
    for(const side of [-1,1]) {
      const [lx,ly,lz]=point(u+(random()-.5)*.36,1.04+side*.38,.24+random()*.08);
      art.add('leaf',lx,ly,lz,.28,.23,.29,greens[1+Math.floor(random()*3)],[.1,random()*3,.08],'grass');
    }
  }
  for(const u of [start,end]) art.surface(rectangle(u-.07,u+.07,.35,1.80,.098),'#b5a891');
  return [[plan(start,.35),plan(end,.35),plan(end,1.8),plan(start,1.8)]];
}

export function drawSchoolFrontage(art,data,terrain,quality) {
  if(!data.mapFeatures?.some(f=>f.id==='1928-building')) return [];
  const point=(u,v,h)=>{
    const [x,z]=plan(u,v);
    return [x,terrain.height(x,z)+h,z];
  };
  const obstacles=drawGardenGate(art,terrain,plan(-2.25),plan(2.25),{swing:-1});
  const random=seededRandom(0x1928);
  for(const [a,b] of [[-15,-2.56],[2.56,15]]) {
    // A limestone dwarf wall follows the grade underneath each run of iron.
    const blocks=Math.ceil((b-a)/.86);
    for(let i=0;i<blocks;i++) {
      const left=a+i*(b-a)/blocks, right=a+(i+1)*(b-a)/blocks;
      const [x,y,z]=point((left+right)*.5,0,0);
      art.box(x,y+.084,z,.27,.22,right-left,'#b1a48d',[0,-angle,0],'masonry');
      art.box(x,y+.202,z,.33,.057,right-left-.007,i%3?'#c5b89f':'#cdbfa7',[0,-angle,0]);
    }
    const raised={height:(x,z)=>terrain.height(x,z)+.22};
    drawGardenRailing(art,raised,plan(a),plan(b));
    obstacles.push([[plan(a,-.165),plan(b,-.165),plan(b,.165),plan(a,.165)]]);
    obstacles.push(plantedBorder(art,point,a+.2,b-.2,random,quality==='low' ? 'leaf' : 'crown'));
  }
  flagstoneFan(art,point);
  return obstacles;
}
