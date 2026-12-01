import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Each canopy is drawn once per instance. Unequal branch clusters break up both
// the outline and the lighting, including when desktop shadow maps are disabled.
export function crownGeometry(detailed, outerBranch = false) {
  const lobes = outerBranch ? [[0,0,0,.9,.85,.95]] : [
    [0,.25,0,.74,.86,.73], [-.42,-.08,-.21,.66,.72,.65],
    [.38,-.14,-.29,.65,.69,.61], [.10,-.20,.43,.72,.71,.67],
  ];
  const geometries = [];
  for (const [index,[cx,cy,cz,rx,ry,rz]] of lobes.entries()) {
    const geometry = new THREE.IcosahedronGeometry(1, detailed ? 1 : 0);
    const position = geometry.getAttribute('position');
    const colour = [], v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position,i);
      const bump = Math.sin(v.x*7+v.y*4+index)*Math.cos(v.z*6-v.y*5-index);
      const radius = 1 + .13*bump;
      const y = cy+v.y*ry*radius;
      position.setXYZ(i,cx+v.x*rx*radius,y,cz+v.z*rz*radius);
      const light = .69 + .24*(y+.8)/1.8 + .055*bump;
      colour.push(light*.94,light,light*.88);
    }
    // The original spherical normals give each branch a rounded canopy.
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
    geometries.push(geometry);
  }
  return mergeGeometries(geometries);
}

