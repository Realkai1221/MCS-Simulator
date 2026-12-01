// The street atlas and rotating minimap use the same local metres as the 3D world.
const TAU = Math.PI * 2;
const INK = '#243d39';
const WINE = '#8d3149';
const LAND = '#e9e2d1';
const AREAS = [
  '#c4d4af', '#cbd9b9', '#c4d1b0', '#b6cea0', '#9fc6cf', '#e8e2d5', '#d9d6c9', '#a7c099', '#d9ceb9',
  '#e5d2ae', '#cfab95'
];
const ROADS =
    ['#f6dea1', '#fcf5e4', '#f8f1df', '#f7f0de', '#f9f3df', '#ded4c4', '#cfdfdf', '#e7d7b7', '#f3dfbd'];
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function path(g, flat) {
  g.moveTo(flat[0], flat[1]);
  for (let i = 2; i < flat.length; i += 2) g.lineTo(flat[i], flat[i + 1]);
}

function polygon(g, rings, fill, stroke, weight = 0.6) {
  g.beginPath();
  for (const ring of rings) {
    path(g, ring);
    g.closePath();
  }
  g.fillStyle = fill;
  g.fill('evenodd');
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = weight;
    g.stroke();
  }
}

function street(g, road, colour, width) {
  g.beginPath();
  path(g, road.p);
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.stroke();
}

function atlasImage(data) {
  const [x0, z0, x1, z1] = data.bounds;
  const scale = Math.min(2.5, 2560 / Math.max(x1 - x0, z1 - z0));
  const image = document.createElement('canvas');
  image.width = Math.ceil((x1 - x0) * scale);
  image.height = Math.ceil((z1 - z0) * scale);
  const g = image.getContext('2d');
  g.fillStyle = LAND;
  g.fillRect(0, 0, image.width, image.height);
  g.setTransform(scale, 0, 0, scale, -x0 * scale, -z0 * scale);
  g.lineJoin = g.lineCap = 'round';
  for (const area of data.areas) polygon(g, area.r, AREAS[area.k] || LAND, area.k === 4 ? '#89b3bd' : null);
  for (let i = 0; i < data.trees.length; i += 4) {
    const [x, z] = [data.trees[i], data.trees[i + 1]];
    g.beginPath();
    g.arc(x, z, clamp(data.trees[i + 3], 1.3, 5.4) * 0.78, 0, TAU);
    g.fillStyle = i % 12 === 0 ? '#a9bd99' : '#b2c49f';
    g.fill();
  }
  const roads = [...data.roads].sort((a, b) => Number(!!a.bridge) - Number(!!b.bridge) || b.k - a.k);
  for (const bridge of data.bridges || []) polygon(g, bridge.r, '#e4dcc9', '#a59984', 0.8);
  for (const r of roads) {
    if (r.k < 3 || r.bridge) street(g, r, r.bridge ? '#a79b87' : '#c4bba5', r.w + (r.k < 2 ? 1.8 : 1));
    street(g, r, ROADS[r.k] || '#f5eddb', r.w);
  }
  for (const b of data.buildings) polygon(g, b.r, '#d0bba4', '#b7a28f');
  return image;
}

// A street name gets one label, on its longest individual mapped section.
function roadLabels(data) {
  const labels = new Map();
  for (const road of data.roads) {
    const name = data.names[road.n];
    if (!name || road.k > 1 || road.p.length < 4) continue;
    let length = 0, half = 0, x, z, angle;
    const p = road.p;
    for (let i = 2; i < p.length; i += 2) length += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
    if (length < 33 || labels.get(name)?.length >= length) continue;
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], segment = Math.hypot(dx, dz);
      if (half + segment >= length / 2 && segment > 0) {
        const t = (length / 2 - half) / segment;
        x = p[i - 2] + dx * t;
        z = p[i - 1] + dz * t;
        angle = Math.atan2(dz, dx);
        if (angle > Math.PI / 2) angle -= Math.PI;
        if (angle < -Math.PI / 2) angle += Math.PI;
        break;
      }
      half += segment;
    }
    if (Number.isFinite(x)) labels.set(name, {name, x, z, angle, length, kind: road.k});
  }
  return [...labels.values()].sort((a, b) => a.kind - b.kind || b.length - a.length);
}

