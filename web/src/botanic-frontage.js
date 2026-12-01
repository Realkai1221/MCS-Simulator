// The High Street screen stands above the separate Danby arch in the forecourt.
import * as THREE from 'three';
import {ringOf} from './geom.js';
import {foundation} from './terrain.js';
import {makeArt} from './world-art.js';
import {bridgePoint, crossingHeight, getCrossings} from './world-data.js';
import {DANBY_GATEWAY_ID, danbyGroundPolygons, drawDanbyGateway} from './danby-gateway.js';
import {drawDanbyWings} from './danby-wings.js';
import {drawBotanicEdgePlanting} from './botanic-planting.js';

export {DANBY_GATEWAY_ID as BOTANIC_GATEWAY_ID};

// Public High Street edge of the Rose Garden and Botanic Garden approach,
// recorded in ways 850057831, 27895996 and the iron fence way 1155000143.
const west = [[-211.1,-223.3],[-202.5,-216.8],[-183.5,-201.5],[-173.4,-192.3],
  [-165.1,-184.6],[-161.4,-179.2]];
const east = [[-156.9,-173.7],[-142.2,-155.9],[-133.3,-148.3],[-131.4,-146.2],
  [-130.2,-145.6],[-129.1,-145.6],[-127.9,-145.2],[-126.1,-144.8],
  [-124.3,-144.3],[-123.1,-144]];
const iron = '#343937', edges = '#434947', lead = '#676b66';
const sill = '#9d9683', dressed = '#b6ad98';
const noHeight = () => undefined;

function section(a,b) {
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
  const ux=dx/length, uz=dz/length;
  return {length, ux, uz, yaw:-Math.atan2(uz,ux),
    at:(s,w=0)=>[a[0]+ux*s+uz*w, a[1]+uz*s-ux*w]};
}

function strip(a,b,half) {
  const line=section(a,b);
  return [[line.at(0,-half),line.at(line.length,-half),line.at(line.length,half),line.at(0,half)]];
}

function atHeight([x,z],y) { return [x,y,z]; }

// One sill and coping stone per bay. The long faces slope between surveyed
// station heights and the rail standards stay upright as the pavement falls.
function plinth(art,line,s,e,y0,y1,bed0,bed1) {
  const point=(u,w,h)=>atHeight(line.at(u,w),h);
  for (const sign of [-1,1]) {
    const face=(w0,h0,w1,h1,color,mat) => art.surface([
      point(s,sign*w0,y0+h0),point(e,sign*w0,y1+h0),
      point(e,sign*w1,y1+h1),point(s,sign*w1,y0+h1)],color,mat);
    art.surface([point(s,sign*.131,bed0),point(e,sign*.131,bed1),
      point(e,sign*.131,y1+.091),point(s,sign*.131,y0+.091)],sill,'masonry');
    face(.157,.091,.157,.147,dressed);
    face(.157,.147,.111,.179,dressed);
  }
  art.surface([point(s,-.111,y0+.179),point(e,-.111,y1+.179),
    point(e,.111,y1+.179),point(s,.111,y0+.179)],'#b9b2a0');
}

function picket(art,xy,bottom,shoulder,radius,color,post=false) {
  const [x,z]=xy, w=radius*2;
  art.box(x,(bottom+shoulder)/2,z,w,shoulder-bottom,w,color);
  const neck=post ? .054 : .024, head=post ? .197 : .134;
  // Lozenge-shaped iron spear with a short flare above the shaft.
  const r=radius*(post ? 1.60 : 2.04);
  const bandY=shoulder+neck;
  const rim=[[x-r,bandY,z],[x,bandY,z-r*.76],[x+r,bandY,z],[x,bandY,z+r*.76]];
  for (let i=0;i<4;i++) {
    const j=(i+1)%4;
    art.surface([[x,shoulder-.015,z],rim[j],rim[i]],color);
    art.surface([rim[i],rim[j],[x,bandY+head,z]],edges);
  }
}