export function crownMaterial() {
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  material.customProgramCacheKey = () => 'broadleaf-canopy-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 canopyPoint;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', 'canopyPoint = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;\n#include <project_vertex>'
    );
    shader.fragmentShader = 'varying vec3 canopyPoint;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
        vec3 p = canopyPoint;
        float clump = sin(p.x*2.1 + p.z*.9)*sin(p.y*1.7-p.z*1.3);
        float leaves = sin(p.x*18.+5.*sin(p.y*7.)) * cos(p.z*17.+p.y*12.);
        float detail = 1.-smoothstep(.015,.16,length(fwidth(p)));
        diffuseColor.rgb *= .99 + .15*clump + .14*leaves*detail;`
    );
  };
  return material;
}

// The two White Bridges put the player close enough to see individual sprays of
// leaves. A single instanced layer adds open silhouettes to nearby crowns.
function twigTextures() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);

  function ink(x, y, luminance, coverage) {
    if (x < 0 || x >= size || y < 0 || y >= size || coverage <= 0) return;
    const i = 4 * (y * size + x);
    pixels[i] = luminance;
    pixels[i + 1] = luminance;
    pixels[i + 2] = luminance;
    pixels[i + 3] = Math.max(pixels[i + 3], Math.round(255 * Math.min(1, coverage)));
  }

  function twig(ax, ay, bx, by, radius) {
    const dx = bx - ax, dy = by - ay, length2 = dx * dx + dy * dy;
    for (let y = Math.floor(Math.min(ay, by) - radius); y <= Math.ceil(Math.max(ay, by) + radius); y++) {
      for (let x = Math.floor(Math.min(ax, bx) - radius); x <= Math.ceil(Math.max(ax, bx) + radius); x++) {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length2));
        ink(x, y, 174 + Math.round(40 * t), radius + .45 - Math.hypot(x - ax - t * dx, y - ay - t * dy));
      }
    }
  }

  function leaf(x, y, angle, length, width, tone) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const cx = x + dx * length * .5, cy = y + dy * length * .5;
    const radius = Math.ceil(length * .5 + width);
    for (let py = Math.floor(cy - radius); py <= cy + radius; py++) {
      for (let px = Math.floor(cx - radius); px <= cx + radius; px++) {
        const u = ((px - x) * dx + (py - y) * dy) / length;
        if (u <= 0 || u >= 1) continue;
        const v = (py - y) * dx - (px - x) * dy;
        const edge = width * Math.pow(Math.sin(Math.PI * u), .84);
        ink(px, py, tone + (v > 0 ? 9 : -5), .5 + edge - Math.abs(v));
      }
    }
  }

  const sprays = [
    [34, 21, 9, 49], [45, 36, 72, 44], [54, 51, 23, 81],
    [64, 68, 99, 77], [72, 84, 48, 110], [78, 99, 102, 110],
    [81, 112, 79, 124],
  ];
  twig(17, 4, 45, 36, 2.0);
  twig(45, 36, 64, 68, 1.65);
  twig(64, 68, 78, 99, 1.25);
  twig(78, 99, 81, 112, .9);
  for (const [ax, ay, bx, by] of sprays) twig(ax, ay, bx, by, 1);
  const twigs = pixels.slice();

  for (const [i, [ax, ay, bx, by]] of sprays.entries()) {
    const direction = Math.atan2(by - ay, bx - ax);
    const count = i === sprays.length - 1 ? 2 : 4;
    for (let j = 0; j < count; j++) {
      const t = .2 + .72 * j / count;
      for (const side of [-1, 1]) {
        const offset = side === 1 ? .07 : 0;
        const x = ax + (bx - ax) * (t + offset), y = ay + (by - ay) * (t + offset);
        const phase = Math.sin(4.8 * i + 3.3 * j + 1.9 * side);
        leaf(x, y, direction + side * (.92 + .15 * phase), 9.6 + 2.1 * phase,
          2.7 + .45 * phase, 218 + Math.round(18 * phase));
      }
    }
    leaf(bx, by, direction, 8.5, 2.6, 233);
  }

  function texture(data) {
    const map = new THREE.DataTexture(data, size, size);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }
  return {foliated: texture(pixels), bare: texture(twigs)};
}

export function bridgeLeafLayer(data, high, terrain, hash, crownGeometry, branchGeometry) {
  const bridge = data.landmarks?.find(place => place.id === 'white-bridges');
  if (!bridge) return null;
  const candidates = [];
  const T = data.trees;
  for (let i = 0; i < T.length / 4; i++) {
    const x = T[4 * i], z = T[4 * i + 1], h = T[4 * i + 2], crown = T[4 * i + 3];
    const distance = Math.hypot(x - bridge.x, z - bridge.z);
    if (h >= 9 && crown >= 3 && distance < 105) candidates.push({i, x, z, h, crown, distance});
  }
  const trees = candidates.sort((a, b) => a.distance - b.distance).slice(0, high ? 16 : 7);
  if (!trees.length) return null;
  const perTree = high ? 144 : 48;
  // Raycast the actual lobe surfaces once at startup. An idealised sphere
  // would bury most cards inside the irregular canopy, leaving a bare centre.
  const core = new THREE.Mesh(crownGeometry), branch = new THREE.Mesh(branchGeometry);
  const ray = new THREE.Raycaster(), axis = new THREE.Vector3(), hits = [];
  for (const tree of trees) {
    core.rotation.y = branch.rotation.y = hash(tree.i, 1) * Math.PI * 2;
    core.scale.set(1, 1.08, 1);
    const second = hash(tree.i, 3) * Math.PI * 2;
    branch.position.set(.55 * Math.cos(second), -.35, .55 * Math.sin(second));
    branch.scale.setScalar(.62);
    core.updateMatrixWorld(); branch.updateMatrixWorld();
    tree.sprays = [];
    for (let j = 0; j < perTree; j++) {
      const seed = tree.i * 151 + j;
      const angle = j * 2.39996323 + core.rotation.y + .19 * hash(seed, 3);
      const v = -.93 + 1.86 * (j + .5) / perTree;
      const radial = Math.sqrt(1 - v * v);
      axis.set(Math.cos(angle) * radial, v, Math.sin(angle) * radial);
      ray.ray.origin.copy(axis).multiplyScalar(3);
      ray.ray.direction.copy(axis).negate();
      hits.length = 0;
      ray.intersectObjects([core, branch], false, hits);
      if (!hits.length) continue;
      const point = hits[0].point.clone().addScaledVector(axis, .046);
      tree.sprays.push({point, angle, seed});
    }
  }
  const maps = twigTextures();
  const material = new THREE.MeshLambertMaterial({
    map: maps.foliated, alphaTest: .34, side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, trees.reduce((n, tree) => n + tree.sprays.length, 0));
  mesh.name = 'White Bridge canopy twigs';
  mesh.receiveShadow = true;
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3();
  const rotation = new THREE.Euler(0, 0, 0, 'YXZ'), quaternion = new THREE.Quaternion();
  const colour = new THREE.Color();

  function setSeason(name, season) {
    mesh.material.map = name === 'winter' ? maps.bare : maps.foliated;
    let instance = 0;
    for (const tree of trees) {
      const {x, z, h, i} = tree, r = tree.crown * season.scale;
      const top = terrain.height(x, z) + h;
      const baseColour = season.crowns[Math.floor(hash(i, 2) * season.crowns.length)];
      for (const {point, angle, seed} of tree.sprays) {
        const v = point.y;
        const width = r * (.37 + .15 * hash(seed, 5));
        const height = r * (.36 + .15 * hash(seed, 6));
        // The upper edge stays within the mapped total tree height, including
        // when winter's crown contracts. Ground relief is applied only once.
        const y = Math.min(top - .5 * Math.hypot(width, height), top - .95 * r + v * r);
        position.set(x + point.x * r, y, z + point.z * r);
        rotation.set(.95 * hash(seed, 7) - .4 - v * .25, Math.PI / 2 - angle, 2.4 * hash(seed, 8) - 1.2);
        quaternion.setFromEuler(rotation);
        scale.set(width, height, 1);
        mesh.setMatrixAt(instance, matrix.compose(position, quaternion, scale));
        colour.set(baseColour).multiplyScalar(1.08 + .68 * hash(seed, 9) + .14 * v);
        mesh.setColorAt(instance, colour);
        instance++;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return {mesh, setSeason};
}
