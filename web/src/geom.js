// Geometry builders shared by the world, the landmarks and the furniture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roofSurface, streetElevation, surveyedRoof } from './street-houses.js';

const _c = new THREE.Color();
/** Hex colour to linear RGB triple (three.js works in linear space). */
export function rgb(hex, k = 1) {
  _c.set(hex);
  return [_c.r * k, _c.g * k, _c.b * k];
}

export function ringOf(flat) {
  const r = [];
  for (let i = 0; i < flat.length; i += 2) r.push([flat[i], flat[i + 1]]);
  return r;
}

export function ringArea(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, z1] = r[i];
    const [x2, z2] = r[(i + 1) % r.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

export function centroidOf(r) {
  const a = ringArea(r);
  if (Math.abs(a) < 1e-6) {
    let x = 0, z = 0;
    for (const p of r) { x += p[0]; z += p[1]; }
    return [x / r.length, z / r.length];
  }
  let cx = 0, cz = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, z1] = r[i];
    const [x2, z2] = r[(i + 1) % r.length];
    const f = x1 * z2 - x2 * z1;
    cx += (x1 + x2) * f;
    cz += (z1 + z2) * f;
  }
  return [cx / (6 * a), cz / (6 * a)];
}

/** Smallest box around a ring, aligned with one of its edges. */
export function obb(r) {
  let best = null;
  for (let i = 0; i < r.length; i++) {
    const [x1, z1] = r[i];
    const [x2, z2] = r[(i + 1) % r.length];
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const c = Math.cos(ang), s = Math.sin(ang);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of r) {
      const u = x * c + z * s, v = -x * s + z * c;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, ang, L: u1 - u0, W: v1 - v0 };
  }
  if (best.W > best.L) { const t = best.L; best.L = best.W; best.W = t; best.ang += Math.PI / 2; }
  return best;
}

export function pointInRing(x, z, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i];
    const [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) c = !c;
  }
  return c;
}

function triangulate(rings) {
  const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
  const holes = rings.slice(1).map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
  const tris = THREE.ShapeUtils.triangulateShape(contour, holes);
  return { all: contour.concat(...holes), tris };
}

// ------------------------------------------------------------------ building material (windows in the shader)
export const buildingUniforms = {
  uNight: { value: 0 },
  uWinColor: { value: new THREE.Color('#3a4352') },
  uLitColor: { value: new THREE.Color('#ffc677') },
};