function ironRun(art,terrain,points,obstacles,grade=terrain.height) {
  for (let n=1;n<points.length;n++) {
    const line=section(points[n-1],points[n]), bays=Math.max(1,Math.round(line.length/2.36));
    const width=line.length/bays;
    obstacles.push(strip(points[n-1],points[n],.158));
    for (let i=0;i<bays;i++) {
      const s=i*width, e=(i+1)*width, a=line.at(s), b=line.at(e);
      const ya=grade(...a), yb=grade(...b);
      // Embed the back face in the lower garden side of the retaining wall.
      const bed=u=>Math.min(terrain.height(...line.at(u)),terrain.height(...line.at(u,-1.55)))-.28;
      const lo=bed(s), hi=bed(e);
      plinth(art,line,s,e,ya,yb,lo,hi);
      if(i%2===0 && ya-lo>1) {
        const foot=line.at(s,-.16), h=ya+.08-lo;
        art.box(foot[0],lo+h/2,foot[1],.34,h,.32,'#a29a88',[0,line.yaw,0],'masonry');
      }
      for(const h of [.36,1.19]) art.beam(atHeight(a,ya+h),atHeight(b,yb+h),.035,.042,edges);
      if(i===0 && n===1) picket(art,a,ya+.10,ya+1.43,.038,iron,true);
      const gaps=Math.max(2,Math.round(width/.157));
      for(let k=1;k<gaps;k++) {
        const t=k/gaps, y=ya+(yb-ya)*t;
        picket(art,line.at(s+t*width),y+.155,y+1.29,.014,iron);
      }
      picket(art,b,yb+.10,yb+1.43,.038,iron,true);
    }
  }
}

function openLeaf(art,hinge,tip,base,obstacles) {
  const leaf=section(hinge,tip), {length}=leaf;
  // In the open position the rigid leaves remain level beside the top tread.
  for(const y of [.17,.48,1.27]) {
    art.beam(atHeight(hinge,base+y),atHeight(tip,base+y),.043,.044,edges);
  }
  for(let i=0;i<=12;i++) {
    const t=i/12, end=i===0 || i===12;
    picket(art,leaf.at(t*length),base+.12,base+(end?1.50:1.34),end?.028:.015,iron,end);
  }
  obstacles.push(strip(hinge,tip,.145));
}

