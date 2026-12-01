// The field guide and the minimap share a north-up drawing of the playable world.
const PAPER = '#dce0cb';
const INK = '#28433b';
const RUST = '#a3452b';

function line(g, points) {
  g.beginPath();
  points.forEach(([x, z], i) => i === 0 ? g.moveTo(x, z) : g.lineTo(x, z));
}

function treeSymbol(g, x, z, i) {
  const radius = 1.35 + (i % 5) * 0.17;
  g.fillStyle = ['#bac8a5', '#c3cdae', '#b2c29e'][i % 3];
  g.strokeStyle = '#a8b895';
  g.lineWidth = 0.27;
  g.beginPath();
  g.ellipse(x, z, radius, radius * 1.08, i * 0.91, 0, Math.PI * 2);
  g.fill();
  g.stroke();
}

function footprint(g, b) {
  g.fillStyle = '#c5967c';
  g.strokeStyle = '#946f59';
  g.lineWidth = 0.6;
  if (b.radius) {
    const points = Array.from({length: 6}, (_, i) => {
      const angle = Math.PI / 2 + i * Math.PI / 3;
      return [b.x + b.radius * Math.cos(angle), b.z + b.radius * Math.sin(angle)];
    });
    line(g, points);
    g.closePath();
    g.fill();
    g.stroke();
    for (const [x, z] of points) {
      line(g, [[x, z], [b.x, b.z]]);
      g.stroke();
    }
  } else {
    const x = b.x - b.w / 2, z = b.z - b.d / 2;
    g.fillRect(x, z, b.w, b.d);
    g.strokeRect(x, z, b.w, b.d);
    const alongX = b.w > b.d;
    const hip = Math.min(b.w, b.d) * 0.43;
    const a = alongX ? [x + hip, b.z] : [b.x, z + hip];
    const end = alongX ? [x + b.w - hip, b.z] : [b.x, z + b.d - hip];
    const corners = [[x, z], [x + b.w, z], [x + b.w, z + b.d], [x, z + b.d]];
    g.strokeStyle = '#aa8067';
    line(g, [a, end]);
    g.stroke();
    corners.forEach((point, i) => {
      const tip = (alongX ? (i === 0 || i === 3) : i < 2) ? a : end;
      line(g, [point, tip]);
      g.stroke();
    });
  }
}

function makeBase(world, width, height, view) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  const g = image.getContext('2d');
  const map = world.map;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, width, height);
  g.setTransform(view.scale, 0, 0, view.scale, view.left, view.top);
  // A faint graticule ties the drawing to the scale bar.
  g.lineWidth = 0.25;
  g.strokeStyle = '#cdd3bc';
  for (let x = -200; x <= 200; x += 20) {
    line(g, [[x, -200], [x, 200]]);
    g.stroke();
  }
  for (let z = -200; z <= 200; z += 20) {
    line(g, [[-200, z], [200, z]]);
    g.stroke();
  }
  const field = map.field;
  g.save();
  g.beginPath();
  g.ellipse(field.x, field.z, field.rx, field.rz, 0, 0, Math.PI * 2);
  g.fillStyle = '#c0d0a8';
  g.fill();
  g.clip();
  g.fillStyle = '#b9caa2';
  for (let x = field.x - field.rx; x < field.x + field.rx; x += 8) {
    g.fillRect(x, field.z - field.rz, 4, field.rz * 2);
  }
  g.restore();
  g.fillStyle = '#d7cda5';
  g.fillRect(field.x - 2.4, field.z - 10, 4.8, 20);
  g.strokeStyle = '#edebd6';
  g.lineWidth = 0.48;
  g.beginPath();
  g.ellipse(field.x, field.z, field.rx - 1, field.rz - 1, 0, 0, Math.PI * 2);
  g.stroke();

  const river = map.river;
  // Extend the illustrated river across the margins of the sheet.
  const channel = [[river[0][0] - 80, river[0][1]], ...river, [river.at(-1)[0] + 80, river.at(-1)[1]]];
  g.lineJoin = g.lineCap = 'round';
  line(g, channel);
  g.strokeStyle = '#b0c09e';
  g.lineWidth = map.riverWidth + 3.7;
  g.stroke();
  g.strokeStyle = '#79a8ab';
  g.lineWidth = map.riverWidth + 0.65;
  g.stroke();
  g.strokeStyle = '#a3c6c5';
  g.lineWidth = map.riverWidth;
  g.stroke();
  g.strokeStyle = '#bed6ce';
  g.lineWidth = 0.4;
  g.setLineDash([3, 5, 7, 11]);
  for (const offset of [-2.3, 2.1]) {
    line(g, channel.map(([x, z]) => [x, z + offset + Math.sin(x * 0.08)]));
    g.stroke();
  }
  g.setLineDash([]);
  for (const path of map.paths) {
    line(g, path.points);
    g.strokeStyle = '#bbc0a8';
    g.lineWidth = path.width + 0.9;
    g.stroke();
    g.strokeStyle = '#f1e9d0';
    g.lineWidth = path.width;
    g.stroke();
  }
  for (const b of map.bridges) {
    g.fillStyle = '#f8efdc';
    g.fillRect(b.x - b.width / 2, b.z - b.length / 2, b.width, b.length);
    g.strokeStyle = '#8a8d7b';
    g.lineWidth = 0.65;
    for (const x of [b.x - b.width / 2, b.x + b.width / 2]) {
      line(g, [[x, b.z - b.length / 2], [x, b.z + b.length / 2]]);
      g.stroke();
    }
  }
  (map.trees || []).forEach((tree, i) => {
    const [x, z] = Array.isArray(tree) ? tree : [tree.x, tree.z];
    treeSymbol(g, x, z, i);
  });
  map.buildings.forEach(b => footprint(g, b));
  return image;
}

