import * as THREE from 'three';
import {ringOf} from './geom.js';
import {Footprints,frameOf} from './world-data.js';
import {drawTennisCourts} from './courts.js';
import {makeArt} from './world-art.js';
import {SportsNet} from './sports-net.js';
import {christChurchPitches, drawFootballPitches} from './football-pitches.js';
import {drawCricketSquare} from './cricket-square.js';

function pitchPoint(frame,terrain) {
  const c=Math.cos(frame.angle), s=Math.sin(frame.angle);
  return (u,v,h=0)=>{
    const x=frame.x+u*c-v*s, z=frame.z+u*s+v*c;
    return [x,terrain.height(x,z)+h,z];
  };
}

function netWall(obstacles,a,b) {
  const dx=b[0]-a[0], dz=b[2]-a[2], length=Math.hypot(dx,dz);
  const x=-dz*.095/length, z=dx*.095/length;
  obstacles.push([[[a[0]+x,a[2]+z],[b[0]+x,b[2]+z],[b[0]-x,b[2]-z],[a[0]-x,a[2]-z]]]);
}

function drawGoal(art,nets,frame,end,terrain,obstacles) {
  const point=pitchPoint(frame,terrain);
  const mouth=end*frame.length/2;
  const at=(depth,side,h=0)=>point(mouth+end*depth,side,h);
  const pole='#eeeadd', cord='#dcdcc8', half=3.71, height=2.49;
  for (const side of [-half,half]) {
    const foot=at(0,side), top=at(0,side,height), topBack=at(.84,side,height-.10), heel=at(2,side,.05);
    art.beam(foot,top,.10,.10,pole);
    art.beam(top,topBack,.048,.048,pole);
    art.beam(topBack,heel,.042,.042,pole);
    art.beam(foot,heel,.05,.05,pole);
    nets.panel(foot,heel,topBack,top,.13,cord);
    netWall(obstacles,foot,heel);
  }
  const bar=(depth,h,w)=>art.beam(at(depth,-half,h),at(depth,half,h),w,w,pole);
  bar(0,height,.10); bar(.84,height-.10,.035); bar(2,.05,.05);
  nets.panel(at(0,-half,height),at(0,half,height),at(.84,half,height-.10),at(.84,-half,height-.10),.13,cord);
  nets.panel(at(2,-half,.05),at(2,half,.05),at(.84,half,height-.10),at(.84,-half,height-.10),.13,cord);
  netWall(obstacles,at(2,-half),at(2,half));
}

// The builder records four lanes, a 4 m green frame and two shades of
// artificial turf. The OSM polygon locates the 26 m facility on the survey.
function drawPracticeNets(art,nets,record,terrain,obstacles) {
  const frame=frameOf(ringOf(record.r[0]));
  const at=pitchPoint(frame,terrain), l=frame.length/2, w=frame.width/2;
  const lanes=4, stations=4, steel='#39674f', cord='#344e40';
  // The run-ups approach from the open playing field at the southern end.
  const back=Math.sin(frame.angle)>0 ? -l : l;
  const uAt=i=>back*(1-2*i/stations), vAt=i=>-w+2*w*i/lanes;
  for(let row=0;row<stations;row++) {
    const u=uAt(row), next=uAt(row+1);
    for(let lane=0;lane<=lanes;lane++) {
      const v=vAt(lane), a=at(u,v), b=at(next,v), d=at(u,v,4), c=at(next,v,4);
      if (lane===0 || lane===lanes) {
        art.beam(a,d,.065,.065,steel);
        if(row===stations-1) art.beam(b,c,.065,.065,steel);
      }
      art.beam(d,c,.034,.034,steel);
      nets.panel(a,b,c,d,.05,cord);
      netWall(obstacles,a,b);
      if (lane===lanes) continue;
      const other=vAt(lane+1);
      const turf=(left,right,tint)=>art.surface([at(u,left,.10),at(next,left,.10),at(next,right,.10),at(u,right,.10)],tint,'grass');
      turf(v,v+.36,'#447653'); turf(v+.36,other-.36,'#779264'); turf(other-.36,other,'#447653');
      nets.panel(d,c,at(next,other,4),at(u,other,4),.05,cord);
      if(row===0) {
        nets.panel(a,at(u,other),at(u,other,4),d,.05,cord);
        netWall(obstacles,a,at(u,other));
      }
    }
    art.beam(at(u,-w,4),at(u,w,4),.075,.075,steel);
  }
  art.beam(at(-back,-w,4),at(-back,w,4),.075,.075,steel);
}

// These eleven marked rectangles are on the eastern grass lawn. The three
// hard courts beyond the pavilion are a separate facility.
const grassCourts = new Set(Array.from({length:11},(_,i)=>'w'+(925232323+i)));
export function isSeasonalPitch(area) {
  return area.id==='w122664721' || grassCourts.has(area.id);
}

export function drawChristChurchSports(scene,data,terrain,season) {
  const group=new THREE.Group();
  group.name='Christ Church Sports Ground';
  const summer=new THREE.Group(), football=new THREE.Group();
  summer.name='Christ Church summer tennis';
  football.name='Christ Church football layout';
  group.add(summer,football);
  const frames=christChurchPitches(data);
  drawFootballPitches(football,frames,terrain);
  const goals=makeArt(football), goalNets=new SportsNet(), goalWalls=[];
  for (const frame of frames) {
    for (const end of [-1,1]) drawGoal(goals,goalNets,frame,end,terrain,goalWalls);
  }
  goalNets.finish(football,'Christ Church goal nets');
  goals.finish();
  const summerArt=makeArt(summer);
  const tennisWalls=drawTennisCourts(summer,summerArt,data.areas.filter(a=>grassCourts.has(a.id)),terrain.height,'Christ Church grass',true);
  if(frames.length) drawCricketSquare(summerArt,terrain);
  summerArt.finish();
  const art=makeArt(group), nets=new SportsNet(), obstacles=[];
  const practice=data.areas.find(a=>a.id==='w940696212');
  if (practice) drawPracticeNets(art,nets,practice,terrain,obstacles);
  nets.finish(group,'Christ Church cricket nets');
  art.finish();
  scene.add(group);
  const tennis=new Footprints(tennisWalls), goalsAndNets=new Footprints(goalWalls);
  function setSeason(key) {
    summer.visible=key==='summer';
    football.visible=!summer.visible;
  }
  setSeason(season);
  return {obstacles,setSeason,contains:(x,z)=>(summer.visible?tennis:goalsAndNets).contains(x,z)};
}
