import * as THREE from 'three';
import {loadAerialMetadata} from './map-aerial.js';

const textureUrl = new URL('../data/oxford-aerial-ground.webp', import.meta.url);

function loadPhoto() {
  // Zero scale samples the feathered image edge while the survey is loading.
  const uniforms = {
    aerialGround: {value: null},
    aerialProjection: {value: new THREE.Vector4(0, 0, 0, 0)},
  };
  Promise.all([loadAerialMetadata(), new THREE.TextureLoader().loadAsync(textureUrl.href)])
    .then(([metadata, texture]) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      const [west, north, east, south] = metadata.bounds;
      // TextureLoader flips the north-up image, placing the north edge at v=1.
      uniforms.aerialProjection.value.set(west, south, 1 / (east - west), 1 / (north - south));
      uniforms.aerialGround.value = texture;
    })
    .catch(error => console.warn('Oxford aerial ground unavailable.', error));
  return uniforms;
}

function addPhoto(material, getUniforms) {
  const compile = material.onBeforeCompile;
  const originalKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => originalKey + '|oxford-aerial-ground';
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    Object.assign(shader.uniforms, getUniforms());
    shader.vertexShader = `uniform vec4 aerialProjection;
      varying vec2 aerialUv;
    ` + shader.vertexShader.replace('#include <project_vertex>', `
      vec2 aerialXZ = (modelMatrix * vec4(transformed, 1.)).xz;
      aerialUv = (aerialXZ - aerialProjection.xy) * aerialProjection.zw;
      #include <project_vertex>`);
    // Apply after the surface's own grain and vertex colours, before scene lighting.
    shader.fragmentShader = `uniform sampler2D aerialGround;
      varying vec2 aerialUv;
    ` + shader.fragmentShader.replace('#include <alphamap_fragment>', `
      vec2 edge = min(aerialUv, 1. - aerialUv);
      float coverage = smoothstep(0., .01, min(edge.x, edge.y));
      float distant = smoothstep(35., 115., length(vViewPosition));
      vec4 photo = texture2D(aerialGround, aerialUv);
      diffuseColor.rgb = mix(diffuseColor.rgb, photo.rgb, .74 * photo.a * coverage * distant);
      #include <alphamap_fragment>`);
  };
  material.needsUpdate = true;
}

// Only the terrain base and vegetated land share this sampler. Load once on
// first render, so world construction and the first frame can proceed offline.
export function applyAerialGround(...materials) {
  let uniforms;
  const getUniforms = () => uniforms ??= loadPhoto();
  for (const material of materials) addPhoto(material, getUniforms);
}
