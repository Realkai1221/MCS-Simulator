import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Each set of ellipsoids describes the ends of major boughs, in units of
// crown radius. Sample their outer envelope once for each instanced form.
const forms = [
  {depth: 1.63, lobes: [ // spreading, with a low lateral limb
    [0,.13,0,.70,.77,.69], [-.49,.19,.18,.60,.55,.57],
    [.41,.37,-.14,.53,.57,.54], [.44,-.27,.30,.59,.47,.48],
    [-.18,-.31,-.50,.55,.45,.52], [-.29,-.19,.51,.48,.53,.50],
  ]},
  {depth: 2.33, lobes: [ // an upright leader and staggered side branches
    [-.12,.35,.07,.59,.77,.55], [.40,.06,.15,.58,.59,.54],
    [-.45,-.12,.27,.51,.58,.56], [.14,-.34,-.37,.64,.54,.58],
    [-.29,.13,-.37,.50,.57,.48], [-.07,-.35,.40,.56,.57,.52],
  ]},
  {depth: 1.91, lobes: [ // a forked crown with daylight between its tips
    [.02,-.06,.06,.66,.73,.64], [-.42,.27,-.14,.53,.69,.49],
    [.39,.34,.24,.47,.60,.52], [.35,-.13,-.42,.55,.49,.55],
    [-.25,-.21,.46,.58,.45,.52], [-.40,-.05,-.38,.49,.49,.48],
  ]},
];

export function crownGeometries(high) {
  return forms.map(({lobes}, form) => {
    const slices = high ? 15 : 9, rows = high ? 10 : 5;
    const geometry = new THREE.SphereGeometry(1, slices, rows);
    const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
    const colour = [], direction = new THREE.Vector3(), outward = new THREE.Vector3();
    const up = new THREE.Vector3(0,1,0);
    let maxRadius = 0;
    for (let i = 0; i < position.count; i++) {
      direction.fromBufferAttribute(position,i);
      // Stagger the latitude rings to avoid vertical ridges in the coarse mesh.
      direction.applyAxisAngle(up, (Math.floor(i/(slices+1)) % 2) * Math.PI/slices);
      const {x,y,z} = direction;
      // The overlapping boughs form one smooth density surface. Bisect the
      // ray to that surface, then use its gradient for rounded lobe lighting.
      let inside = 0, outside = 2;
      for (let step=0; step<13; step++) {
        const t = (inside+outside)/2;
        let density = 0;
        outward.set(0,0,0);
        for (const [cx,cy,cz,rx,ry,rz] of lobes) {
          const dx=(x*t-cx)/rx, dy=(y*t-cy)/ry, dz=(z*t-cz)/rz;
          const weight = Math.exp(-2.5*(dx*dx+dy*dy+dz*dz));
          density += weight;
          outward.x += weight*dx/rx;
          outward.y += weight*dy/ry;
          outward.z += weight*dz/rz;
        }
        if (density>.0821) inside=t;
        else outside=t;
      }
      const tuft = Math.sin(7*x + 3*y + form) * Math.cos(6*z - 4*y);
      const reach = (inside+outside)*.5*(1+.045*tuft);
      position.setXYZ(i, x*reach, y*reach, z*reach);
      maxRadius = Math.max(maxRadius, Math.hypot(x,z)*reach);
      outward.normalize();
      const exposure = .5 + .5*outward.dot(direction);
      outward.lerp(direction,.23).normalize();
      normal.setXYZ(i,outward.x,outward.y,outward.z);
      const light = .51 + .25*exposure + .17*(.5+.5*y) + .065*tuft;
      colour.push(light*.98, light, light*.92);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour,3));
    geometry.computeBoundingBox();
    const {min,max} = geometry.boundingBox;
    const midY = (min.y+max.y)/2, halfHeight = (max.y-min.y)/2;
    geometry.translate(0,-midY,0).scale(1/maxRadius,1/halfHeight,1/maxRadius);
    geometry.computeBoundingSphere();
    return geometry;
  });
}

export function trunkGeometry(high) {
  const sides = high ? 6 : 4, up = new THREE.Vector3(0,1,0);
  function limb(start, end, base, tip, segments) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const stem = new THREE.CylinderGeometry(tip,base,direction.length(),segments,1,true);
    stem.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,direction.normalize()));
    const mid = a.lerp(b,.5);
    return stem.translate(mid.x,mid.y,mid.z);
  }
  const wood = mergeGeometries([
    limb([0,0,0], [.04,6.1,.06], .22,.126, sides),
    limb([.04,5.88,.06], [1.12,8,.32], .134,.045, sides-1),
    limb([.03,5.39,.05], [-.98,7.81,-.30], .115,.044, sides-1),
  ]);
  return wood.scale(1,1/8,1);
}