export function landingAt(world, x, z) {
  const {minX, maxX, minZ, maxZ} = world.bounds;
  const within = (px, pz) => px >= minX + .5 && px <= maxX - .5 && pz >= minZ + .5 && pz <= maxZ - .5;
  const clear = (px, pz) => within(px, pz) && !world.collides(px, pz);
  x = clamp(x, minX + .5, maxX - .5);
  z = clamp(z, minZ + .5, maxZ - .5);
  if (clear(x, z)) return {x, z};
  if (world.freeSpot) {
    const point = world.freeSpot(x, z);
    const px = Array.isArray(point) ? point[0] : point?.x;
    const pz = Array.isArray(point) ? point[1] : point?.z;
    if (clear(px, pz)) return {x: px, z: pz};
  }
  for (let radius = 1; radius <= 130; radius += 1.5) {
    const count = Math.min(96, Math.ceil(TAU * radius / 2));
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count, px = x + radius * Math.cos(a), pz = z + radius * Math.sin(a);
      if (clear(px, pz)) return {x: px, z: pz};
    }
  }
  return null;
}

export function mapView(bounds, w, h, zoom = 1, center) {
  const [x0, z0, x1, z1] = bounds;
  const scale = Math.min(w / (x1 - x0), h / (z1 - z0)) * zoom;
  const cx = center?.x ?? (x0 + x1) / 2, cz = center?.z ?? (z0 + z1) / 2;
  return {
    scale,
    screen(x, z) {
      return [(x - cx) * scale + w / 2, (z - cz) * scale + h / 2];
    },
    world(x, y) {
      return {x: (x - w / 2) / scale + cx, z: (y - h / 2) / scale + cz};
    },
  };
}

function arrow(g, x, y, rotation, radius) {
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.beginPath();
  g.moveTo(0, -radius);
  g.lineTo(radius * .7, radius * .76);
  g.lineTo(0, radius * .43);
  g.lineTo(-radius * .7, radius * .76);
  g.closePath();
  g.strokeStyle = '#fffdf2';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = WINE;
  g.fill();
  g.restore();
}

function dot(g, x, y, radius, colour) {
  g.beginPath();
  g.arc(x, y, radius, 0, TAU);
  g.fillStyle = colour;
  g.fill();
  g.lineWidth = 1.7;
  g.strokeStyle = '#fff9e9';
  g.stroke();
}

function button(text, label, click) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = text;
  btn.title = label;
  btn.setAttribute('aria-label', label);
  btn.addEventListener('click', click);
  return btn;
}

