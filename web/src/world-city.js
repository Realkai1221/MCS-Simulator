import {fillPlainCarriageway} from './plain-island.js';
// Imperial’s OSM renderer, adapted for the Oxford landscape.
import * as THREE from 'three';
import { createRiver } from './river.js';
import { flatTerrain, foundation } from './terrain.js';
import { surveyGround } from './terrain-mesh.js';
import { canopyLeafLayer, crownGeometries, crownLayout, crownMaterial, trunkGeometry } from './foliage.js';
import { groundMaterial } from './ground-material.js';
import {turfMaterial} from './playing-turf.js';
import { createMilhamCourtSurface } from './milham-court-surface.js';
import { buildRoadscape } from './roadscape.js';
import { createGroundIndex } from './walkable-ground.js';
import { drawSpitLawn } from './school-field-paths.js';
import { applyAerialGround } from './aerial-ground.js';
import {buildStreetFurniture, streetFurnitureLayout} from './street-furniture.js';
import {magdalenBridgeFixture} from './magdalen-bridge-fixtures.js';
import {
  BuildingBuilder, FlatBuilder, makeBuildingMaterial, buildingUniforms, ringOf, ringArea, rgb, part, mergeParts,
  BOX, CYL,
} from './geom.js';

const AREA_KINDS = ['park', 'grass', 'garden', 'pitch', 'water', 'paved', 'parking', 'wood', 'construction', 'playground', 'track'];
const AREA_STYLE = {
  park: ['#8eae72', 1], grass: ['#91b079', 1], garden: ['#85a674', 1], wood: ['#79976d', 1],
  pitch: ['#83a86f', 2], playground: ['#cba77d', 2], track: ['#b4664f', 2],
  water: ['#67999b', 3], paved: ['#d8d1c3', 4], parking: ['#aba79f', 4], construction: ['#c4b69c', 4],
};
const GROUND = '#c9c2b5';
const BARRIER_STYLE = [
  { h: 1.6, t: 0.32, c: '#b8a48a' }, // wall
  { h: 1.2, t: 0.07, c: '#2a2c31' }, // fence / railings
  { h: 1.35, t: 0.9, c: '#557f3f' }, // hedge
  { h: 0.9, t: 0.45, c: '#a39b8c' }, // retaining wall
];
export const SEASONS = {
  spring: { crowns: ['#8fbf5a', '#7fb24f', '#9cc766', '#86b955', '#a7cf72'], scale: 0.95 },
  summer: { crowns: ['#5f8f45', '#6b9a4c', '#557f3d', '#4f7a3a', '#668f47'], scale: 1.0 },
  autumn: { crowns: ['#c7862f', '#d49a3a', '#b9692b', '#a8562a', '#cfae4a', '#8a8f3e', '#6b8a40', '#b87a3a'], scale: 0.95 },
  winter: { crowns: ['#8b7c69', '#7e705f', '#958670', '#6f6a5c'], scale: 0.72 },
};

const TORUS = new THREE.TorusGeometry(0.33, 0.03, 5, 14);
const HEMI = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);

