import * as THREE from 'three';

// Use the same world-space aggregate on both sides of a painted court line.
const tarmacGrain = `float mottling = patchNoise(p*.22 + vec2(14., 3.)) - .5;
      float stone = patchNoise(p*21.) - .5;
      diffuseColor.rgb *= 1. + .19*mottling + .10*(patchNoise(p*1.4)-.5)
                            + .34*stone*nearDetail;`;

// World-space metres keep the grain at walking scale on every road and path.
export function groundMaterial(surface) {
  const material = new THREE.MeshLambertMaterial({vertexColors:true, depthTest:false, depthWrite:false});
  const details = {
    grass: `float field = patchNoise(p*.10) - .5;
      float tufts = patchNoise(p*2.4) - .5;
      float blades = sin(p.x*38.+p.y*24.+tufts*15.);
      diffuseColor.rgb *= 1. + .20*field + .13*tufts + .045*blades*nearDetail;
      diffuseColor.r += .008*field;`,
    pitch: `float band = .5+.5*cos(dot(p,vec2(.16,.36)));
      diffuseColor.rgb *= .95+.07*band+.12*(patchNoise(p*.65)-.5)
                           + .12*nearDetail*(patchNoise(p*17.)-.5);`,
    road: `float aggregate = patchNoise(p*35.);
      diffuseColor.rgb *= 1.+.12*(patchNoise(p*.25)-.5) + .28*(aggregate-.5)*nearDetail;`,
    parking: tarmacGrain,
    kingball: `float wear = smoothstep(.31,.78,patchNoise(p*.48));
      float pores = smoothstep(.58,.8,patchNoise(p*25.));
      float exposed = .10 + .33*wear + .43*pores*nearDetail;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.175,.178,.175), exposed);
      ` + tarmacGrain,
    path: `float grit = patchNoise(p*14.);
      diffuseColor.rgb *= 1.+.16*(patchNoise(p*1.1)-.5) + .22*(grit-.5)*nearDetail;`,
    court: `diffuseColor.rgb *= 1.+.05*(patchNoise(p*.35)-.5)
                  + .08*(patchNoise(p*24.)-.5)*nearDetail;`,
  };
  material.customProgramCacheKey = () => 'oxford-ground-' + surface;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 groundMetres;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', 'groundMetres=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>'
    );
    shader.fragmentShader = `varying vec2 groundMetres;
      float groundHash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float patchNoise(vec2 p) {
        vec2 b=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(groundHash(b),groundHash(b+vec2(1.,0.)),f.x),
                   mix(groundHash(b+vec2(0.,1.)),groundHash(b+1.),f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p=groundMetres;
      float nearDetail=1.-smoothstep(.008,.12,length(fwidth(p)));
      ` + details[surface]);
  };
  return material;
}