// The core and leaf sprays use exactly the same instance transform. The
// highest vertex sits at the recorded tree height at either quality level.
export function crownLayout(data, terrain, hash) {
  const trees = [], counts = forms.map(() => 0), up = new THREE.Vector3(0,1,0);
  const fits = new Map((data.treeCrowns || []).map(row => [row[0],row]));
  const styles = new Map(data.treeStyleIndices || []);
  for (let offset=0; offset<data.trees.length; offset+=4) {
    const i = offset/4, x = data.trees[offset], z = data.trees[offset+1];
    const height = data.trees[offset+2], radius = data.trees[offset+3];
    const fit = fits.get(i), seed = styles.get(i) ?? i;
    const minorRadius = fit ? fit[1] : radius*(.76+.24*hash(seed,6));
    // The survey angle points from +x toward +z; positive Three.js yaw points toward -z.
    const yaw = fit ? -fit[2] : hash(seed,1)*2*Math.PI;
    const form = Math.floor(hash(seed,4)*forms.length);
    const spread = fit ? Math.sqrt(radius*minorRadius) : radius;
    const depth = Math.min(height*.79, spread*forms[form].depth*(.88+.24*hash(seed,5)));
    trees.push({i,seed,x,z,height,radius,minorRadius,spread,form,slot:counts[form]++,
      surveyed:!!fit, centerX:fit ? x+fit[3] : x, centerZ:fit ? z+fit[4] : z,
      ground:terrain.height(x,z), halfHeight:depth/2,
      rotation:new THREE.Quaternion().setFromAxisAngle(up,yaw)});
  }
  return {trees, counts};
}

