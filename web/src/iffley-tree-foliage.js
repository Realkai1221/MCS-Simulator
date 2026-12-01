import * as THREE from 'three';
import {twigTextures} from './foliage.js';
import {seededRandom} from './world-art.js';

// One reusable cluster grows out from a branch tip. Each curved strip carries
// several sprays of small cut-out leaves, with open space between stems.
export function iffleyTreeFoliage(high) {
  const xyz=[],normals=[],colours=[],uv=[],indices=[];
  const random=seededRandom(8936),count=high?23:12;
  for(let i=0;i<count;i++) {
    const height=2*((i+.5)/count)-1,radial=Math.sqrt(1-height*height);
    const azimuth=i*2.399963+.4*random(),c=Math.cos(azimuth),s=Math.sin(azimuth);
    const direction=new THREE.Vector3(c*radial,height,s*radial);
    const side=new THREE.Vector3(-s,0,c).applyAxisAngle(direction,random()*1.56-.78);
    const reach=.80+.23*random(),width=(high?.55:.66)*(.77+.46*random());
    const tint=.88+.19*random()+.09*height,first=xyz.length/3;
    for(const [length,spread,rise,v] of [[.05,.44,-.10,0],[.53,1,.13,.53],[1,.88,.06,1]]) {
      const centre=direction.clone().multiplyScalar(length*reach);
      centre.y+=rise;
      for(const sign of [-1,1]) {
        const p=centre.clone().addScaledVector(side,sign*width*spread);
        xyz.push(p.x,p.y,p.z);
        const n=p.clone();
        n.y+=.62;
        n.normalize();
        normals.push(n.x,n.y,n.z);
        const shade=tint*(.86+.14*length);
        colours.push(shade,shade,shade*.94);
        uv.push(sign===-1?.502:.998,v);
      }
    }
    for(const j of [0,2]) indices.push(first+j,first+j+2,first+j+1,first+j+2,first+j+3,first+j+1);
  }
  const geometry=new THREE.BufferGeometry();
  for(const [key,values,size] of [['position',xyz,3],['normal',normals,3],['color',colours,3],['uv',uv,2]]) {
    geometry.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
  }
  geometry.setIndex(indices);
  const {foliated}=twigTextures(false),material=new THREE.MeshLambertMaterial({
    map:foliated,vertexColors:true,alphaTest:.32,side:THREE.DoubleSide,
  });
  // Both faces of a thin spray belong to the same bough. The rounded normal
  // and scattered skylight keep the shaded underside readable in daylight.
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= 1.45;');
  };
  material.addEventListener('dispose',()=>foliated.dispose());
  return {geometry,material};
}