export function makeBuildingMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, buildingUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWin;\nattribute float aTop;\nvarying vec4 vWin;\nvarying float vTop;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWin = aWin;\n  vTop = aTop;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNight;
uniform vec3 uWinColor;
uniform vec3 uLitColor;
varying vec4 vWin;
varying float vTop;
float winHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float winLit = 0.0;
  if (vWin.w > 4.5) {
    vec2 course=vWin.xy/vec2(.32,.215);
    course.x+=.5*mod(floor(course.y),2.);
    vec2 uv=fract(course);
    vec2 edge=min(uv,1.-uv);
    float joint=1.-smoothstep(.01,.07,min(edge.x,edge.y));
    float detail=1.-smoothstep(.1,.65,max(fwidth(vWin.x)/.32,fwidth(vWin.y)/.215));
    float slate=winHash(vec3(floor(course),.31))-.5;
    diffuseColor.rgb*=1.+(.26*slate-.19*joint+.04*uv.y)*detail;
  } else if (vWin.w > 3.5) {
    vec2 uv=vWin.xy;
    vec2 aa=max(fwidth(uv),vec2(.0005));
    float rail=1.-smoothstep(.012,.012+aa.y,abs(uv.y-.5));
    float muntin=1.-smoothstep(.009,.009+aa.x,abs(uv.x-.5));
    float detail=1.-smoothstep(.025,.12,max(aa.x,aa.y));
    float frame=max(rail,muntin)*detail;
    diffuseColor.rgb *= mix(.77,1.28,uv.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.54,.45),frame);
    winLit=vWin.z*(1.-frame)*.8;
  } else if (vWin.w > 2.5) {
    vec2 brick=vWin.xy/vec2(.225,.075);
    brick.x+=.5*mod(floor(brick.y),2.);
    vec2 uv=fract(brick);
    vec2 edge=min(uv,1.-uv);
    float joint=1.-smoothstep(.025,.09,min(edge.x*3.,edge.y));
    float detail=1.-smoothstep(.15,.85,max(fwidth(vWin.x)/.225,fwidth(vWin.y)/.075));
    float variation=winHash(vec3(floor(brick),.63))-.5;
    diffuseColor.rgb*=1.+.20*variation*detail;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.38,.30),joint*.55*detail);
  } else if (vWin.w > 0.5) {
    float glass = step(1.5, vWin.w);
    float fh = max(vWin.z, 2.0);
    float ty = vWin.y / fh;
    float level = floor(ty);
    float fy = fract(ty);
    float bay = mix(3.0, 1.6, glass);
    float tx = vWin.x / bay;
    float col = floor(tx);
    float fx = fract(tx);
    float ax = fwidth(tx) + 1e-4;
    float ay = fwidth(ty) + 1e-4;
    float x0 = mix(0.27, -1.0, glass);
    float x1 = mix(0.73, 0.93, glass);
    float y0 = mix(0.30, 0.10, glass);
    float y1 = mix(0.85, 0.92, glass);
    float wx = smoothstep(x0 - ax, x0 + ax, fx) * (1.0 - smoothstep(x1 - ax, x1 + ax, fx));
    float wy = smoothstep(y0 - ay, y0 + ay, fy) * (1.0 - smoothstep(y1 - ay, y1 + ay, fy));
    float band = step(0.6, vWin.y) * (1.0 - smoothstep(vTop - 1.0, vTop - 0.6, vWin.y));
    float m = wx * wy * band;
    float far = clamp((max(ax, ay) - 0.12) * 5.0, 0.0, 1.0);
    m = mix(m, mix(0.28, 0.62, glass) * band, far);
    diffuseColor.rgb = mix(diffuseColor.rgb, uWinColor, m * mix(0.85, 0.72, glass));
    winLit = step(winHash(vec3(level, col, floor(vTop * 7.0) + vWin.z * 3.0)), 0.34) * m;
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += uLitColor * winLit * uNight * 1.5;`);
  };
  m.customProgramCacheKey = () => 'oxford-buildings-v2';
  return m;
}

// ------------------------------------------------------------------ buildings
export class BuildingBuilder {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.w = []; this.t = [];
  }

  get vertexCount() { return this.p.length / 3; }

  v(x, y, z, nx, ny, nz, col, u, vv, f, s, top) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(col[0], col[1], col[2]);
    this.w.push(u, vv, f, s);
    this.t.push(top);
  }

  /** A triangle whose normal faces away from `ref` (or up / down when ref is null). */
  tri(a, b, c, col, ref, down = false, ridge = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return;
    nx /= len; ny /= len; nz /= len;
    let flip;
    if (ref) {
      const mx = (a[0] + b[0] + c[0]) / 3 - ref[0];
      const my = (a[1] + b[1] + c[1]) / 3 - ref[1];
      const mz = (a[2] + b[2] + c[2]) / 3 - ref[2];
      flip = nx * mx + ny * my + nz * mz < 0;
    } else {
      flip = down ? ny > 0 : ny < 0;
    }
    if (flip) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
    for (const p of [a,b,c]) {
      const u=ridge ? p[0]*ridge[2]+p[2]*ridge[3] : 0;
      const v=ridge ? -p[0]*ridge[3]+p[2]*ridge[2] : 0;
      this.v(p[0],p[1],p[2],nx,ny,nz,col,u,v,0,ridge ? 5 : 0,0);
    }
  }

  /** Vertical walls around a ring. Outer rings have positive area, so the outward normal is (dz, -dx). */
  walls(ring, y0, height, col, style = 0, fh = 3.5, front, seed, profile) {
    const n = ring.length;
    const bay = style === 2 ? 1.6 : 3.0;
    const shade = (y) => 0.84 + 0.16 * Math.min(1, Math.max(0, y) / 12);
    const kb = shade(y0);
    const cb = [col[0] * kb, col[1] * kb, col[2] * kb];
    for (let i = 0; i < n; i++) {
      const y1=profile ? Math.min(profile.elevation(ring[i]),profile.elevation(ring[(i+1)%n])) : height;
      const kt=shade(y1), ct=[col[0]*kt,col[1]*kt,col[2]*kt];
      const [x1, z1] = ring[i];
      const [x2, z2] = ring[(i + 1) % n];
      const dx = x2 - x1, dz = z2 - z1;
      const L = Math.hypot(dx, dz);
      if (L < 0.05) continue;
      if (front && i===front.edge) {
        streetElevation(this,ring[i],ring[(i+1)%n],y1,col,front,seed);
        continue;
      }
      const nx = dz / L, nz = -dx / L;
      const u0 = -((L % bay) / 2), u1 = u0 + L;
      const s = L < 1.2 ? 0 : style;
      this.v(x1, y0, z1, nx, 0, nz, cb, u0, y0, fh, s, y1);
      this.v(x1, y1, z1, nx, 0, nz, ct, u0, y1, fh, s, y1);
      this.v(x2, y1, z2, nx, 0, nz, ct, u1, y1, fh, s, y1);
      this.v(x1, y0, z1, nx, 0, nz, cb, u0, y0, fh, s, y1);
      this.v(x2, y1, z2, nx, 0, nz, ct, u1, y1, fh, s, y1);
      this.v(x2, y0, z2, nx, 0, nz, cb, u1, y0, fh, s, y1);
    }
  }

  flat(rings, y, col, down = false) {
    let tri;
    try { tri = triangulate(rings); } catch { return; }
    const { all, tris } = tri;
    for (const [i, j, k] of tris) {
      this.tri([all[i].x, y, all[i].y], [all[j].x, y, all[j].y], [all[k].x, y, all[k].y], col, null, down);
    }
  }

  dome(ring, y0, H, col, steps = 7) {
    const [cx, cz] = centroidOf(ring);
    const ref = [cx, y0 - 0.01, cz];
    let prev = ring.map(([x, z]) => [x, y0, z]);
    for (let k = 1; k <= steps; k++) {
      const th = (k / steps) * Math.PI / 2;
      const s = Math.cos(th), y = y0 + H * Math.sin(th);
      const cur = ring.map(([x, z]) => [cx + (x - cx) * s, y, cz + (z - cz) * s]);
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        this.tri(prev[i], prev[j], cur[j], col, ref);
        if (k < steps) this.tri(prev[i], cur[j], cur[i], col, ref);
      }
      prev = cur;
    }
  }

  pyramid(ring, y0, H, col) {
    const [cx, cz] = centroidOf(ring);
    const apex = [cx, y0 + H, cz];
    const ref = [cx, y0 - 0.01, cz];
    for (let i = 0; i < ring.length; i++) {
      const [x1, z1] = ring[i];
      const [x2, z2] = ring[(i + 1) % ring.length];
      this.tri([x1, y0, z1], [x2, y0, z2], apex, col, ref);
    }
  }

  gable(ring, y0, H, roofCol, wallCol, hipped) {
    const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const c = ring;
    const i0 = len(c[0], c[1]) + len(c[2], c[3]) >= len(c[1], c[2]) + len(c[3], c[0]) ? 0 : 1;
    const A = c[i0], B = c[(i0 + 1) % 4], C = c[(i0 + 2) % 4], D = c[(i0 + 3) % 4];
    let r0 = [(D[0] + A[0]) / 2, (D[1] + A[1]) / 2];
    let r1 = [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2];
    if (hipped) {
      const W = (len(B, C) + len(D, A)) / 2;
      const rl = len(r0, r1);
      const inset = Math.min(W / 2, rl / 2 - 0.01);
      const ux = (r1[0] - r0[0]) / rl, uz = (r1[1] - r0[1]) / rl;
      r0 = [r0[0] + ux * inset, r0[1] + uz * inset];
      r1 = [r1[0] - ux * inset, r1[1] - uz * inset];
    }
    const yT = y0 + H;
    const P = (p, y) => [p[0], y, p[1]];
    const [cx, cz] = centroidOf(ring);
    const ref = [cx, y0 - 0.01, cz];
    this.tri(P(A, y0), P(B, y0), P(r1, yT), roofCol, ref);
    this.tri(P(A, y0), P(r1, yT), P(r0, yT), roofCol, ref);
    this.tri(P(C, y0), P(D, y0), P(r0, yT), roofCol, ref);
    this.tri(P(C, y0), P(r0, yT), P(r1, yT), roofCol, ref);
    const endCol = hipped ? roofCol : wallCol;
    this.tri(P(B, y0), P(C, y0), P(r1, yT), endCol, ref);
    this.tri(P(D, y0), P(A, y0), P(r0, yT), endCol, ref);
  }

  addBuilding(rec) {
    const rings = rec.r.map(ringOf);
    const outer = rings[0];
    if (!outer || outer.length < 3) return;
    const minH = rec.m || 0;
    const h = rec.h;
    const total = h - minH;
    let rs = rec.rs || 0;
    let roofH = 0;
    if (rs) {
      const box = obb(outer);
      const span = Math.max(1, Math.min(box.L, box.W));
      if (rec.rh != null) roofH = rec.rh;
      else if (rs === 4) roofH = Math.min(span * 0.5, total * 0.65);
      else if (rs === 3) roofH = total < 6 ? total : Math.min(span * 0.6, 12, total * 0.5);
      else roofH = Math.min(span * 0.35, 5, total * 0.4);
      roofH = Math.max(0, Math.min(roofH, total));
      if ((rs === 1 || rs === 2) && (outer.length !== 4 || rings.length > 1)) { rs = 0; roofH = 0; }
    }
    const profile=rec.roofFit ? roofSurface(rec.roofFit) : null;
    const wallTop=h-roofH;
    const wall = rgb(rec.c);
    const roof = rgb(rec.rc);
    if (wallTop-minH>.05) for (const ring of rings) {
      const front=ring===outer ? rec.front : undefined;
      this.walls(ring,minH,wallTop,wall,rec.w||0,rec.f||3.5,front,front ? Number(rec.id.slice(1)) : 0,profile);
    }
    if (profile) surveyedRoof(this,rings,triangulate(rings),profile,roof,wall);
    else if (rs === 0 || roofH <= 0.05) this.flat(rings, wallTop, roof);
    else if (rs === 4) this.dome(outer, wallTop, roofH, roof);
    else if (rs === 3) this.pyramid(outer, wallTop, roofH, roof);
    else this.gable(outer, wallTop, roofH, roof, wall, rs === 2);
    if (minH > 0.5) this.flat(rings, minH, wall.map((v) => v * 0.7), true);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aWin', new THREE.Float32BufferAttribute(this.w, 4));
    g.setAttribute('aTop', new THREE.Float32BufferAttribute(this.t, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------ flat ground layers
export class FlatBuilder {
  constructor(terrain = null, edgeLimit = Infinity) {
    this.p = []; this.c = []; this.terrain = terrain; this.edgeLimit = edgeLimit;
  }

  t(ax, az, bx, bz, cx, cz, y, col, depth = 0) {
    if (this.terrain && depth < 13) {
      // Bisect the longest edge when an OSM triangle misses measured relief.
      // Narrow footpaths keep their mapped outline even along undulating banks.
      const ab=(bx-ax)**2+(bz-az)**2, bc=(cx-bx)**2+(cz-bz)**2, ca=(ax-cx)**2+(az-cz)**2;
      const longest=Math.max(ab,bc,ca);
      if (longest > Math.min(12.25,this.edgeLimit*this.edgeLimit)) {
        if (longest===bc) { [ax,bx,cx]=[bx,cx,ax]; [az,bz,cz]=[bz,cz,az]; }
        else if (longest===ca) { [ax,bx,cx]=[cx,ax,bx]; [az,bz,cz]=[cz,az,bz]; }
        const mx=(ax+bx)/2, mz=(az+bz)/2;
        const {height,bounds}=this.terrain;
        const near = mx > -112 && mx < 30 && mz > -50 && mz < 32;
        const outside = Math.max(ax,bx,cx)<bounds[0]-96 || Math.min(ax,bx,cx)>bounds[2]+96 ||
          Math.max(az,bz,cz)<bounds[1]-96 || Math.min(az,bz,cz)>bounds[3]+96;
        const maxEdge=Math.min(this.edgeLimit,outside ? Infinity : near ? 9 : 30);
        if (longest>maxEdge*maxEdge || Math.abs(height(mx,mz)-(height(ax,az)+height(bx,bz))/2)>.10) {
          this.t(ax,az,mx,mz,cx,cz,y,col,depth+1);
          this.t(mx,mz,bx,bz,cx,cz,y,col,depth+1);
          return;
        }
      }
    }
    // keep the triangle facing up: (b-a) x (c-a) must have positive y
    const ux = bx - ax, uz = bz - az, vx = cx - ax, vz = cz - az;
    if (uz * vx - ux * vz < 0) { const tx = bx, tz = bz; bx = cx; bz = cz; cx = tx; cz = tz; }
    const height = this.terrain?.height;
    this.p.push(ax, y+(height ? height(ax,az) : 0), az,
      bx, y+(height ? height(bx,bz) : 0), bz, cx, y+(height ? height(cx,cz) : 0), cz);
    for (let i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]);
  }

  poly(rings, y, col) {
    let tri;
    try { tri = triangulate(rings); } catch { return; }
    const { all, tris } = tri;
    for (const [i, j, k] of tris) this.t(all[i].x, all[i].y, all[j].x, all[j].y, all[k].x, all[k].y, y, col);
  }

  disc(x, z, r, y, col, seg) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      this.t(x, z, x + Math.cos(a0) * r, z + Math.sin(a0) * r, x + Math.cos(a1) * r, z + Math.sin(a1) * r, y, col);
    }
  }

  ribbon(pts, w, y, col, joints = true) {
    const hw = w / 2;
    const seg = w > 6 ? 14 : w > 3 ? 10 : 7;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-3) continue;
      const nx = (-(bz - az) / L) * hw, nz = ((bx - ax) / L) * hw;
      this.t(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, y, col);
      this.t(ax + nx, az + nz, bx - nx, bz - nz, ax - nx, az - nz, y, col);
    }
    if (joints) for (const [x, z] of pts) this.disc(x, z, hw, y, col, seg);
  }

  dashes(pts, w, y, col, dash = 3, gap = 6) {
    let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-3) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      let d = carry;
      while (d < L) {
        const e = Math.min(L, d + dash);
        this.ribbon([[ax + ux * d, az + uz * d], [ax + ux * e, az + uz * e]], w, y, col, false);
        d += dash + gap;
      }
      carry = d - L;
    }
  }

  mesh(material, order) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material);
    m.renderOrder = order;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }
}

// ------------------------------------------------------------------ small props
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

/** A coloured, transformed copy of a primitive geometry, ready for merging. */
export function part(geo, hex, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.clearGroups();
  _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  g.applyMatrix4(_m);
  const [r, gg, b] = rgb(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function mergeParts(parts) {
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  g.computeBoundingSphere();
  return g;
}

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CYL = (rt, rb, h, seg = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