// The six shallow stone treads and their centre rail follow the recorded
// stepped way. Use the same tops for the visible stone and the player's feet.
function stairs(art,terrain,walk,obstacles) {
  const [top,bottom]=ringOf(walk.p).sort((a,b)=>a[1]-b[1]);
  const line=section(top,bottom), {length,at}=line, half=1.94, count=6, run=length/count;
  const yHigh=terrain.height(...top)+.12, yLow=terrain.height(...bottom)+(terrain.bounds ? .165 : .075);
  const topAt=i=>yHigh+(yLow-yHigh)*i/count;
  const level=s=>topAt(Math.min(count-1,Math.max(0,Math.floor(s/run))));
  // Blend the full stair width into the narrower mapped pavement. Each
  // landing is split along the same diagonal used to sample its walking grade.
  function landing(inner,outer,y,edgeLift,color) {
    const left=at(outer,-half), right=at(outer,half);
    const a=terrain.height(...left)+edgeLift, b=terrain.height(...right)+edgeLift;
    art.surface([atHeight(at(inner,-half),y),atHeight(at(inner,half),y),
      atHeight(right,b),atHeight(left,a)],color);
    for(const [w,h] of [[-half,a],[half,b]]) {
      const edge=at(outer,w), joint=at(inner,w);
      // Dress the exposed sides into the coarser city terrain with a bevel.
      const spread=w+Math.sign(w)*.27;
      art.surface([atHeight(edge,h),atHeight(at(outer,spread),h-.24),
        atHeight(at(inner,spread),y-.26),atHeight(joint,y)],color);
    }
    return (s,w)=>{
      const t=(s-inner)/(outer-inner), cross=(w+half)/(2*half);
      return y+(b-y)*Math.min(t,cross)+(a-y)*Math.max(0,t-cross);
    };
  }
  const lip=-1.35, end=length+.83;
  const head=landing(0,lip,yHigh,.10,'#b0a997'), foot=landing(length,end,yLow,.145,'#a49e90');
  const heightAt=(x,z)=>{
    const dx=x-top[0], dz=z-top[1], s=dx*line.ux+dz*line.uz, w=dx*line.uz-dz*line.ux;
    if(s<lip || s>end || Math.abs(w)>half) return undefined;
    if(s<0) return head(s,w);
    return s>=length ? foot(s,w) : level(s);
  };
  for(let i=0;i<count;i++) {
    const s=i*run, e=(i+1)*run, y=topAt(i), foot=Math.min(y,yLow)-.22;
    const joints=i%2 ? [-half,-.43,.91,half] : [-half,-1.03,.32,half];
    for(let j=1;j<joints.length;j++) {
      const l=joints[j-1], r=joints[j], [x,z]=at((s+e-.052)/2,(l+r)/2);
      art.box(x,(y+foot)/2,z,run-.052,y-foot,r-l,['#a49d8e','#aaa394','#a19b8b'][(i+j)%3],[0,line.yaw,0]);
    }
    // A slightly lighter worn nosing, flush with the walking surface.
    const [nx,nz]=at(e-.026);
    art.box(nx,y-.019,nz,.052,.038,half*2+.005,'#c3b9a5',[0,line.yaw,0]);
  }
  for (const sign of [-1,1]) {
    const w=sign*(half+.135);
    const cheeks=section(at(0,w),at(length,w));
    const ha=yHigh+.26,hb=yLow+.24;
    for (const side of [-.14,.14]) {
      art.surface([atHeight(cheeks.at(0,side),yLow-.22),atHeight(cheeks.at(length,side),yLow-.22),
        atHeight(cheeks.at(length,side),hb),atHeight(cheeks.at(0,side),ha)],sill,'masonry');
    }
    art.surface([atHeight(cheeks.at(0,-.14),ha),atHeight(cheeks.at(length,-.14),hb),
      atHeight(cheeks.at(length,.14),hb),atHeight(cheeks.at(0,.14),ha)],dressed);
    const end=(s,h)=>art.surface([atHeight(cheeks.at(s,-.14),yLow-.22),atHeight(cheeks.at(s,.14),yLow-.22),
      atHeight(cheeks.at(s,.14),h),atHeight(cheeks.at(s,-.14),h)],sill);
    end(0,ha); end(length,hb);
    obstacles.push(strip(at(0,w),at(length,w),.14));
  }
  // The rounded return dips into each end standard of the central handrail.
  const first=.29,last=length-.30;
  const guide=(s,h)=>atHeight(at(s),yHigh+(yLow-yHigh)*s/length+h);
  for (const s of [first,(first+last)/2,last]) {
    const [x,y,z]=guide(s,.84), low=level(s)-.04;
    art.box(x,(low+y)/2,z,.033,y-low,.033,iron);
  }
  const topRail=[guide(first,.78),guide(first+.06,.87),guide(first+.14,.90),
    guide(last-.14,.90),guide(last-.06,.87),guide(last,.78)];
  for(let k=1;k<topRail.length;k++) art.beam(topRail[k-1],topRail[k],.049,.045,edges);
  // Allow for the game's cardinal footprint samples on a diagonal rail.
  obstacles.push(strip(at(first),at(last),.155));
  return {heightAt, frame:line, top};
}

