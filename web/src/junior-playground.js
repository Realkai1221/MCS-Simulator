// The school’s 2021 playground photograph shows a timber fort and rope bridge
// among mature trees. See data/junior-playground.md for the site evidence.
import {Color,Group,MathUtils} from 'three';
import {FlatBuilder,ringOf,rgb} from './geom.js';
import {groundMaterial} from './ground-material.js';
import {makeArt} from './world-art.js';
import {drawJuniorPlayFort} from './junior-play-furniture.js';

export const JUNIOR_PLAYGROUND_ID='w904311981';

export function drawJuniorPlayground(scene,_landscape,data,terrain) {
  const area=data.areas.find(a=>a.id===JUNIOR_PLAYGROUND_ID && a.k===9);
  if(!area) return {obstacles:[],heightAt:()=>undefined};

  const group=new Group();
  group.name='The Spit timber playground';
  const floor=new FlatBuilder(terrain.bounds?terrain:null,1.4);
  floor.poly(area.r.map(ringOf),.03,rgb('#75805f'));
  const mesh=floor.mesh(groundMaterial('grass'),-97.8);
  const p=mesh.geometry.getAttribute('position'),colors=mesh.geometry.getAttribute('color');
  const grass=new Color('#839469'),earth=new Color('#938772'),shade=new Color('#716f56');
  const tint=new Color();
  const stems=[];
  for(let i=0;i<data.trees.length;i+=4) {
    const [x,z]=[data.trees[i],data.trees[i+1]];
    if(Math.hypot(x+94,z+94)<34) stems.push([x,z]);
  }
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i);
    const distance=Math.hypot((x+94)*.73,z+95);
    const stemDistance=stems.reduce((d,[tx,tz])=>Math.min(d,Math.hypot(x-tx,z-tz)),Infinity);
    tint.copy(earth).lerp(grass,MathUtils.smoothstep(distance,3,9))
      .lerp(shade,.88*(1-MathUtils.smoothstep(stemDistance,.45,2.6)));
    colors.setXYZ(i,tint.r,tint.g,tint.b);
  }
  mesh.name='The Spit tree-shaded clearing';
  mesh.frustumCulled=true;
  group.add(mesh);
  const art=makeArt(group);
  const platform=drawJuniorPlayFort(art,terrain);
  art.finish();
  scene.add(group);
  return platform;
}
