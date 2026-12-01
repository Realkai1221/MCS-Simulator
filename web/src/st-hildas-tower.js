// Flat, lobed metal cut-outs wind around the tower rails. In the local face
// coordinates x runs along a rail, y rises and depth runs toward the roof.
function oakLeaf(art, point, x, y, depth, length, angle, fold, color) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const spine = (t, width = 0) => point(
    x + length * (t * dx - width * dy), y + length * (t * dy + width * dx),
    depth + t * fold + Math.abs(width) * .09
  );
  // Successive pairs of lobes are separated by notches; the two halves
  // meet at a slightly raised midrib so the metal catches oblique light.
  const outline = [[0, 0], [.22, .055], [.33, .2], [.4, .2], [.44, .09],
    [.56, .24], [.64, .26], [.7, .12], [.82, .2], [.91, .16], [1, 0]];
  const mid = spine(.53);
  for (const side of [-1, 1]) {
    let last = spine(0);
    for (const [t, width] of outline.slice(1)) {
      const next = spine(t, side * width);
      art.surface(side === 1 ? [mid, next, last] : [mid, last, next], color);
      last = next;
    }
  }
}

const brick = 0xc9b6a3, stone = 0xdbccbb, bronze = 0x50483e;
const gilt = [0xc9a965, 0xdebe79, 0xb99858, 0xd5b36f];

// Short single-stroke outlines keep the Cowley Place lettering in the same
// vertex-coloured batch as the enamel shield and avoid a font/texture load.
const lettering = {
  S: ['41 30 10 01 02 13 33 44 45 36 16 05'], t: ['11 15 26 36', '03 33'],
  H: ['00 06', '40 46', '03 43'], i: ['10 11', '13 16'], l: ['10 15 26'],
  d: ['40 46', '43 32 12 03 05 16 36 45'], a: ['03 12 32 43 46', '44 14 05 16 36 45'],
  "'": ['20 21 12'], s: ['43 32 12 03 14 34 45 36 16 05'], C: ['41 30 10 01 05 16 36 45'],
  o: ['12 32 43 45 36 16 05 03 12'], e: ['04 44 43 32 12 03 05 16 36 45'],
  g: ['43 32 12 03 05 16 36 45', '42 47 38 18 07'],
};

function collegePlaque(art, point, length) {
  const p = (x, y, depth) => point(length * .78 - x, 2.66 + y, depth);
  const face = (pts, depth, color) => art.surface(pts.map(([x, y]) => p(x, y, depth)), color);
  const quad = (l, r, b, t, d, c) => face([[l, b], [r, b], [r, t], [l, t]], d, c);
  function stroke(a, b, width, depth, color) {
    const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy);
    if (!n) return;
    const u = -dy * width / (2 * n), v = dx * width / (2 * n);
    const ax = a[0] - v * .4, ay = a[1] + u * .4, bx = b[0] + v * .4, by = b[1] - u * .4;
    face([[ax + u, ay + v], [ax - u, ay - v], [bx - u, by - v], [bx + u, by + v]], depth, color);
  }

  quad(.69, 2.73, .10, .65, -.043, 0xdfd2b7);
  const shield = [[0, .69], [.66, .69], [.65, .34], [.59, .14],
    [.46, -.01], [.33, -.10], [.20, -.01], [.07, .14], [.01, .34]];
  face(shield, -.048, 0x263f66);
  quad(.012, .648, .28, .41, -.055, 0xd9b65e);
  for (const x of [.13, .33, .53]) {
    for (let k = 0; k < 3; k++) {
      const angle = k * Math.PI / 3, dx = .037 * Math.cos(angle), dy = .037 * Math.sin(angle);
      stroke([x - dx, .345 - dy], [x + dx, .345 + dy], .014, -.061, 0x993e38);
    }
  }
  for (const x of [.10, .38]) {
    face([[x, .55], [x + .075, .585], [x + .04, .656], [x + .12, .602],
      [x + .145, .616], [x + .17, .47], [x + .066, .47], [x + .09, .55]], -.055, 0xebe7d5);
  }
  const coil = [[.405, .16], [.35, .195], [.26, .17], [.245, .115],
    [.305, .07], [.38, .09], [.385, .125], [.328, .137], [.306, .111]];
  for (let k = 1; k < coil.length; k++) stroke(coil[k-1], coil[k], .024, -.058, 0xe4e1cf);

  let x = .79;
  for (const letter of "St Hilda's College") {
    for (const path of lettering[letter] || []) {
      let previous;
      for (const [u, v] of path.split(' ')) {
        const at = [x + Number(u) * .0246, .48 - Number(v) * .031];
        if (previous) stroke(previous, at, .023, -.055, 0x393229);
        previous = at;
      }
    }
    x += (letter === ' ' ? 2.4 : "i'lt".includes(letter) ? 3.35 : 5.3) * .0246;
  }
}