// Sample the public pavement on the high side of the retaining wall. The
// last bay meets the simulator's parapet, whose simplified bridge is wider
// than the OSM plan. Share its deck elevation above the surveyed riverbank.
function bridgeEnd(data,terrain,bridges) {
  const bridge=bridges.find(b=>b.id==='w1154991954');
  const path=data.roads.find(r=>r.id==='w1211636333');
  if(!bridge || !path) return {points:east,grade:terrain.height};
  const pavement=ringOf(path.p), ends=[];
  for(const u of [-bridge.length/2,bridge.length/2]) {
    for(const v of [-bridge.width/2+.07,bridge.width/2-.07]) {
      const pt=bridgePoint(bridge,u,v);
      ends.push({pt,y:crossingHeight(bridge,u,v,terrain)});
    }
  }
  const last=east.at(-1), dist=(p,x,z)=>Math.hypot(x-p[0],z-p[1]);
  const end=ends.reduce((a,b)=>dist(a.pt,...last)<dist(b.pt,...last) ? a : b);
  const length=dist(last,...end.pt);
  function pavementGrade(x,z) {
    let nearest=Infinity, y=terrain.height(x,z);
    for(let i=1;i<pavement.length;i++) {
      const a=pavement[i-1], b=pavement[i], line=section(a,b);
      const s=Math.max(0,Math.min(line.length,(x-a[0])*line.ux+(z-a[1])*line.uz));
      const p=line.at(s), d=dist(p,x,z);
      if(d<nearest) { nearest=d; y=terrain.height(...p); }
    }
    return Math.max(y,terrain.height(x,z));
  }
  const start=pavementGrade(...last);
  function grade(x,z) {
    // The sidewalk's final terrain samples fall below the rigid deck.
    const t=Math.max(0,1-dist(end.pt,x,z)/length);
    return t>0 ? start+(end.y-start)*t : pavementGrade(x,z);
  }
  return {points:[...east,end.pt],grade};
}

export function drawBotanicFrontage(scene,data,terrain,bridges) {
  const gate=data.buildings.find(b=>b.id===DANBY_GATEWAY_ID);
  if(!gate) return {obstacles:[],heightAt:noHeight};
  const group=new THREE.Group();
  group.name='Oxford Botanic Garden High Street frontage';
  const art=makeArt(group), obstacles=danbyGroundPolygons(gate);
  drawDanbyGateway(art,gate,foundation(terrain,ringOf(gate.r[0])));
  obstacles.push(...drawDanbyWings(art,data,terrain));
  const walk=data.roads.find(r=>r.id==='w1155000144');
  let heightAt=noHeight;
  if(walk?.p.length===4) {
    const stair=stairs(art,terrain,walk,obstacles);
    heightAt=stair.heightAt;
    drawBotanicEdgePlanting(art,data,terrain);
    // Intersect the skew pavement edge with the two sides of the stairs.
    const across=([x,z])=>(x-stair.top[0])*stair.frame.uz-(z-stair.top[1])*stair.frame.ux;
    const approach=bridgeEnd(data,terrain,bridges??getCrossings(data,terrain));
    for(const [points,sign] of [[west,-1],[approach.points,1]]) {
      const neighbour=sign<0 ? points.at(-1) : points[0];
      const t=sign*2.085/across(neighbour);
      const hinge=stair.top.map((v,i)=>v+(neighbour[i]-v)*t);
      ironRun(art,terrain,sign<0 ? [...points,hinge] : [hinge,...points],obstacles,sign<0 ? terrain.height : approach.grade);
      const h=terrain.height(...hinge);
      // Doubled outer stiles form the heavier gate standards in the photograph.
      const tip=[hinge[0]+stair.frame.ux*1.98,hinge[1]+stair.frame.uz*1.98];
      openLeaf(art,hinge,tip,h+.09,obstacles);
      for(const lift of [.33,1.20]) {
        art.box(hinge[0],h+lift,hinge[1],.129,.052,.129,lead);
      }
    }
  }
  art.finish();
  scene.add(group);
  return {obstacles,heightAt};
}
