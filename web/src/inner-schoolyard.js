import {rgb} from './geom.js';
import {addMainQuadPaving} from './main-quad-paving.js';

// The perimeter follows the courtyard faces of OSM w130879259 (1928),
// w130878463 (Science) and w130878464 (Colin Sanders). Stop at the north
// passage short of Big School. Continue the tarmac around the Science return
// to the paved forecourt beside Quinn. The final edge meets the parking bays.
const yard = [
  [20.4,115.5],[21.2,105],[16.9,104.7],[17.2,101.3],[21.9,101.7],
  [22.6,92.5],[18,92.1],[18.3,87.7],[21.9,88],[21.8,89.9],
  [25.4,90.2],[26.1,81.3],[18.6,80.7],[19.6,68.3],
  [28.2,61.8],[47.9,95.6],[53.8,92.2],[60.8,104.3],[64.7,102.1],
  [69.3,110.1],[71.8,108.7],[71.2,107.6],[74.8,105.5],[77.4,110],
  [79.55,108.72],[80.32,110.02],[83.45,108.15],[85.1,110.65],[86.05,112.25],
  [92.2,121.8],[83.3,126.8],[86.4,132.3],[81.9,133.9],[70.6,113],
  [26.2,139.1],[30.9,147.1],[22.8,147.84],[21,118.13],
];

// The January 2014 EA 20 cm orthophoto shows four Kingball courts. Each entry
// gives the first painted corner and the width/length vectors in world metres.
// Unlike the others, the northern court points back towards the 1928 Building.
const courts = [
  {corner:[38.4,78.1], across:[-7.7,3.6], along:[-5.7,-9.8]},
  {corner:[36.9,88.4], across:[8.2,-.2], along:[-.1,11.9]},
  {corner:[47.6,104.8], across:[7.6,-3.6], along:[5.6,10.9]},
  {corner:[28.1,116.3], across:[7.9,-3.4], along:[4.6,10.8]},
];

// The rounded end and diagonal divide the seven playing spaces. The local
// template approximates paint too soft to trace independently in every court.
const outline=[[0,0],[.20,0],[.40,.018],[.55,.05],[.71,.105],[.86,.20],
  [.96,.30],[1,.38],[1,1],[0,1]];

export function addInnerSchoolyard(surface,details,planting) {
  // Both the school's 2019 illustration and the 2025 plan retain this tree.
  const bed=Array.from({length:24},(_,i)=>{
    const t=i*Math.PI/12;
    return [26.3+2.05*Math.cos(t),98.3+1.9*Math.sin(t)];
  });
  surface.poly([yard,bed],.045,rgb('#747574'));
  planting.poly([bed],.050,rgb('#758061'));
  // Narrow grass strip on the forecourt side of the Science end wall.
  planting.poly([[[79.55,108.72],[82.6,106.9],[83.45,108.15],[80.32,110.02]]],.050,rgb('#7c8b68'));
  details.ribbon([...bed,bed[0]],.14,.065,rgb('#aaa99a'),false);

  addMainQuadPaving(details);
}

export function addKingballPaint(details) {
  const green=rgb('#658275'), white=rgb('#e5e4d5');
  for (const {corner,across,along} of courts) {
    const at=([u,v])=>[corner[0]+across[0]*u+along[0]*v,corner[1]+across[1]*u+along[1]*v];
    const ring=outline.map(at);
    details.poly([ring],.054,green);
    details.ribbon([...ring,ring[0]],.095,.061,white,false);
    for (const line of [
      [[0,.38],[1,.38]], [[.55,.05],[.55,1]], [[0,0],[.55,1]], [[.55,.76],[1,.76]],
    ]) details.ribbon(line.map(at),.085,.061,white,false);
  }
}
