// A wrapping cloud panorama is painted once and shared by all three skies.
import * as THREE from 'three';

const TIMES = {
  morning: {
    zenith: 0x779bc6, horizon: 0xfae0bd, cloud: 0xfff5e6, cloudShade: 0xb5bcc6,
    distantLand: 0x9da994, skyLight: 0xe4efff, groundLight: 0xc8bb9a,
    sunlight: 0xffddaa, sun: [0.76, 0.48, -0.43], strength: 1.75,
  },
  day: {
    zenith: 0x5794bd, horizon: 0xe0e9de, cloud: 0xfffcf0, cloudShade: 0xb7cbd4,
    distantLand: 0xa2b3a1, skyLight: 0xe9f5ff, groundLight: 0xc7bc92,
    sunlight: 0xffe9c5, sun: [-0.67, 0.86, 0.36], strength: 2.0,
  },
  evening: {
    zenith: 0x8293b6, horizon: 0xf3c597, cloud: 0xffebc5, cloudShade: 0xc09eac,
    distantLand: 0xab9c91, skyLight: 0xe5dce4, groundLight: 0xd0af8f,
    sunlight: 0xffc88b, sun: [-0.92, 0.34, -0.17], strength: 1.78,
  },
};

function paintClouds() {
  const width = 768, height = 160;
  const bytes = new Uint8Array(width * height * 4);
  let seed = 1480;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function puff(cx, cy, rx, ry, opacity, highlight) {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(height - 1, cy + ry); y++) {
      const dy = (y - cy) / ry;
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx;
        const edge = THREE.MathUtils.clamp((1 - dx * dx - dy * dy) * 1.9, 0, 1);
        const density = edge * edge * (3 - 2 * edge) * opacity;
        const offset = (y * width + ((x % width) + width) % width) * 4;
        const previous = bytes[offset] / 255;
        const blend = Math.max(0, density - previous);
        const light = THREE.MathUtils.clamp(highlight + 0.28 * dy, 0, 1);
        if (blend > 0) {
          bytes[offset + 1] = 255 * ((previous * bytes[offset + 1] / 255 + blend * light) / density);
          bytes[offset] = 255 * density;
        }
      }
    }
  }
  // Compact cumulus sit behind longer, higher wisps. Leaving gaps preserves clear blue overhead.
  for (let n = 0; n < 25; n++) {
    const x = (n + random() * 0.72) / 25 * width;
    const y = 7 + Math.pow(random(), 1.5) * 87;
    const bankWidth = 16 + random() * 56;
    const bankHeight = 4 + random() * 13;
    const parts = Math.round(4 + random() * 7);
    const opacity = 0.48 + random() * 0.39;
    puff(x, y, bankWidth * 0.6, bankHeight * 0.31, opacity * 0.77, 0.35);
    for (let part = 0; part < parts; part++) {
      const u = part / (parts - 1) - 0.5;
      const rise = Math.cos(u * Math.PI) * bankHeight;
      puff(x + u * bankWidth, y + rise * 0.30,
        4 + random() * bankWidth * 0.22, 2 + rise * (0.4 + random() * 0.55),
        opacity * (0.75 + random() * 0.25), 0.64 + random() * 0.30);
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = random() * width, y = 58 + random() * 77;
    puff(x, y, 18 + random() * 48, 0.8 + random() * 2, 0.13 + random() * 0.12, 0.9);
  }
  const texture = new THREE.DataTexture(bytes, width, height, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const skyVertex = `
  varying vec3 direction;
  void main() {
    direction = position;
    // Keep the sky centred around the eye on both the flyover and the walking camera.
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = clip.xyww;
  }`;
const skyFragment = `
  uniform vec3 zenith, horizon, cloud, cloudShade, distantLand, sunDirection, sunlight;
  uniform sampler2D cloudTexture;
  uniform float cloudShift;
  varying vec3 direction;
  void main() {
    vec3 ray = normalize(direction);
    float altitude = max(ray.y, 0.0);
    vec3 color = mix(horizon, zenith, pow(altitude, 0.57));
    float towardSun = max(dot(ray, sunDirection), 0.0);
    color = mix(color, sunlight, 0.37 * pow(towardSun, 14.0));
    color = mix(color, vec3(1.0, 0.97, 0.84), smoothstep(0.99983, 0.99991, towardSun));
    float angle = atan(ray.z, ray.x);
    vec2 uv = vec2(angle / 6.2831853 + 0.5 + cloudShift, altitude);
    vec2 paint = texture2D(cloudTexture, uv).rg;
    color = mix(color, mix(cloudShade, cloud, paint.g), paint.r * smoothstep(0.005, 0.055, altitude));

    // Low, tree-lined ridges at the horizon keep the model's distant edge in the haze.
    float ridge = 0.010 + 0.006 * sin(5.0 * angle) + 0.004 * cos(9.0 * angle) + 0.002 * sin(19.0 * angle);
    color = mix(color, mix(horizon, distantLand, 0.36), 1.0 - smoothstep(ridge - 0.004, ridge + 0.004, ray.y));
    float nearRidge = -0.007 + 0.006 * cos(4.0 * angle) + 0.004 * sin(14.0 * angle);
    color = mix(color, distantLand, (1.0 - smoothstep(nearRidge - 0.003, nearRidge + 0.003, ray.y)) * 0.71);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

function makeSwifts(scene) {
  const count = 7;
  const vertices = new Float32Array(count * 5 * 3);
  const indices = [];
  for (let i = 0; i < count; i++) {
    const base = i * 5;
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 3, base + 4);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(vertices, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setIndex(indices);
  const birds = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color: 0x514d4b, side: THREE.DoubleSide}));
  birds.frustumCulled = false;
  scene.add(birds);
  return (time) => {
    for (let i = 0; i < count; i++) {
      const a = time * (0.068 + 0.003 * i) + i * 1.37;
      const cos = Math.cos(a), sin = Math.sin(a);
      const x = (52 + 4 * i) * cos - 8;
      const y = 24 + i * 1.5 + 3 * Math.sin(a * 1.71);
      const z = (39 + 3 * i) * sin + 7;
      const bank = 0.12 + 0.22 * Math.sin(a * 2.3);
      const flap = 0.29 * Math.sin(time * 8 + i) * Math.max(0, Math.sin(a * 3 + i));
      const vertex = (j, side, above, forward) =>
        position.setXYZ(i * 5 + j, x + side * cos - forward * sin, y + above + side * bank, z + side * sin + forward * cos);
      vertex(0, 0, 0, 0.35);
      vertex(1, -0.82, flap, -0.34);
      vertex(2, -0.21, 0.08, -0.10);
      vertex(3, 0.21, 0.08, -0.10);
      vertex(4, 0.82, flap, -0.34);
    }
    position.needsUpdate = true;
  };
}

export function createAtmosphere(scene, renderer) {
  const uniforms = {};
  for (const key of ['zenith', 'horizon', 'cloud', 'cloudShade', 'distantLand', 'sunlight']) {
    uniforms[key] = {value: new THREE.Color()};
  }
  uniforms.sunDirection = {value: new THREE.Vector3()};
  uniforms.cloudTexture = {value: paintClouds()};
  uniforms.cloudShift = {value: 0};
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 22), new THREE.ShaderMaterial({
    uniforms, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide,
    depthTest: false, depthWrite: false, toneMapped: false,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -10000;
  scene.add(sky);
  scene.fog = new THREE.Fog(0xe0e9de, 125, 730);
  const fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.56);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  const shadowSize = Math.min(renderer.capabilities.maxTextureSize, 2048);
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, {left: -148, right: 148, top: 148, bottom: -148, near: 1, far: 590});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.10;
  sun.shadow.bias = -0.0001;
  scene.add(fill, sun, sun.target);
  const drawSwifts = makeSwifts(scene);
  let elapsed = 0;

  function placeSun() {
    sun.position.copy(uniforms.sunDirection.value).multiplyScalar(290).add(sun.target.position);
  }
  function setTime(key) {
    const t = TIMES[key] || TIMES.day;
    for (const name of ['zenith', 'horizon', 'cloud', 'cloudShade', 'distantLand', 'sunlight']) {
      uniforms[name].value.set(t[name]);
    }
    uniforms.sunDirection.value.fromArray(t.sun).normalize();
    sun.color.set(t.sunlight);
    sun.intensity = t.strength;
    fill.color.set(t.skyLight);
    fill.groundColor.set(t.groundLight);
    scene.fog.color.set(t.horizon);
    scene.background = scene.fog.color.clone();
    placeSun();
  }
  function update(dt, focus) {
    elapsed += Math.min(Math.max(dt || 0, 0), 0.1);
    uniforms.cloudShift.value = (elapsed * 0.00013) % 1;
    // Reposition in steps to keep the shadow frustum near the player without jittering on every frame.
    if (focus && (Math.abs(focus.x - sun.target.position.x) > 7 || Math.abs(focus.z - sun.target.position.z) > 7)) {
      sun.target.position.set(Math.round(focus.x / 8) * 8, 0, Math.round(focus.z / 8) * 8);
      placeSun();
    }
    drawSwifts(elapsed);
  }
  setTime('day');
  update(0);
  return {setTime, update};
}