export function createGuide(world, onTravel) {
  const byId = id => document.getElementById(id);
  const canvas = byId('map'), mini = byId('minimap');
  const wrap = canvas.parentElement, side = byId('landmark-list').closest('.guide-side');
  const g = canvas.getContext('2d'), mg = mini.getContext('2d');
  const data = world.data, bounds = data.bounds, [x0, z0, x1, z1] = bounds;
  const image = atlasImage(data), streets = roadLabels(data);
  const landmarks = world.landmarks;
  const placeLabels =
      (data.labels || [])
          .filter(
              label =>
                  /\b(?:River Cherwell|Christ Church Meadow|Botanic Garden|South Park|Magdalen Bridge|High Street|Oxford University Parks)\b/i
                      .test(label.n) &&
                  !landmarks.some(p => p.name === label.n));
  const initialCenter = {x: (x0 + x1) / 2, z: (z0 + z1) / 2};
  let center = {...initialCenter}, zoom = 1, fullView = null, w = 0, h = 0;
  let position = null, yaw = 0, cameraYaw = 0, waypoint = null, others = [], seen = new Set(),
      selected = landmarks[0];
  let north = false;
  try {
    north = localStorage.getItem('mcs.map.north') === '1';
  } catch { /* Preferences are optional. */
  }
  const list = byId('landmark-list'), visit = byId('visit'), progress = byId('guide-progress');
  const choices = [];
  canvas.tabIndex = 0;
  canvas.setAttribute(
      'aria-label', 'Map of Oxford. Arrow keys pan, plus and minus zoom, Enter travels to the centre.');
  const toolbar = document.createElement('div');
  toolbar.className = 'atlas-tools';
  const zoomIn = button('+', 'Zoom in', () => rescale(zoom * 1.45));
  const zoomOut = button('−', 'Zoom out', () => rescale(zoom / 1.45));
  const fit = button('Fit', 'Show the whole map', () => {
    zoom = 1;
    center = {...initialCenter};
    draw();
  });
  const orientation = button('N', 'Toggle north-up minimap', toggleNorth);
  const details = button('Landmarks', 'Show landmarks', () => showDetails(side.hidden));
  side.id = 'atlas-places';
  details.setAttribute('aria-controls', side.id);
  toolbar.append(zoomIn, zoomOut, fit, orientation, details);
  wrap.append(toolbar);
  const hint = document.createElement('div');
  hint.className = 'atlas-hint';
  hint.textContent = 'Tap to travel · Drag to pan';
  wrap.append(hint);
  const credit = document.createElement('a');
  credit.className = 'atlas-credit';
  credit.href = 'https://www.openstreetmap.org/copyright';
  credit.textContent = '© OpenStreetMap contributors';
  credit.target = '_blank';
  credit.rel = 'noopener';
  wrap.append(credit);
  const scaleBar = document.createElement('div');
  scaleBar.className = 'atlas-scale';
  wrap.append(scaleBar);
  const firstKey = wrap.querySelector('.map-key');
  if (firstKey) firstKey.hidden = true;

  function showDetails(open) {
    side.hidden = !open;
    details.setAttribute('aria-expanded', String(open));
    details.title = open ? 'Hide landmarks' : 'Show landmarks';
    details.setAttribute('aria-label', details.title);
  }
  showDetails(false);
  function compassState() {
    orientation.setAttribute('aria-pressed', String(north));
    orientation.title = north ? 'Minimap is north-up. Switch to rotating.' :
                                'Minimap rotates with the camera. Switch to north-up.';
  }
  function toggleNorth() {
    north = !north;
    compassState();
    try {
      localStorage.setItem('mcs.map.north', north ? '1' : '0');
    } catch { /* Preferences are optional. */
    }
    drawMini(position, yaw, cameraYaw, waypoint, others);
    return north;
  }
  compassState();
  function select(id) {
    const item = landmarks.find(p => p.id === id);
    if (!item) return;
    selected = item;
    syncPlaces();
    draw();
  }
  function syncPlaces() {
    if (selected) {
      byId('landmark-title').textContent = selected.name;
      byId('landmark-text').textContent = selected.description || '';
      visit.setAttribute('aria-label', 'Visit ' + selected.name);
    }
    const count = landmarks.filter(p => seen.has(p.id)).length;
    progress.textContent = `${count} of ${landmarks.length} landmarks discovered`;
    for (let i = 0; i < choices.length; i++) {
      const p = landmarks[i], btn = choices[i];
      btn.setAttribute('aria-pressed', String(p === selected));
      btn.classList.toggle('visited', seen.has(p.id));
      btn.setAttribute('aria-label', p.name + (seen.has(p.id) ? ', discovered' : ''));
    }
  }
  landmarks.forEach((p, i) => {
    const btn = button('', p.name, () => select(p.id));
    btn.className = 'landmark-option';
    const n = document.createElement('span');
    n.className = 'landmark-number';
    n.textContent = String(i + 1).padStart(2, '0');
    btn.append(n, document.createTextNode(p.name));
    list.append(btn);
    choices.push(btn);
  });
  visit.addEventListener('click', () => {
    if (selected) travel(selected.x, selected.z, selected);
  });
  function travel(x, z, place) {
    const safe = landingAt(world, x, z);
    if (!safe) {
      hint.textContent = 'Choose a point closer to open ground';
      return;
    }
    hint.textContent = 'Tap to travel · Drag to pan';
    const nearby = place || landmarks.find(p => Math.hypot(p.x - safe.x, p.z - safe.z) < 12);
    onTravel(
        {...nearby, ...safe, name: nearby?.name || world.placeAt?.(safe.x, safe.z) || 'Map destination'});
  }
  function restrict() {
    center.x = clamp(center.x, x0, x1);
    center.z = clamp(center.z, z0, z1);
  }
  function rescale(value, atX = w / 2, atY = h / 2) {
    if (!fullView) return;
    const anchor = fullView.world(atX, atY);
    zoom = clamp(value, 1, 6);
    const next = mapView(bounds, w, h, zoom, center).world(atX, atY);
    center.x += anchor.x - next.x;
    center.z += anchor.z - next.z;
    restrict();
    draw();
  }
  function draw() {
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 3 || rect.height < 3) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#d8d8cb';
    g.fillRect(0, 0, w, h);
    fullView = mapView(bounds, w, h, zoom, center);
    const {screen, scale} = fullView;
    const [left, top] = screen(x0, z0), mapWidth = (x1 - x0) * scale, mapHeight = (z1 - z0) * scale;
    g.drawImage(image, left, top, mapWidth, mapHeight);
    g.strokeStyle = '#b6b7a5';
    g.lineWidth = 1;
    g.strokeRect(left, top, mapWidth, mapHeight);
    g.save();
    g.beginPath();
    g.rect(left, top, mapWidth, mapHeight);
    g.clip();
    const boxes = [];
    function label(name, x, y, angle, font, colour, align = 'center') {
      g.font = font;
      const a = g.measureText(name).width, cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
      const halfW = (cos * a + sin * 13) / 2 + 3, halfH = (sin * a + cos * 13) / 2 + 2;
      const cx = align === 'left' ? x + a / 2 : x;
      const box = [cx - halfW, y - halfH, cx + halfW, y + halfH];
      if (box[0] < 2 || box[1] < 1 || box[2] > w - 2 || box[3] > h - 1 ||
          boxes.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]))
        return false;
      boxes.push(box);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.textAlign = align;
      g.textBaseline = 'middle';
      g.strokeStyle = '#fff9e9';
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.strokeText(name, 0, 0);
      g.fillStyle = colour;
      g.fillText(name, 0, 0);
      g.restore();
      return true;
    }
    for (const p of landmarks) {
      const [px, py] = screen(p.x, p.z);
      dot(g, px, py, 4.6, seen.has(p.id) ? '#55785a' : WINE);
      label(p.name, px + 8, py - 3, 0, '600 12px "DM Sans", sans-serif', INK, 'left');
    }
    for (const p of placeLabels) {
      const [px, py] = screen(p.x, p.z);
      label(p.n, px, py, 0, 'italic 13px Georgia, serif', '#577171');
    }
    for (const p of streets) {
      if (p.length * scale < p.name.length * 5.5 + 12) continue;
      const [px, py] = screen(p.x, p.z);
      label(p.name, px, py, p.angle, '500 10px "DM Sans", sans-serif', '#625e53');
    }
    for (const p of others) {
      const [px, py] = screen(p.x, p.z);
      dot(g, px, py, 4, '#396779');
    }
    if (waypoint) {
      const [px, py] = screen(waypoint.x, waypoint.z);
      dot(g, px, py, 7, '#d3962e');
    }
    if (position) {
      const [px, py] = screen(position.x, position.z);
      arrow(g, px, py, Math.PI - yaw, 9);
    }
    g.restore();
    if (canvas.matches(':focus-visible')) {
      g.strokeStyle = '#303c3a';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(w / 2 - 6, h / 2);
      g.lineTo(w / 2 + 6, h / 2);
      g.moveTo(w / 2, h / 2 - 6);
      g.lineTo(w / 2, h / 2 + 6);
      g.stroke();
    }
    const metres = [5, 10, 20, 50, 100, 200, 500].filter(n => n * scale < 105).at(-1) || 5;
    scaleBar.style.width = `${metres * scale}px`;
    scaleBar.textContent = metres + ' m';
    zoomOut.disabled = zoom <= 1;
    zoomIn.disabled = zoom >= 6;
  }
  function refresh(pos, heading, discovered, cam = 0, target = null, remote = []) {
    position = pos;
    yaw = heading || 0;
    cameraYaw = cam || 0;
    waypoint = target;
    others = remote || [];
    if (discovered) seen = discovered instanceof Set ? discovered : new Set(discovered);
    syncPlaces();
    draw();
  }
  function drawMini(pos, heading, cam = 0, target = null, remote = []) {
    if (!pos) return;
    position = pos;
    yaw = heading || 0;
    cameraYaw = cam || 0;
    waypoint = target;
    others = remote || [];
    const diameter = mini.clientWidth || 120, dpr = Math.min(2, window.devicePixelRatio || 1),
          size = Math.round(diameter * dpr);
    if (mini.width !== size || mini.height !== size) {
      mini.width = size;
      mini.height = size;
    }
    mg.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = diameter / 2, k = r / 115, rotation = north ? 0 : cameraYaw;
    mg.save();
    mg.beginPath();
    mg.arc(r, r, r, 0, TAU);
    mg.clip();
    mg.fillStyle = LAND;
    mg.fillRect(0, 0, diameter, diameter);
    mg.translate(r, r);
    mg.rotate(rotation);
    mg.drawImage(image, (x0 - pos.x) * k, (z0 - pos.z) * k, (x1 - x0) * k, (z1 - z0) * k);
    for (const peer of others) dot(mg, (peer.x - pos.x) * k, (peer.z - pos.z) * k, 3, '#396779');
    if (waypoint) {
      const dx = (waypoint.x - pos.x) * k, dz = (waypoint.z - pos.z) * k,
            limit = Math.min(1, (r - 9) / (Math.hypot(dx, dz) || 1));
      dot(mg, dx * limit, dz * limit, 4.5, '#d3962e');
    }
    mg.restore();
    arrow(mg, r, r, rotation + Math.PI - yaw, Math.max(7, r * .16));
    const nx = r + Math.sin(rotation) * (r - 10), ny = r - Math.cos(rotation) * (r - 10);
    mg.font = 'bold 10px "DM Sans", sans-serif';
    mg.textAlign = 'center';
    mg.textBaseline = 'middle';
    mg.lineWidth = 2.5;
    mg.strokeStyle = '#fff9e9';
    mg.strokeText('N', nx, ny);
    mg.fillStyle = INK;
    mg.fillText('N', nx, ny);
  }
  let drag = null;
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !fullView) return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, center: {...center}, moved: false};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    canvas.classList.add('dragging');
    center = {x: drag.center.x - dx / fullView.scale, z: drag.center.z - dy / fullView.scale};
    restrict();
    draw();
  });
  canvas.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const tap = !drag.moved;
    drag = null;
    canvas.classList.remove('dragging');
    if (tap) {
      const r = canvas.getBoundingClientRect(),
            p = fullView.world(event.clientX - r.left, event.clientY - r.top);
      if (p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1) travel(p.x, p.z);
    }
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const r = canvas.getBoundingClientRect();
    rescale(zoom * (event.deltaY < 0 ? 1.2 : 1 / 1.2), event.clientX - r.left, event.clientY - r.top);
  }, {passive: false});
  canvas.addEventListener('keydown', event => {
    if (!fullView) return;
    const step = 65 / fullView.scale;
    switch (event.key) {
      case 'ArrowLeft':
        center.x -= step;
        break;
      case 'ArrowRight':
        center.x += step;
        break;
      case 'ArrowUp':
        center.z -= step;
        break;
      case 'ArrowDown':
        center.z += step;
        break;
      case 'Enter':
      case ' ':
        travel(center.x, center.z);
        break;
      case '+':
      case '=':
        rescale(zoom * 1.45);
        break;
      case '-':
        rescale(zoom / 1.45);
        break;
      case 'Home':
        zoom = 1;
        center = {...initialCenter};
        break;
      default:
        return;
    }
    event.preventDefault();
    restrict();
    draw();
  });
  canvas.addEventListener('focus', draw);
  canvas.addEventListener('blur', draw);
  new ResizeObserver(draw).observe(wrap);
  syncPlaces();
  return {refresh, drawMini, select, toggleNorth};
}
