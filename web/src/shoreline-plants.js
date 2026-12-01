import * as THREE from 'three';
import {rgb} from './geom.js';
import {seededRandom} from './world-art.js';

const grass = ['#697d47', '#809053', '#92925a', '#778849'].map(c => rgb(c));
const rush = ['#586e43', '#728551', '#819063', '#989263'].map(c => rgb(c));

function siteSeed(x, z) {
  return Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ 0x43484552;
}

// Sites lie on verified dry banks; rootHeight rechecks the individual tuft
// positions and returns their local ground elevation, or null for an exclusion.
export function buildShorelinePlants(sites, rootHeight, high = true) {
  const positions = [], colors = [], indices = [], planted = [];
  const candidates = [];
  for (const site of sites) {
    const {x, z} = site;
    // Leave whole reaches open. Within the remaining pockets, rank sites
    // independently of traversal order so the budget covers the whole river.
    const pocket = seededRandom(siteSeed(Math.floor(x / 24), Math.floor(z / 24)));
    if (pocket() < .38) continue;
    const seed = siteSeed(Math.round(x * 16), Math.round(z * 16));
    const random = seededRandom(seed);
    candidates.push({site, seed, priority:random(), spacing:3.5 + 6 * random()});
  }
  candidates.sort((a, b) => a.priority - b.priority);
  for (const {site, seed, spacing} of candidates) {
    if (planted.length >= (high ? 52 : 36)) break;
    if (planted.some(p => Math.hypot(p.x - site.x, p.z - site.z) < Math.max(spacing, p.spacing))) continue;
    const random = seededRandom(seed ^ 0x6d2b79f5);
    const wetness = site.wetness ?? .5;
    const tall = wetness > .48 && random() < .12 + .24 * wetness;
    const palette = tall ? rush : grass;
    const tint = Math.floor(random() * palette.length);
    const height = tall ? .54 + .39 * random() : .20 + .26 * random();
    const spread = .38 + .72 * random();
    const count = (high ? 2 : 1) + Math.floor(random() * 3);
    let rooted = false;
    for (let tuft = 0; tuft < count; tuft++) {
      const along = tuft === 0 ? 0 : (random() * 2 - 1) * spread;
      const across = tuft === 0 ? 0 : (random() * 2 - 1) * .29;
      const x = site.x + along * site.tx - across * site.tz;
      const z = site.z + along * site.tz + across * site.tx;
      const y = rootHeight(x, z, site);
      if (!Number.isFinite(y)) continue;
      rooted = true;
      const blades = (high ? 6 : 4) + Math.floor(random() * 3);
      const phase = 2 * Math.PI * random();
      for (let i = 0; i < blades; i++) {
        const angle = phase + (i + .5 * random()) * 2 * Math.PI / blades;
        const c = Math.cos(angle), s = Math.sin(angle);
        const h = height * (.65 + .45 * random());
        // Rushes stand nearly upright; the lower grass blades bow outwards,
        // with their narrow tips sometimes lower than the arch of the blade.
        const reach = h * (tall ? .11 + .32 * random() : .43 + .88 * random());
        const width = tall ? .013 + .011 * random() : .022 + .018 * random();
        const middleY = y + h * (tall ? .56 : .80);
        const tipY = y + h * (tall ? 1 : .47 + .52 * random());
        const mx = x + .35 * reach * c, mz = z + .35 * reach * s;
        const start = positions.length / 3;
        positions.push(x-s*width, y, z+c*width, x+s*width, y, z-c*width,
          mx-s*width*.65, middleY, mz+c*width*.65, mx+s*width*.65, middleY, mz-c*width*.65,
          x+reach*c, tipY, z+reach*s);
        indices.push(start, start+1, start+2, start+1, start+3, start+2, start+2, start+3, start+4);
        const color = palette[(tint + (random() < .7 ? 0 : 1)) % palette.length];
        for (const shade of [.62, .62, .96, .89, 1.12]) {
          colors.push(color[0] * shade, color[1] * shade, color[2] * shade);
        }
      }
    }
    if (rooted) planted.push({x:site.x, z:site.z, spacing});
  }
  if (!indices.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({vertexColors:true, side:THREE.DoubleSide});
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Cherwell bankside tussocks';
  mesh.receiveShadow = true;
  return mesh;
}