// One repeating luminance tile serves every crown and season. Paint shadow
// pockets first, then overlapping sprays with a light and dark side per leaf.
function canopyTexture() {
  const size = 128;
  const pixels = new Uint8Array(size * size).fill(127);
  let seed = 11231;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function stamp(cx, cy, angle, length, width, tone, leaf) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const rx = Math.abs(c) * length + Math.abs(s) * width;
    const ry = Math.abs(s) * length + Math.abs(c) * width;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = x - cx, dy = y - cy;
        const u = (dx * c + dy * s) / length, v = (dy * c - dx * s) / width;
        const interior = 1 - u * u - (leaf ? Math.abs(v) : v * v);
        if (interior <= 0) continue;
        const opacity = Math.min(1, interior * (leaf ? width : .75));
        const light = tone + (leaf ? (v > 0 ? 12 : -12) : 0);
        const i = (y & (size - 1)) * size + (x & (size - 1));
        pixels[i] = Math.round(pixels[i] + (light - pixels[i]) * opacity);
      }
    }
  }
  for (let i = 0; i < 30; i++) {
    stamp(random() * size, random() * size, random() * 2 * Math.PI,
      20 + 18 * random(), 10 + 13 * random(), 30 + 174 * random(), false);
  }
  const clumps = pixels.slice();
  for (let i = 0; i < 95; i++) {
    const cx = random() * size, cy = random() * size, angle = random() * 2 * Math.PI;
    const c = Math.cos(angle), s = Math.sin(angle), tone = 72 + 116 * random();
    for (let j = 0; j < 6; j++) {
      const side = j % 2 ? 1 : -1;
      const along = j * 2 + random(), across = side * (2 + 2 * random());
      stamp(cx + along*c - across*s, cy + along*s + across*c,
        angle + side * (.68 + .38 * random()), 3.2 + 2.1 * random(), 1.5 + random(),
        tone + 23 * random(), true);
    }
  }
  // Keep the broad pockets separate so their contrast survives minification.
  const shades = new Uint8Array(size * size * 2);
  for (let i = 0; i < pixels.length; i++) {
    shades[2*i] = pixels[i];
    shades[2*i+1] = clumps[i];
  }
  const texture = new THREE.DataTexture(shades, size, size, THREE.RGFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function crownMaterial() {
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  const texture = canopyTexture();
  material.addEventListener('dispose', () => texture.dispose());
  material.customProgramCacheKey = () => 'broadleaf-canopy-v3';
  material.onBeforeCompile = shader => {
    shader.uniforms.canopyLight = {value:texture};
    const varyings = 'varying vec3 canopyPoint;\nvarying vec4 canopyBlend;\nvarying vec3 canopyRim;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
        vec4 canopyPosition = vec4(transformed, 1.);
        vec3 centreOffset = transformed;
        #ifdef USE_INSTANCING
          canopyPosition = instanceMatrix * canopyPosition;
          centreOffset = mat3(instanceMatrix) * centreOffset;
        #endif
        canopyPoint = (modelMatrix * canopyPosition).xyz;
        centreOffset = mat3(modelMatrix) * centreOffset;
        vec3 worldN = inverseTransformDirection(normalize(transformedNormal), viewMatrix);
        vec3 toEye = normalize(cameraPosition - canopyPoint);
        vec3 weights = worldN * worldN;
        weights *= weights;
        canopyBlend.xyz = weights / dot(weights, vec3(1.));
        canopyBlend.w = 1. - smoothstep(22., 58., length(mvPosition.xyz));
        canopyRim = vec3(dot(worldN, toEye), dot(normalize(centreOffset), toEye), length(centreOffset));`
    );
    shader.fragmentShader = 'uniform sampler2D canopyLight;\n' + varyings + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
        // Three planar projections avoid bald poles and stretched leaf bands.
        vec2 foliage = texture2D(canopyLight, canopyPoint.zy*.40).rg * canopyBlend.x
                     + texture2D(canopyLight, canopyPoint.xz*.37+vec2(.3,.7)).rg * canopyBlend.y
                     + texture2D(canopyLight, canopyPoint.xy*.43+vec2(.6,.2)).rg * canopyBlend.z;
        float leaf = smoothstep(.29, .70, foliage.r);
        float clump = smoothstep(.31, .67, foliage.g);
        // For a rounded rim, inset in metres is about radius * cos(view angle)^2 / 2.
        // Check the radial direction too, so a grazing interior lobe stays solid.
        float facing = max(abs(canopyRim.x), max(0., abs(canopyRim.y) - .18));
        float inset = .5 * canopyRim.z * facing * facing;
        float opening = 1. - smoothstep(.30, .61, mix(foliage.r, foliage.g, .35));
        if (inset < .23 * opening * canopyBlend.w) discard;
        float edgeLight = (1. - abs(canopyRim.x)) * leaf;
        diffuseColor.rgb *= .67 + .59*clump + .42*(leaf-.5) + .13*edgeLight;
        diffuseColor.r *= .97 + .065*leaf;
        diffuseColor.b *= 1.06 - .09*leaf;`
    ).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // Leaves scatter available skylight into the mass below a sunlit spray.
        reflectedLight.indirectDiffuse *= 1.12 + .38*clump;`);
  };
  return material;
}

// The two White Bridges put the player close enough to see individual sprays of
// leaves. A single instanced layer adds open silhouettes to nearby crowns.
export function twigTextures(includeBare=true) {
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
  const twigs = includeBare ? pixels.slice() : null;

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

  // Left half holds the bridge twig. Group smaller sprays into one leafy
  // bough on the right for the sparser city-wide layer.
  function texture(data) {
    const atlas = new Uint8Array(2*size*size*4);
    // Keep clear texels leaf-coloured so filtering never adds a black outline.
    for (let i=0; i<atlas.length; i+=4) atlas.fill(210,i,i+3);
    for (let y=0; y<size; y++) {
      for (let x=0; x<size; x++) {
        const src=4*(y*size+x), dst=4*(y*size*2+x);
        if (data[src+3]) atlas.set(data.subarray(src,src+4),dst);
      }
    }
    for (const [angle,scale,baseX,baseY,tone] of [
      [.94,.68,62,12,.82], [.60,.88,65,7,.86], [-.66,.59,62,13,.84],
      [.12,.89,47,18,.92], [-.42,.72,51,23,.97], [.65,.49,71,43,1.02],
    ]) {
      const c=Math.cos(angle)/scale, s=Math.sin(angle)/scale;
      for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
        const dx=x-baseX, dy=y-baseY;
        const sx=Math.round(17+c*dx+s*dy), sy=Math.round(4-s*dx+c*dy);
        if (sx<0 || sy<0 || sx>=size || sy>=size) continue;
        const src=4*(size*sy+sx), alpha=data[src+3]/255;
        if (!alpha) continue;
        const dst=4*(2*size*y+size+x);
        const back=(1-alpha)*atlas[dst+3]/255, opacity=alpha+back;
        const light=(data[src]*tone*alpha+atlas[dst]*back)/opacity;
        atlas.fill(Math.round(light), dst, dst+3);
        atlas[dst+3]=Math.round(opacity*255);
      }
    }
    const map = new THREE.DataTexture(atlas, 2*size, size);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }
  return {foliated: texture(pixels), bare: twigs && texture(twigs)};
}

// Sample the actual exterior once per crown form. Spacing the attachment
// points over the whole shell gives detail from below and from the flyover.
function sprayAnchors(geometry, count) {
  const core = new THREE.Mesh(geometry), ray = new THREE.Raycaster();
  const axis = new THREE.Vector3(), hits = [], anchors = [];
  for (let j=0; j<count; j++) {
    const angle = j*2.39996323, v = 2*(j+.5)/count-1, radial = Math.sqrt(1-v*v);
    axis.set(Math.cos(angle)*radial,v,Math.sin(angle)*radial);
    ray.ray.origin.copy(axis).multiplyScalar(3);
    ray.ray.direction.copy(axis).negate();
    hits.length = 0;
    core.raycast(ray,hits);
    // Mesh.raycast can return multiple hits along a concave profile.
    if (!hits.length) continue;
    const first = hits.reduce((a,b) => a.distance < b.distance ? a : b);
    anchors.push(first.point.clone().addScaledVector(axis,.045));
  }
  return anchors;
}

export function canopyLeafLayer(trees, geometries, landmark, high, hash) {
  if (!trees.length) return null;
  const detailedCount = high ? 144 : 48, sparseCount = high ? 20 : 6;
  const besideBridges = new Set(landmark ? trees
    .filter(t => t.height>=9 && t.radius>=3 && Math.hypot(t.x-landmark.x,t.z-landmark.z)<105)
    .sort((a,b) => Math.hypot(a.x-landmark.x,a.z-landmark.z)-Math.hypot(b.x-landmark.x,b.z-landmark.z))
    .slice(0,high ? 16 : 7) : []);
  const anchors = geometries.map(geometry => sprayAnchors(geometry,detailedCount));
  const maps = twigTextures();
  const material = new THREE.MeshLambertMaterial({
    map:maps.foliated, alphaTest:.34, side:THREE.DoubleSide,
  });
  const count = besideBridges.size*detailedCount + (trees.length-besideBridges.size)*sparseCount;
  const plane = new THREE.PlaneGeometry(1,1);
  const tiles = new Float32Array(count);
  let offset=0;
  for (const tree of trees) {
    if (besideBridges.has(tree)) offset+=detailedCount;
    else { tiles.fill(1,offset,offset+sparseCount); offset+=sparseCount; }
  }
  plane.setAttribute('sprayTile',new THREE.InstancedBufferAttribute(tiles,1));
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float sprayTile;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = (vMapUv.x + sprayTile) * .5;');
  };
  const mesh = new THREE.InstancedMesh(plane,material,count);
  mesh.name = 'Oxford canopy leaf sprays';
  mesh.receiveShadow = true;
  const position = new THREE.Vector3(), dimensions = new THREE.Vector3();
  const rotation = new THREE.Euler(0,0,0,'YXZ'), quaternion = new THREE.Quaternion();
  const matrix = new THREE.Matrix4(), colour = new THREE.Color(), tint = new THREE.Color();

  function setSeason(name, season, crowns) {
    material.map = name==='winter' ? maps.bare : maps.foliated;
    let instance = 0;
    const crown = new THREE.Matrix4();
    for (const tree of trees) {
      const points = anchors[tree.form], dense = besideBridges.has(tree);
      const sprays = dense ? detailedCount : sparseCount;
      const first = Math.floor(hash(tree.seed,10)*points.length);
      const radius = tree.spread*season.scale, top = tree.ground+tree.height;
      crowns[tree.form].getMatrixAt(tree.slot,crown);
      crowns[tree.form].getColorAt(tree.slot,tint);
      for (let j=0; j<sprays; j++) {
        const point = points[(first+Math.floor(j*points.length/sprays))%points.length];
        const seed = tree.seed*151+j;
        position.copy(point).applyMatrix4(crown);
        const angle = Math.atan2(position.z-tree.centerZ,position.x-tree.centerX);
        const spraySize = dense ? radius : radius*1.55;
        const width = spraySize*(.37+.15*hash(seed,5)), height = spraySize*(.36+.15*hash(seed,6));
        const pitch = -.95*Math.asin(THREE.MathUtils.clamp(point.y,-1,1))+.65*(hash(seed,7)-.5);
        rotation.set(pitch, Math.PI/2-angle, 2.4*hash(seed,8)-1.2);
        quaternion.setFromEuler(rotation);
        dimensions.set(width,height,1);
        matrix.compose(position,quaternion,dimensions);
        // Only the actual vertical half-span must fit below the survey tip.
        // Nearly horizontal sprays can sit across the top of their bough.
        const e = matrix.elements;
        e[13] = Math.min(e[13], top-.5*(Math.abs(e[1])+Math.abs(e[5])));
        mesh.setMatrixAt(instance,matrix);
        colour.copy(tint).multiplyScalar(1.05+.58*hash(seed,9)+.13*point.y);
        mesh.setColorAt(instance++,colour);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  return {mesh,setSeason};
}