const PROPS = {
  bench: () => mergeParts([
    part(BOX, '#8a6b4d', { y: 0.46, sx: 1.7, sy: 0.07, sz: 0.42 }),
    part(BOX, '#8a6b4d', { y: 0.76, z: -0.2, rx: -0.12, sx: 1.7, sy: 0.42, sz: 0.06 }),
    part(BOX, '#34373c', { x: -0.72, y: 0.23, sx: 0.07, sy: 0.46, sz: 0.42 }),
    part(BOX, '#34373c', { x: 0.72, y: 0.23, sx: 0.07, sy: 0.46, sz: 0.42 }),
  ]),
  bin: () => mergeParts([
    part(CYL(0.24, 0.22, 0.95, 10), '#2f3b34', { y: 0.475 }),
    part(CYL(0.26, 0.26, 0.06, 10), '#46524a', { y: 0.97 }),
  ]),
  postbox: () => mergeParts([
    part(CYL(0.26, 0.26, 1.2, 12), '#c4202a', { y: 0.72 }),
    part(CYL(0.29, 0.29, 0.12, 12), '#c4202a', { y: 1.38 }),
    part(HEMI, '#c4202a', { y: 1.44, sx: 0.29, sy: 0.13, sz: 0.29 }),
    part(CYL(0.28, 0.3, 0.12, 12), '#1d1f22', { y: 0.06 }),
    part(BOX, '#1d1f22', { y: 1.12, z: 0.25, sx: 0.22, sy: 0.04, sz: 0.05 }),
  ]),
  phonebox: () => {
    const p = [
      part(BOX, '#c4202a', { y: 1.25, sx: 0.96, sy: 2.5, sz: 0.96 }),
      part(BOX, '#c4202a', { y: 2.58, sx: 1.04, sy: 0.18, sz: 1.04 }),
    ];
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, sx = Math.sin(a) * 0.49, sz = Math.cos(a) * 0.49;
      p.push(part(BOX, '#2b3540', { x: sx, z: sz, y: 1.32, ry: a, sx: 0.66, sy: 1.5, sz: 0.02 }));
      p.push(part(BOX, '#f0ede4', { x: sx, z: sz, y: 2.33, ry: a, sx: 0.6, sy: 0.12, sz: 0.02 }));
    }
    return mergeParts(p);
  },
  bikedock: () => {
    const p = [part(BOX, '#5a5d62', { y: 0.82, sx: 6, sy: 0.1, sz: 0.1 })];
    for (let k = 0; k < 5; k++) {
      const x = -2.4 + k * 1.2;
      p.push(part(TORUS, '#1f2024', { x, y: 0.34, z: 0.55, ry: Math.PI / 2 }));
      p.push(part(TORUS, '#1f2024', { x, y: 0.34, z: -0.45, ry: Math.PI / 2 }));
      p.push(part(BOX, '#d0262c', { x, y: 0.62, z: 0.05, sx: 0.06, sy: 0.06, sz: 1.0 }));
      p.push(part(BOX, '#d0262c', { x, y: 0.5, z: -0.25, sx: 0.06, sy: 0.45, sz: 0.06 }));
      p.push(part(BOX, '#222222', { x, y: 0.8, z: -0.28, sx: 0.12, sy: 0.05, sz: 0.24 }));
      p.push(part(BOX, '#2a2b2f', { x, y: 0.95, z: 0.48, sx: 0.5, sy: 0.04, sz: 0.04 }));
    }
    return mergeParts(p);
  },
  bikerack: () => mergeParts([
    part(BOX, '#585b60', { x: -0.33, y: 0.39, sx: 0.05, sy: 0.78, sz: 0.05 }),
    part(BOX, '#585b60', { x: 0.33, y: 0.39, sx: 0.05, sy: 0.78, sz: 0.05 }),
    part(BOX, '#585b60', { y: 0.78, sx: 0.71, sy: 0.05, sz: 0.05 }),
  ]),
  lamp: () => mergeParts([
    part(CYL(0.05, 0.08, 5.2, 6), '#2b2e34', { y: 2.6 }),
    part(CYL(0.13, 0.15, 0.5, 8), '#2b2e34', { y: 0.25 }),
    part(BOX, '#2b2e34', { y: 5.08, z: 0.25, sx: 0.05, sy: 0.05, sz: 0.5 }),
  ]),
  busstop: () => mergeParts([
    part(BOX, '#3a3d42', { y: 2.5, sx: 3.6, sy: 0.1, sz: 1.5 }),
    part(BOX, '#a9c2d0', { y: 1.3, z: -0.68, sx: 3.6, sy: 2.2, sz: 0.04 }),
    part(BOX, '#3a3d42', { x: -1.75, y: 1.25, z: -0.68, sx: 0.07, sy: 2.5, sz: 0.07 }),
    part(BOX, '#3a3d42', { x: 1.75, y: 1.25, z: -0.68, sx: 0.07, sy: 2.5, sz: 0.07 }),
    part(BOX, '#3a3d42', { x: -1.75, y: 1.25, z: 0.6, sx: 0.07, sy: 2.5, sz: 0.07 }),
    part(BOX, '#6b6e73', { y: 0.5, z: -0.45, sx: 1.6, sy: 0.06, sz: 0.3 }),
    part(CYL(0.04, 0.04, 2.9, 6), '#555a60', { x: 2.3, y: 1.45, z: 0.4 }),
    part(BOX, '#d1232a', { x: 2.3, y: 2.75, z: 0.4, sx: 0.5, sy: 0.5, sz: 0.06 }),
  ]),
  drinking: () => mergeParts([part(BOX, '#9b978e', { y: 0.475, sx: 0.3, sy: 0.95, sz: 0.3 })]),
  statue: () => mergeParts([
    part(BOX, '#cdc5b4', { y: 0.95, sx: 1.3, sy: 1.9, sz: 1.3 }),
    part(CYL(0.28, 0.34, 1.5, 8), '#5a4f3f', { y: 2.65 }),
    part(SPHERE, '#5a4f3f', { y: 3.55, sx: 0.2, sy: 0.2, sz: 0.2 }),
  ]),
  picnic: () => mergeParts([
    part(BOX, '#8a6b4d', { y: 0.74, sx: 1.8, sy: 0.06, sz: 0.75 }),
    part(BOX, '#8a6b4d', { y: 0.44, z: 0.62, sx: 1.8, sy: 0.05, sz: 0.28 }),
    part(BOX, '#8a6b4d', { y: 0.44, z: -0.62, sx: 1.8, sy: 0.05, sz: 0.28 }),
    part(BOX, '#6f563e', { x: -0.7, y: 0.37, sx: 0.06, sy: 0.74, sz: 1.5 }),
    part(BOX, '#6f563e', { x: 0.7, y: 0.37, sx: 0.06, sy: 0.74, sz: 1.5 }),
  ]),
  fountain: () => mergeParts([
    part(CYL(1.6, 1.7, 0.55, 16), '#cfc7b6', { y: 0.275 }),
    part(CYL(1.45, 1.45, 0.05, 16), '#6b9cc1', { y: 0.53 }),
    part(CYL(0.16, 0.22, 1.3, 8), '#cfc7b6', { y: 0.9 }),
  ]),
};