// The council's approved section puts the precast tips 19.3 m above Cowley
// Place and the metalwork at 20.8 m. Corners run street north, street south,
// river south, river north. The caller supplies the common foundation datum.
export function drawAnniversaryTower(art, corners) {
  const edges = corners.map(([x, z], i) => {
    const [ex, ez] = corners[(i + 1) % 4];
    const length = Math.hypot(ex - x, ez - z);
    return { length, nx: (z - ez) / length, nz: (ex - x) / length };
  });
  const inset = corners.map((_, i) => {
    const a = edges[(i + 3) % 4], b = edges[i];
    const scale = 1 / (1 + a.nx * b.nx + a.nz * b.nz);
    return [(a.nx + b.nx) * scale, (a.nz + b.nz) * scale];
  });
  const ring = (y, depth) => corners.map(([x, z], i) =>
    [x + depth * inset[i][0], y, z + depth * inset[i][1]]);
  art.surface(ring(18.48, .26), 0x6c655c);

  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, [ax, az] = corners[i], [bx, bz] = corners[j];
    const length = edges[i].length, bays = i % 2 === 0 ? 3 : 2;
    const bay = length / bays;
    function point(s, y, depth = 0) {
      const t = s / length;
      // Miter only at the corners; otherwise the fluted brick faces should
      // have the same depth and slope across the whole of a bay.
      const start = Math.max(0, 1 - s / .45), end = Math.max(0, 1 - (length - s) / .45);
      const nx = edges[i].nx, nz = edges[i].nz;
      return [ax + t * (bx - ax) + depth * (nx + start * (inset[i][0] - nx) + end * (inset[j][0] - nx)),
        y, az + t * (bz - az) + depth * (nz + start * (inset[i][1] - nz) + end * (inset[j][1] - nz))];
    }
    function panel(s, e, bottom, top, depth, color, material) {
      art.surface([point(s, bottom, depth), point(s, top, depth),
        point(e, top, depth), point(e, bottom, depth)], color, material);
    }
    function fin(s, e, bottom, top, front, back, color) {
      panel(s, e, bottom, top, front, color);
      for (const u of [s, e]) art.surface([point(u, bottom, back), point(u, top, back),
        point(u, top, front), point(u, bottom, front)], color);
      art.surface([point(s, top, front), point(s, top, back),
        point(e, top, back), point(e, top, front)], color);
    }

    if (i === 0) {
      // Bronze intake door is centred in a tall, deep reveal on Cowley Place.
      const l = length / 2 - .7, r = length / 2 + .7, h = 3.25, recess = .24;
      panel(0, l, -.35, 6.35, 0, brick, 'masonry');
      panel(r, length, -.35, 6.35, 0, brick, 'masonry');
      panel(l, r, h, 6.35, 0, brick, 'masonry');
      for (const u of [l, r]) art.surface([point(u, 0), point(u, h),
        point(u, h, recess), point(u, 0, recess)], brick, 'masonry');
      art.surface([point(l, h), point(r, h), point(r, h, recess), point(l, h, recess)], brick);
      panel(l, r, -.35, h, recess, 0x655649);
      panel(l + .06, r - .06, .06, 2.41, recess - .012, 0x786859);
      for (let v = 2.53; v < 3.18; v += .12) panel(l + .09, r - .09, v, v + .035, recess - .02, bronze);
    } else {
      panel(0, length, -.35, 6.35, 0, brick, 'masonry');
      if (i === 3) collegePlaque(art, point, length);
    }

    for (let b = 0; b < bays; b++) {
      const s = b * bay, e = s + bay, mid = (s + e) / 2;
      const ribs = Math.round(bay / .145);
      for (let k = 0; k < ribs; k++) {
        const l = s + k * bay / ribs, r = s + (k + 1) * bay / ribs;
        const joint = l + .035, m = (joint + r) / 2;
        panel(l, joint, 6.35, 11.3, .12, 0xa79380, 'masonry');
        for (const u of [joint, r]) art.surface([point(u, 6.35, .12), point(u, 11.3, .12),
          point(m, 11.3, .068), point(m, 6.35, .068)], u === joint ? brick : 0xbba592, 'masonry');
      }

      // Paired glazed lights, bronze transom at the room floor, shallow
      // concave parapets between the pale, projecting precast fins.
      panel(s, e, 11.3, 18.24, .30, bronze);
      for (let light = 0; light < 2; light++) {
        const l = s + light * bay / 2 + .065, r = l + bay / 2 - .13;
        for (const [base, top] of [[11.43, 13.54], [14.12, 18.05]]) {
          panel(l, r, base, top, .284, light ? 0x49565c : 0x566369, 'glass');
        }
      }
      fin(mid - .065, mid + .065, 11.3, 18.62, .11, .3, bronze);
      let previous = s;
      const capY = t => 18.67 + .31 * (2 * t - 1) ** 2;
      for (let k = 1; k <= 4; k++) {
        const next = s + bay * k / 4;
        const y0 = capY((k - 1) / 4), y1 = capY(k / 4);
        art.surface([point(previous, 18.12, .24), point(previous, y0, .24),
          point(next, y1, .24), point(next, 18.12, .24)], bronze);
        art.surface([point(previous, y0, .24), point(previous, y0, .33),
          point(next, y1, .33), point(next, y1, .24)], bronze);
        previous = next;
      }

      // A thin square rail carries a twisting strand of discrete oak leaves.
      const depth = .27, rail = 19.91;
      art.beam(point(s, rail, depth), point(e, rail, depth), .062, .062, gilt[0]);
      const leaves = 14;
      let stem = point(s, rail, depth);
      for (let n = 1; n <= leaves; n++) {
        const t = n / leaves, u = s + bay * t;
        const phase = 2 * Math.PI * t + .8 * (i + b);
        const y = rail + .13 * Math.sin(phase), d = depth + .12 * Math.cos(phase);
        const twig = point(u, y, d);
        if (n % 2 === 0) {
          art.beam(stem, twig, .029, .029, gilt[2]);
          stem = twig;
        }
        oakLeaf(art, point, u, y, d, .22 + .075 * Math.abs(Math.sin(phase)),
          (n % 2 ? 1 : -1) * (1.08 + .3 * Math.sin(phase)), .065 * Math.cos(phase),
          gilt[(i + b + n) % gilt.length]);
      }
      art.beam(point(s, 18.82, depth), point(s, 20.71, depth), .082, .082, gilt[0]);
      for (let n = 0; n < 6; n++) {
        oakLeaf(art, point, s, 19.46 + .21 * n, depth, .28,
          n % 2 ? 1.05 : 2.22, .1 * Math.cos(n), gilt[n % gilt.length]);
      }
    }

    for (let b = 0; b <= bays; b++) {
      const s = b * bay;
      fin(Math.max(0, s - .13), Math.min(length, s + .13), 6.35, 11.3, -.015, .13, stone);
      fin(Math.max(0, s - .082), Math.min(length, s + .082), 11.3, 19.3, -.035, .33, stone);
    }
  }
}
