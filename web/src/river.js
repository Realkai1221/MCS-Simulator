import * as THREE from 'three';

// Water shares the Oxford sky colours. Near the White Bridges a second, small
// camera captures the real trees, bridge rails and buildings in the reflection.
export function createRiver() {
  const uniforms = {
    riverTime: {value: 0}, riverRain: {value: 0},
    riverHorizon: {value: new THREE.Color('#c4d9de')}, riverSky: {value: new THREE.Color('#7dabbf')},
    riverMirror: {value: null}, riverProjection: {value: new THREE.Matrix4()}, riverHasMirror: {value: 0},
  };
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true, shininess: 85, specular: 0x9daaa0, depthTest: false, depthWrite: false,
  });
  material.customProgramCacheKey = () => 'cherwell-reflection-v1';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 riverPosition;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', 'riverPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>'
    );
    shader.fragmentShader = `varying vec3 riverPosition;
      uniform float riverTime, riverRain, riverHasMirror;
      uniform vec3 riverHorizon, riverSky;
      uniform mat4 riverProjection;
      uniform sampler2D riverMirror;
    ` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = riverPosition.xz;
        float longWave = sin(dot(p,vec2(.87,1.24)) - riverTime*1.38 + .8*sin(p.x*.19));
        float close = 1.0 - smoothstep(24., 110., distance(cameraPosition,riverPosition));
        float crossWave = sin(dot(p,vec2(3.1,-1.4)) + riverTime*2.06);
        float smallWave = sin(dot(p,vec2(4.3,6.7)) - riverTime*3.2 + crossWave);
        vec2 slope = vec2(.052*crossWave + .025*smallWave*close, .074*longWave + .023*crossWave);
        slope *= 1.0 + .42*riverRain;
        vec3 riverNormal = normalize(vec3(slope.x,1.,slope.y));
        diffuseColor.rgb *= vec3(.44,.54,.43);
      `)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mat3(viewMatrix) * riverNormal);')
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(cameraPosition - riverPosition);
        vec3 reflected = reflect(-eye,riverNormal);
        vec3 reflection = mix(riverHorizon,riverSky,sqrt(clamp(reflected.y,0.,1.)));
        if (riverHasMirror > .5) {
          vec4 projected = riverProjection * vec4(riverPosition,1.);
          vec2 uv = .5 + .5 * projected.xy / max(.001,projected.w);
          uv += slope * .033;
          float edge = min(min(uv.x,uv.y), min(1.-uv.x,1.-uv.y));
          if (projected.w > 0. && edge > 0.)
            reflection = mix(reflection,texture2D(riverMirror,uv).rgb,smoothstep(0.,.045,edge));
        }
        float fresnel = .17 + .68*pow(1.-clamp(dot(eye,riverNormal),0.,1.),2.4);
        outgoingLight = mix(outgoingLight,reflection,fresnel);
        #include <opaque_fragment>
      `);
  };

  const mirror = new THREE.PerspectiveCamera(), projection = new THREE.Matrix4();
  const look = new THREE.Vector3(), clip = new THREE.Plane(), clipVector = new THREE.Vector4(), corner = new THREE.Vector4();
  let target, nextCapture = 0;
  function update(elapsed, env, renderer, scene, camera, level, enableMirror) {
    uniforms.riverTime.value += elapsed;
    uniforms.riverRain.value = env.rain;
    uniforms.riverHorizon.value.copy(env.uniforms.horizon.value);
    uniforms.riverSky.value.copy(env.uniforms.top.value);
    const near = Math.hypot(camera.position.x + 55, camera.position.z + 20) < 180;
    if (!enableMirror || !near || camera.position.y < level + .16) {
      uniforms.riverHasMirror.value = 0;
      nextCapture = 0;
      return;
    }
    nextCapture -= elapsed;
    if (nextCapture > 0) return;
    nextCapture = .14;
    if (!target) {
      target = new THREE.WebGLRenderTarget(480, 288, {generateMipmaps: false});
      uniforms.riverMirror.value = target.texture;
    }
    camera.updateMatrixWorld();
    camera.getWorldDirection(look);
    look.y *= -1;
    mirror.position.copy(camera.position);
    mirror.position.y = 2 * level - mirror.position.y;
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);
    mirror.up.y *= -1;
    mirror.lookAt(look.add(mirror.position));
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    projection.multiplyMatrices(camera.projectionMatrix,mirror.matrixWorldInverse);
    uniforms.riverProjection.value.copy(projection);

    // Use the river surface as an oblique near plane. This removes the underside
    // of the ground from the reflection, including banks below the waterline.
    clip.normal.set(0,1,0);
    clip.constant = -level + .03;
    clip.applyMatrix4(mirror.matrixWorldInverse);
    clipVector.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const m = mirror.projectionMatrix.elements;
    corner.set((Math.sign(clipVector.x)+m[8])/m[0], (Math.sign(clipVector.y)+m[9])/m[5], -1, (1+m[10])/m[14]);
    clipVector.multiplyScalar(2/clipVector.dot(corner));
    m[2]=clipVector.x; m[6]=clipVector.y; m[10]=clipVector.z+1; m[14]=clipVector.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    const previous = renderer.getRenderTarget(), shadows = renderer.shadowMap.autoUpdate;
    material.visible = false;
    renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene,mirror);
      uniforms.riverHasMirror.value = 1;
    } finally {
      renderer.setRenderTarget(previous);
      renderer.shadowMap.autoUpdate = shadows;
      material.visible = true;
    }
  }
  return {material, update};
}