function hash(i, k = 0) {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export class City {
  constructor(data, { quality = 'high', season = 'summer', terrain = flatTerrain } = {}) {
    this.data = data;
    this.quality = quality;
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.bounds = data.bounds;
    this.flatMat = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false });
    this.propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.lampHeadMat = new THREE.MeshLambertMaterial({ color: '#f6edd6', emissive: '#ffcf86', emissiveIntensity: 0 });
    this.buildingMat = makeBuildingMaterial();
    this.river = createRiver();
    this.waterMat = this.river.material;
    this.buildGround();
    this.buildBuildings();
    this.buildBarriers();
    this.buildTrees(season);
    this.buildFurniture();
  }

  // ---------------------------------------------------------------- ground, parks and roads
  buildGround() {
    const d = this.data;
    const layers = {};
    const measured = this.terrain.bounds ? this.terrain : null;
    const L = name => (layers[name] ||= new FlatBuilder(name === 'area3' ? null : measured));
    if (!measured) L('base').poly([[[-3000, -3000], [3000, -3000], [3000, 3000], [-3000, 3000]]], 0, rgb(GROUND));
    const milham=d.mapFeatures?.find(f=>f.id==='milham-ford');
    const courts=new Set(milham?.courtIds);
    const courtSurface=createMilhamCourtSurface(milham,d.areas.filter(a=>courts.has(a.id)),this.terrain.height);
    if (courtSurface) this.group.add(courtSurface);
    for (const a of d.areas) {
      const kind = AREA_KINDS[a.k];
      if(a.id==='r12604939') {
        layers.christChurchLawn=new FlatBuilder(measured,5);
        layers.christChurchLawn.poly(a.r.map(ringOf),.015,rgb('#759855'));
        continue;
      }
      if (courtSurface && (courts.has(a.id) || milham.osmIds?.includes(a.id) || a.id==='w926160943')) continue;
      if (a.id==='w926160943') {
        // Older/incomplete map extracts can still display the shared green apron.
        L('hardCourts').poly(a.r.map(ringOf),.035,rgb('#78a18e'));
        continue;
      }
      if (!AREA_STYLE[kind]) continue;
      const [color, layer] = AREA_STYLE[kind];
      const rings=a.r.map(ringOf);
      // Only the main connected Cherwell water body uses the shared river plane.
      const y=kind!=='water' ? .01*layer : a.id==='r1046961' ? this.terrain.waterLevel :
        this.terrain.height(...rings[0][0])+.03;
      L('area' + layer).poly(rings, y, rgb(color));
    }
    drawSpitLawn(L('area1'),d,rgb(AREA_STYLE.grass[0]));
    fillPlainCarriageway(L('road'),d);
    const pavement=createGroundIndex();
    const streetDetails=buildRoadscape(L,d,this.terrain,this.propMat,pavement.indexFace);
    this.pavementHeightAt=pavement.heightAt;
    if(streetDetails) this.group.add(streetDetails);
    const grass = groundMaterial('grass'), path = groundMaterial('path');
    const base=groundMaterial('grass');
    const field=layers.christChurchLawn;
    if(field) {
      this.fieldTurf=turfMaterial('outfield');
      const lawn=field.mesh(this.fieldTurf,-98.9);
      lawn.name='Christ Church outfield and cricket square';
      lawn.frustumCulled=true;
      this.group.add(lawn);
    }
    applyAerialGround(base,grass,...(field?[this.fieldTurf]:[]));
    base.depthTest=true;
    base.depthWrite=true;
    const surface = {base, area1:grass, area2:groundMaterial('pitch'), area3:this.waterMat,
      hardCourts:groundMaterial('court'),area4:path, pave:path, road:groundMaterial('road'), mark:this.flatMat, path};
    const order = ['base', 'area1', 'area2', 'area3', 'hardCourts', 'area4', 'pave', 'road', 'path', 'mark'];
    order.forEach((name, i) => {
      if (name === 'base' && measured) this.group.add(surveyGround(measured,rgb(GROUND),surface.base,-100));
      else if (layers[name]) this.group.add(layers[name].mesh(surface[name], -100 + i));
    });
  }

  // ---------------------------------------------------------------- buildings
  buildBuildings() {
    const chunks = new Map();
    for (const b of this.data.buildings) {
      const k = Math.floor(b.r[0][0] / 160) + ',' + Math.floor(b.r[0][1] / 160);
      let bb = chunks.get(k);
      if (!bb) chunks.set(k, (bb = new BuildingBuilder()));
      const start=bb.p.length;
      bb.addBuilding(b);
      const base=foundation(this.terrain,ringOf(b.r[0]));
      for (let i=start; i<bb.p.length; i+=3) {
        // Keep rooflines level; take the foot of each exterior wall into its plot.
        const y=bb.p[i+1];
        bb.p[i+1]=y===0 ? Math.min(base,this.terrain.height(bb.p[i],bb.p[i+2])-.08) : base+y;
      }
    }
    for (const bb of chunks.values()) this.addBuilt(bb);
  }

  addBuilt(bb, cast = true) {
    if (!bb.vertexCount) return null;
    const mesh = new THREE.Mesh(bb.geometry(), this.buildingMat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  buildBarriers() {
    const bb = new BuildingBuilder();
    for (const b of this.data.barriers) {
      const st = BARRIER_STYLE[b.k] || BARRIER_STYLE[0];
      const pts = ringOf(b.p);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [cx, cz] = pts[i + 1];
        const len = Math.hypot(cx - ax, cz - az);
        if (len < 0.2) continue;
        const nx = (-(cz - az) / len) * st.t * 0.5, nz = ((cx - ax) / len) * st.t * 0.5;
        const sections=Math.ceil(len/7);
        for (let j=0; j<sections; j++) {
          const t=j/sections, u=(j+1)/sections;
          const x0=ax+(cx-ax)*t, z0=az+(cz-az)*t, x1=ax+(cx-ax)*u, z1=az+(cz-az)*u;
          let ring=[[x0+nx,z0+nz],[x1+nx,z1+nz],[x1-nx,z1-nz],[x0-nx,z0-nz]];
          if (ringArea(ring)<0) ring=ring.reverse();
          const start=bb.p.length;
          bb.addBuilding({r:[ring.flat()],h:st.h,c:st.c,rc:st.c,w:0});
          for(let k=start;k<bb.p.length;k+=3) bb.p[k+1]+=this.terrain.height(bb.p[k],bb.p[k+2]);
        }
      }
    }
    const mesh = this.addBuilt(bb, false);
    if (mesh) mesh.castShadow = this.quality === 'high';
  }

  // ---------------------------------------------------------------- trees
  buildTrees(season) {
    const high = this.quality==='high', geometries = crownGeometries(high);
    const {trees,counts} = crownLayout(this.data,this.terrain,hash);
    this.trees = trees;
    const trunkMat = new THREE.MeshLambertMaterial({color:'#685c4c'});
    const crownMat = crownMaterial();
    this.trunks = new THREE.InstancedMesh(trunkGeometry(high),trunkMat,trees.length);
    this.trunks.name = 'Oxford tree trunks';
    // Each form is lopsided. Map its actual horizontal extents to [-1,1]
    // before fitting the surveyed axes, at each mesh resolution.
    this.unitCrownFootprints = geometries.map(({boundingBox:{min,max}}) => {
      const move = new THREE.Matrix4().makeTranslation(-(max.x+min.x)/2,0,-(max.z+min.z)/2);
      return new THREE.Matrix4().makeScale(2/(max.x-min.x),1,2/(max.z-min.z)).multiply(move);
    });
    this.crowns = geometries.map((geometry,form) => {
      const mesh = new THREE.InstancedMesh(geometry,crownMat,counts[form]);
      mesh.name = 'Oxford broadleaf crown '+(form+1);
      return mesh;
    });
    for (const mesh of [this.trunks,...this.crowns]) {
      mesh.castShadow = high;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    const bridge = this.data.landmarks?.find(place => place.id==='white-bridges');
    this.canopyLeaves = canopyLeafLayer(trees,geometries,bridge,high,hash);
    if (this.canopyLeaves) this.group.add(this.canopyLeaves.mesh);
    this.setSeason(season);
  }

  setSeason(name) {
    if (this.season === name) return;
    this.season = name;
    if(this.fieldTurf) this.fieldTurf.userData.summer.value=Number(name==='summer');
    const season = SEASONS[name] || SEASONS.summer;
    const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3();
    const colour = new THREE.Color();
    for (const tree of this.trees) {
      const {i,x,z,ground,height,rotation} = tree;
      const radius = tree.radius*season.scale, half = tree.halfHeight*season.scale;
      position.set(x,ground,z);
      const thickness = 1+tree.radius*.05;
      scale.set(thickness,height-1.1*half,thickness);
      matrix.compose(position,rotation,scale);
      if (tree.surveyed) {
        // Keep the foot at its dry stem, and carry the fork toward an overhanging crown.
        const dx = tree.centerX-x, dz = tree.centerZ-z;
        const reach = Math.min(1,scale.y*.3/(Math.hypot(dx,dz) || 1));
        matrix.elements[4] += dx*reach;
        matrix.elements[6] += dz*reach;
      }
      this.trunks.setMatrixAt(i,matrix);
      position.set(tree.centerX,ground+height-half,tree.centerZ);
      scale.set(radius,half,tree.minorRadius*season.scale);
      const crown = this.crowns[tree.form];
      matrix.compose(position,rotation,scale);
      if (tree.surveyed) matrix.multiply(this.unitCrownFootprints[tree.form]);
      crown.setMatrixAt(tree.slot,matrix);
      colour.set(season.crowns[Math.floor(hash(tree.seed,2)*season.crowns.length)]);
      crown.setColorAt(tree.slot,colour);
    }
    for (const mesh of [this.trunks,...this.crowns]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    this.canopyLeaves?.setSeason(name,season,this.crowns);
  }

  // ---------------------------------------------------------------- furniture
  buildFurniture() {
    const F = this.data.furniture;
    const kinds = this.data.furnitureKinds;
    const street = streetFurnitureLayout(this.data);
    const fixtures = buildStreetFurniture(street,this.terrain,this.propMat);
    if (fixtures) this.group.add(fixtures);
    const byKind = new Map();
    for (let i = 0; i < F.length; i += 4) {
      if (street.replaced.has(i)) continue;
      const kind = kinds[F[i]];
      if (magdalenBridgeFixture(kind,F[i+1],F[i+2])) continue;
      if (!byKind.has(kind)) byKind.set(kind, []);
      byKind.get(kind).push([F[i + 1], F[i + 2], F[i + 3]]);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    const Y = new THREE.Vector3(0, 1, 0);
    const high = this.quality === 'high';
    for (const [kind, list] of byKind) {
      const make = PROPS[kind];
      if (!make) continue;
      const mesh = new THREE.InstancedMesh(make(), this.propMat, list.length);
      list.forEach(([x, z, a], j) => mesh.setMatrixAt(j, m.compose(p.set(x, this.terrain.height(x,z), z), q.setFromAxisAngle(Y, a), s)));
      mesh.castShadow = high && kind !== 'lamp' && kind !== 'bikerack';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      if (kind === 'lamp') {
        const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.22, 0.34), this.lampHeadMat, list.length);
        const off = new THREE.Vector3();
        list.forEach(([x, z, a], j) => {
          off.set(0, 4.94, 0.5).applyAxisAngle(Y, a);
          heads.setMatrixAt(j, m.compose(p.set(x + off.x, this.terrain.height(x,z)+off.y, z + off.z), q.setFromAxisAngle(Y, a), s));
        });
        heads.computeBoundingSphere();
        this.group.add(heads);
      }
    }
  }

  setNight(n) {
    buildingUniforms.uNight.value = n;
    this.lampHeadMat.emissiveIntensity = n * 2.2;
  }
}
