import * as THREE from 'three';
import {ringOf} from './geom.js';
import {frameOf} from './world-data.js';
import {addTurfSampling} from './playing-turf.js';

const aerialCorners = [[-46.8,343.8],[7.6,314.5],[53.0,397.2],[-.7,427.2]];
const aerialSource = 'https://environment.data.gov.uk/KB6uNVj5ZcJr7jUP/ArcGIS/rest/services/Vertical_Aerial_Photography_Catalogues/FeatureServer/0/32002';

export function christChurchPitches(data) {
  if (!data.mapFeatures?.some(feature => feature.id === 'christ-church-sports-ground')) return [];
  const frames = [];
  const mapped = data.areas.find(area => area.id === 'w122664721');
  if (mapped?.r?.[0]) {
    frames.push({...frameOf(ringOf(mapped.r[0])), source:'https://www.openstreetmap.org/way/122664721'});
  }
  // The second set of painted lines can be seen in the 11 January 2014
  // survey. Average opposite sidelines to obtain its long axis and centre.
  const [a,b,c,d] = aerialCorners;
  const distance = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]);
  const southern={
    x:(a[0]+b[0]+c[0]+d[0])/4, z:(a[1]+b[1]+c[1]+d[1])/4,
    angle:Math.atan2(c[1]-b[1]+d[1]-a[1],c[0]-b[0]+d[0]-a[0]),
    length:(distance(b,c)+distance(a,d))/2, width:(distance(a,b)+distance(c,d))/2,
    source:aerialSource,
  };
  // The practice cage postdates the photograph and now occupies one corner
  // of its northern penalty area. Keep the traced dimensions and leave 3 m
  // between the modern cage and the relocated goal line.
  const practice=data.areas.find(area=>area.id==='w940696212');
  if (practice) {
    const c=Math.cos(southern.angle), s=Math.sin(southern.angle);
    const furthest=Math.max(...ringOf(practice.r[0]).map(([x,z])=>
      (x-southern.x)*c+(z-southern.z)*s));
    const offset=Math.max(0,furthest+3+southern.length/2);
    southern.x+=offset*c;
    southern.z+=offset*s;
  }
  frames.push(southern);
  return frames;
}

function markedGrass() {
  const material = new THREE.MeshLambertMaterial({color:0xffffff,depthTest:false,depthWrite:false});
  const turf = new THREE.Color('#83a76a'), chalk = new THREE.Color('#ececdb');
  material.customProgramCacheKey = () => 'christ-church-marked-grass-v1';
  material.onBeforeCompile = shader => {
    addTurfSampling(shader);
    shader.uniforms.turfColour = {value:turf};
    shader.uniforms.chalkColour = {value:chalk};
    shader.vertexShader = `attribute vec2 pitchMetres;
      attribute vec2 pitchHalfSize;
      varying vec2 fieldPoint;
      varying vec2 fieldSize;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        fieldPoint = pitchMetres;
        fieldSize = pitchHalfSize;`);
    shader.fragmentShader = `uniform vec3 turfColour, chalkColour;
      varying vec2 fieldPoint;
      varying vec2 fieldSize;
      float pitchBox(vec2 p, vec2 halfSize) {
        vec2 d = abs(p) - halfSize;
        return length(max(d, 0.)) + min(max(d.x, d.y), 0.);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = fieldPoint, h = fieldSize;
        vec2 edge = h - abs(p);
        float inward = edge.x;
        // Full field and halfway lines, centre circle, and four corner arcs.
        float line = min(abs(min(edge.x,edge.y)-.06), abs(p.x));
        line = min(line, abs(length(p)-9.15));
        line = min(line, abs(length(edge)-1.));
        // Mirroring the goal lines draws equal goal/penalty areas at both ends.
        line = min(line, abs(pitchBox(vec2(inward-8.25,p.y),vec2(8.25,20.16))));
        line = min(line, abs(pitchBox(vec2(inward-2.75,p.y),vec2(2.75,9.16))));
        float fromSpot = length(vec2(inward-11.,p.y));
        float penaltyArc = max(abs(fromSpot-9.15),16.5-inward);
        line = min(line,penaltyArc);
        // Three painted spots share an analytic, antialiased edge with the lines.
        line = min(line,min(length(p),fromSpot)-.13);
        float footprint = max(.008, .5 * max(fwidth(p.x),fwidth(p.y)));
        // Keep subpixel chalk legible in the overhead view, while its walked-up
        // width remains 12 cm.
        float halfLine = max(.06,.48*footprint);
        float paint = (1.-smoothstep(halfLine-footprint,halfLine+footprint,line)) *
                      clamp(.12/footprint,.72,1.);
        float stripe = smoothstep(-.22,.22,sin((p.x+h.x)/h.x*3.14159265*10.));
        float wear = sin(p.x*.27+p.y*.16)*sin(p.y*.31-p.x*.12);
        float grain = sward(turfXZ);
        float grass = (.85+.135*stripe+.025*wear)*grain;
        float goalWear=exp(-inward*inward/21.-p.y*p.y/27.);
        vec3 pitchColour=mix(turfColour,vec3(.246,.221,.128),.57*goalWear);
        diffuseColor.rgb = mix(pitchColour*grass, chalkColour*(.90+.10*grain), paint);
      `);
  };
  return material;
}

export function drawFootballPitches(scene, frames, terrain) {
  if (!frames.length) return;
  const positions = [], metres = [], sizes = [], indices = [];
  for (const frame of frames) {
    const {x,z,length,width,angle} = frame, c = Math.cos(angle), s = Math.sin(angle);
    const cols = Math.ceil(length/2.5), rows = Math.ceil(width/2.5);
    const first = positions.length/3;
    for (let row=0; row<=rows; row++) {
      const v = width*(row/rows-.5);
      for (let col=0; col<=cols; col++) {
        const u = length*(col/cols-.5);
        const px = x+u*c-v*s, pz = z+u*s+v*c;
        positions.push(px,terrain.height(px,pz)+.045,pz);
        metres.push(u,v);
        sizes.push(length/2,width/2);
        if (row < rows && col < cols) {
          const i = first+row*(cols+1)+col, below = i+cols+1;
          indices.push(i,below,i+1, i+1,below,below+1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('pitchMetres',new THREE.Float32BufferAttribute(metres,2));
  geometry.setAttribute('pitchHalfSize',new THREE.Float32BufferAttribute(sizes,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry,markedGrass());
  mesh.name = 'Christ Church football pitches';
  // Draw over existing turf and ahead of higher-priority mapped paved surfaces.
  mesh.renderOrder = -97;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