function medallion(g, x, y, number, selected, visited) {
  const r = selected ? 12.5 : 10;
  g.save();
  g.translate(x, y);
  if (selected) {
    g.beginPath();
    g.arc(0, 0, r + 3.3, 0, Math.PI * 2);
    g.strokeStyle = RUST;
    g.lineWidth = 1.2;
    g.stroke();
  }
  g.fillStyle = selected ? RUST : (visited ? INK : '#f7efdc');
  g.strokeStyle = selected || visited ? '#f6efd9' : INK;
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = visited || selected ? '#fff7e8' : INK;
  g.font = 'bold 12px "DM Sans", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(number), 0, 0.6);
  g.restore();
}

function playerArrow(g, x, y, yaw, radius) {
  g.save();
  g.translate(x, y);
  // The avatar faces +Z (down the sheet) at yaw zero.
  g.rotate(-yaw);
  g.shadowColor = '#28433b5c';
  g.shadowBlur = 3;
  line(g, [[0, radius], [-radius * 0.66, -radius * 0.7], [0, -radius * 0.39], [radius * 0.66, -radius * 0.7]]);
  g.closePath();
  g.lineWidth = 2.2;
  g.strokeStyle = '#fff8e5';
  g.stroke();
  g.fillStyle = RUST;
  g.fill();
  g.restore();
}

function margins(g, w, h, scale) {
  g.save();
  g.translate(w - 35, 38);
  g.textAlign = 'center';
  g.font = 'bold 11px "DM Sans", sans-serif';
  g.fillStyle = INK;
  g.fillText('N', 0, 0);
  line(g, [[0, 6], [5, 21], [0, 17], [-5, 21]]);
  g.closePath();
  g.fill();
  g.restore();
  g.save();
  const length = 20 * scale;
  g.translate(w - length - 25, h - 25);
  g.strokeStyle = INK;
  g.fillStyle = INK;
  g.lineWidth = 1;
  line(g, [[0, -3], [0, 0], [length, 0], [length, -3]]);
  g.stroke();
  g.textAlign = 'center';
  g.font = '10px "DM Sans", sans-serif';
  g.fillText('20 m', length / 2, -6);
  g.restore();
}

