import * as THREE from 'three';
import {Footprints} from './world-data.js';
import {drawTennisCourts} from './courts.js';
import {makeArt} from './world-art.js';
import {SportsNet} from './sports-net.js';
import {christChurchPitches, drawFootballPitches} from './football-pitches.js';
import {drawCricketSquare} from './cricket-square.js';

import {drawCourtFinishes,grassCourtIds,hardCourtIds,netballId} from './christ-church-courts.js';
import {drawChristChurchCourtFixtures} from './christ-church-court-fixtures.js';
import {drawPavilionForecourt} from './pavilion-forecourt.js';
import {drawPracticeNets} from './cricket-practice.js';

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

export function hasChristChurchSurface(area) {
  return ['w122664721','w940696212',netballId].includes(area.id) ||
    grassCourtIds.has(area.id) || hardCourtIds.has(area.id);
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
  const art=makeArt(group),summerArt=makeArt(summer);
  const lawns=data.areas.filter(a=>grassCourtIds.has(a.id)), hard=data.areas.filter(a=>hardCourtIds.has(a.id));
  drawCourtFinishes(summer,lawns,terrain,{grass:true});
  drawCourtFinishes(group,hard,terrain,{netball:data.areas.find(a=>a.id===netballId)});
  const tennisWalls=drawTennisCourts(summer,summerArt,lawns,terrain.height,'Christ Church grass',true,{netsOnly:true,surfaceRise:.048});
  const obstacles=drawTennisCourts(group,art,hard,terrain.height,'Christ Church all-weather',false,{netsOnly:true,surfaceRise:.048,detailedNets:true});
  obstacles.push(...drawChristChurchCourtFixtures(group,art,hard,terrain));
  tennisWalls.push(...drawPavilionForecourt(art,summerArt,data,terrain));
  if(frames.length) drawCricketSquare(summerArt,terrain);
  summerArt.finish();
  const nets=new SportsNet();
  const practice=data.areas.find(a=>a.id==='w940696212');
  if (practice) drawPracticeNets(group,art,nets,practice,terrain,obstacles);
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