export function createGuide(world, onVisit) {
  const byId = id => document.getElementById(id);
  const canvas = byId('map'), mini = byId('minimap');
  const g = canvas.getContext('2d'), mg = mini.getContext('2d');
  const {width, height} = canvas;
  const {minX, maxX, minZ, maxZ} = world.bounds;
  const scale = Math.min((width - 54) / (maxX - minX), (height - 60) / (maxZ - minZ));
  const left = (width - (maxX - minX) * scale) / 2 - minX * scale;
  const top = (height - (maxZ - minZ) * scale) / 2 - minZ * scale;
  const landmarks = world.landmarks;
  const markers = landmarks.map((place, i) => ({
    place, number: i + 1, x: left + place.x * scale, y: top + place.z * scale,
  }));
  const base = makeBase(world, width, height, {scale, left, top});
  const list = byId('landmark-list'), title = byId('landmark-title');
  const description = byId('landmark-text'), visit = byId('visit'), progress = byId('guide-progress');
  let selected = markers[0];
  let visited = new Set();
  let lastPosition = null, lastYaw = 0;
  const buttons = markers.map(marker => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'landmark-option';
    const number = document.createElement('span');
    number.className = 'landmark-number';
    number.textContent = String(marker.number).padStart(2, '0');
    number.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.textContent = marker.place.name;
    button.append(number, name);
    button.addEventListener('click', () => select(marker.place.id));
    list.append(button);
    return button;
  });

  function drawMap() {
    g.drawImage(base, 0, 0);
    // The river name follows an uninterrupted reach east of the footbridges.
    const labelX = minX + (maxX - minX) * 0.81;
    const reach = world.map.river.reduce((a, b) => Math.abs(a[0] - labelX) < Math.abs(b[0] - labelX) ? a : b);
    g.save();
    g.translate(left + reach[0] * scale, top + reach[1] * scale);
    g.rotate(0.025);
    g.fillStyle = '#48767b';
    g.font = 'italic 13px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('River Cherwell', 0, 4);
    g.restore();
    for (const m of markers) {
      if (m !== selected) medallion(g, m.x, m.y, m.number, false, visited.has(m.place.id));
    }
    medallion(g, selected.x, selected.y, selected.number, true, visited.has(selected.place.id));
    if (lastPosition) playerArrow(g, left + lastPosition.x * scale, top + lastPosition.z * scale, lastYaw, 9);
    margins(g, width, height, scale);
  }
  function syncList() {
    title.textContent = selected.place.name;
    description.textContent = selected.place.description;
    visit.setAttribute('aria-label', 'Visit ' + selected.place.name);
    const discoveredCount = markers.filter(m => visited.has(m.place.id)).length;
    progress.textContent = discoveredCount + ' of ' + markers.length + ' landmarks discovered';
    buttons.forEach((button, i) => {
      const m = markers[i], active = m === selected;
      button.classList.toggle('active', active);
      button.classList.toggle('visited', visited.has(m.place.id));
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', m.number + '. ' + m.place.name + (visited.has(m.place.id) ? ', discovered' : ''));
    });
  }
  function select(id) {
    const marker = markers.find(m => m.place.id === id);
    if (!marker) return;
    selected = marker;
    syncList();
    drawMap();
  }
  visit.addEventListener('click', () => onVisit(selected.place));
  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    // Hit areas stay at least 44 CSS pixels in diameter on a scaled-down map.
    const kx = rect.width / width, ky = rect.height / height;
    const mx = event.clientX - rect.left, my = event.clientY - rect.top;
    let nearest = null, distance = 22;
    for (const marker of markers) {
      const d = Math.hypot(marker.x * kx - mx, marker.y * ky - my);
      if (d < distance) { nearest = marker; distance = d; }
    }
    if (nearest) select(nearest.place.id);
  });
  function refresh(position, yaw, discovered) {
    lastPosition = position;
    lastYaw = Number.isFinite(yaw) ? yaw : 0;
    if (discovered) visited = discovered instanceof Set ? discovered : new Set(discovered);
    syncList();
    drawMap();
  }
  function drawMini(position, yaw) {
    if (!position) return;
    const w = mini.width, h = mini.height;
    const centerX = left + position.x * scale, centerY = top + position.z * scale;
    const region = 70 * scale, zoom = w / region;
    mg.fillStyle = PAPER;
    mg.fillRect(0, 0, w, h);
    mg.drawImage(base, w / 2 - centerX * zoom, h / 2 - centerY * zoom, width * zoom, height * zoom);
    mg.fillStyle = INK;
    for (const marker of markers) {
      const x = w / 2 + (marker.x - centerX) * zoom, y = h / 2 + (marker.y - centerY) * zoom;
      if (x < 0 || y < 0 || x > w || y > h || Math.hypot(x - w / 2, y - h / 2) < 9) continue;
      mg.beginPath();
      mg.arc(x, y, 3.2, 0, Math.PI * 2);
      mg.fill();
    }
    playerArrow(mg, w / 2, h / 2, Number.isFinite(yaw) ? yaw : 0, 13);
  }
  refresh(null, 0, []);
  return {refresh, drawMini, select};
}
