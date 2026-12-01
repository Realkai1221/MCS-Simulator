import {basemapSelection, drawGeoImage, loadAerial} from './map-aerial.js';
import {atlasBounds, extentOf, featureColours, frameFeatures, inCampus, isBuildingFeature, selectedFeatures} from './map-features.js';
import {parkingLayout,schoolParkingId} from './parking-layout.js';
import { gardenTerrace, entranceCourt, entranceBeds } from './hildas-garden-plan.js';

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

function atlasImage(data, bounds, features) {
  const [x0, z0, x1, z1] = bounds;
  const parcels = data.zones.filter(zone => zone.campus);
  const courts = new Set(features.flatMap(f => f.courtIds || []));
  const drawFeature = feature => {
    const {fill, line} = featureColours[feature.kind];
    for (const rings of feature.polygons)
      polygon(g, rings, fill, line, isBuildingFeature(feature) ? .85 : 1.6);
  };
  const scale = Math.min(2.5, 2560 / Math.max(x1 - x0, z1 - z0));
  const image = document.createElement('canvas');
  image.width = Math.ceil((x1 - x0) * scale);
  image.height = Math.ceil((z1 - z0) * scale);
  const g = image.getContext('2d');
  g.fillStyle = LAND;
  g.fillRect(0, 0, image.width, image.height);
  g.setTransform(scale, 0, 0, scale, -x0 * scale, -z0 * scale);
  g.lineJoin = g.lineCap = 'round';
  const hasCollege=data.zones.some(zone=>zone.college);
  if (hasCollege) polygon(g,[gardenTerrace.flat()],'#ded4c2',null);
  for (const area of data.areas) polygon(g, area.r, AREAS[area.k] || LAND, area.k === 4 ? '#89b3bd' : null);
  if (hasCollege) {
    polygon(g,[entranceCourt.flat()],'#ded4c2',null);
    for (const bed of entranceBeds) polygon(g,[bed.flat()],'#a0b297',null);
  }
  g.setLineDash([3, 2]);
  for (const zone of parcels) polygon(g, [zone.r], 'rgba(160,77,99,.085)', 'rgba(126,65,84,.52)', .9);
  for (const zone of data.zones.filter(z=>z.college)) polygon(g, [zone.r], 'rgba(65,132,128,.07)', 'rgba(48,104,104,.55)', .9);
  g.setLineDash([]);
  for (const f of features)
    if (!isBuildingFeature(f)) drawFeature(f);
  if (data.areas.some(a=>a.id===schoolParkingId)) {
    g.strokeStyle='#e8eef1';
    g.lineWidth=.32;
    g.beginPath();
    for (const [a,b] of parkingLayout.lines) { g.moveTo(...a); g.lineTo(...b); }
    g.stroke();
  }
  for (const area of data.areas) {
    if (courts.has(area.id)) polygon(g, area.r, '#dfac57', '#fff1c8', .72);
  }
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
  for (const b of data.buildings) {
    const school = inCampus(b, parcels);
    polygon(g, b.r, school ? '#d59da8' : '#d0bba4', school ? '#a7697b' : '#b7a28f');
  }
  for (const f of features)
    if (isBuildingFeature(f)) drawFeature(f);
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
  if (x < minX || x > maxX || z < minZ || z > maxZ) return null;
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

export function createGuide(world, onTravel, onExplore3D) {
  const byId = id => document.getElementById(id);
  const canvas = byId('map'), mini = byId('minimap');
  const wrap = canvas.parentElement, side = byId('landmark-list').closest('.guide-side');
  const g = canvas.getContext('2d'), mg = mini.getContext('2d');
  const data = world.data, features = world.map?.features ?? data.mapFeatures ?? [];
  const bounds = atlasBounds(data.bounds, features), [x0, z0, x1, z1] = bounds;
  const image = atlasImage(data, bounds, features), streets = roadLabels(data);
  let aerial = null;
  const parcels = data.zones.filter(z => z.campus);
  const courtIds = new Set(features.flatMap(f => f.courtIds || []));
  const courts = data.areas.filter(area => courtIds.has(area.id));
  let focus = [], buildingMenu, firstOpen = true;
  const categoryButtons = new Map();
  const landmarks = world.landmarks;
  const venues = new Map(landmarks.filter(p => p.arrival).map(p => [p.id,p]));
  let arrivalTargets = [];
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
    resetView();
    draw();
  });
  const orientation = button('N', 'Toggle north-up minimap', toggleNorth);
  const details = button('Landmarks', 'Show landmarks', () => showDetails(list.hidden));
  side.id = 'atlas-places';
  details.setAttribute('aria-controls', list.id);
  toolbar.append(zoomIn, zoomOut, fit, orientation, details);
  wrap.append(toolbar);
  if (features.length) {
    const section = byId('guide-section');
    const bar = document.createElement('div');
    bar.className = 'atlas-highlights';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Highlighted campus places');
    const schoolSite = button(
        'School site', 'Zoom to the school buildings, garden, playground and courts',
        () => focusPlaces('school-site'));
    schoolSite.className = 'atlas-feature-key atlas-site-view';
    schoolSite.setAttribute('aria-pressed', 'false');
    categoryButtons.set('school-site', schoolSite);
    bar.append(schoolSite);
    const school = document.createElement('label');
    school.className = 'atlas-feature-key key-school';
    buildingMenu = document.createElement('select');
    buildingMenu.setAttribute('aria-label', 'Find a building on the map');
    buildingMenu.add(new Option('Buildings', ''));
    for (const [kind,name,all] of [['school','Magdalen College School','All school buildings'],['college','St Hilda’s College','All St Hilda’s buildings']]) {
      const group = document.createElement('optgroup');
      group.label = name;
      group.append(new Option(all, kind));
      for (const f of features.filter(f=>f.kind===kind).sort((a,b)=>a.name.localeCompare(b.name))) {
        group.append(new Option(f.name, f.id));
      }
      buildingMenu.append(group);
    }
    buildingMenu.addEventListener('change', () => {
      if (buildingMenu.value) focusPlaces(buildingMenu.value);
      else { resetView(); draw(); }
    });
    school.append(buildingMenu);
    bar.append(school);
    for (const f of features.filter(f => !isBuildingFeature(f))) {
      const b = button(f.name, 'Show ' + f.name + ' on the map', () => focusPlaces(f.id));
      b.className = 'atlas-feature-key key-' + f.kind;
      b.setAttribute('aria-pressed', 'false');
      categoryButtons.set(f.id, b);
      bar.append(b);
    }
    section.insertBefore(bar, wrap.parentElement);
    section.classList.add('has-features');
  }
  const hint = document.createElement('div');
  hint.className = 'atlas-hint';
  hint.setAttribute('role', 'status');
  hint.textContent = 'Tap to travel · Drag to pan';
  wrap.append(hint);
  function link(text, url) {
    const a = document.createElement('a');
    a.textContent = text;
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  const credit = document.createElement('div');
  credit.className = 'atlas-credit';
  credit.append(link('© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'));
  const photoCredit = document.createElement('div');
  photoCredit.className = 'atlas-photo-credit';
  credit.append(photoCredit);
  wrap.append(credit);
  const miniCredit = document.createElement('span');
  miniCredit.className = 'atlas-mini-credit';
  miniCredit.hidden = true;
  mini.closest('.mm-wrap').append(miniCredit);
  const modes = document.createElement('div');
  modes.className = 'atlas-modes';
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Map background');
  const drawnMap = button('Map', 'Illustrated map', () => chooseBasemap('map'));
  const aerialMap = button('Aerial', 'Aerial photograph', () => chooseBasemap('aerial'));
  drawnMap.setAttribute('aria-pressed', 'true');
  aerialMap.setAttribute('aria-pressed', 'false');
  modes.append(drawnMap, aerialMap);
  const closeButton = byId('panel').querySelector('.panel-head .close');
  closeButton.before(modes);
  if (typeof onExplore3D === 'function') {
    const explore = button('3D view', '3D view', () => onExplore3D({...center}));
    explore.className = 'atlas-explore';
    explore.title = 'Explore this map area in 3D';
    closeButton.before(explore);
  }
  const chooseBasemap = basemapSelection(loadAerial, (state, loaded) => {
    aerial = loaded;
    drawnMap.setAttribute('aria-pressed', String(!aerial));
    aerialMap.setAttribute('aria-pressed', String(!!aerial));
    aerialMap.setAttribute('aria-busy', String(state === 'loading'));
    hint.textContent = state === 'loading' ? 'Loading aerial photograph…' :
        state === 'error'                  ? 'The aerial photograph could not load. Select Aerial to retry.' :
                                             'Tap to travel · Drag to pan';
    photoCredit.replaceChildren();
    miniCredit.replaceChildren();
    miniCredit.hidden = !aerial;
    if (aerial) {
      const m = aerial.metadata;
      const date = new Date(m.captureDate + 'T12:00:00Z')
                       .toLocaleDateString(
                           'en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
      const source = link('Aerial photograph · ' + date, m.sourceUrl);
      if (m.surveyNote) source.title = m.surveyNote;
      photoCredit.append(
          source, ' · ', link(m.licence, m.licenceUrl),
          document.createElement('br'), m.attribution);
      const small = link('Aerial © EA · ' + date.slice(-4), m.sourceUrl);
      small.title = m.attribution + ' ' + m.licence;
      miniCredit.append(small);
    }
    draw();
    if (position) drawMini(position, yaw, cameraYaw, waypoint, others);
  });
  const scaleBar = document.createElement('div');
  scaleBar.className = 'atlas-scale';
  wrap.append(scaleBar);
  const firstKey = wrap.querySelector('.map-key');
  if (firstKey) firstKey.hidden = true;

  function showDetails(open, preview = false) {
    list.hidden = !open;
    side.hidden = !open && !preview;
    wrap.parentElement.classList.toggle('venue-preview', !open && preview);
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
  function resetView() {
    zoom = 1;
    center = {...initialCenter};
    focus = [];
    if (buildingMenu) {
      buildingMenu.value = '';
      buildingMenu.parentElement.classList.remove('key-college');
    }
    for (const btn of categoryButtons.values()) btn.setAttribute('aria-pressed', 'false');
    if (list.hidden) showDetails(false);
  }
  function focusPlaces(id, keepList = false) {
    focus = selectedFeatures(features, id);
    if (!focus.length || !fullView) return;
    const venue = venues.get(id);
    if (venue) {
      selected = venue;
      syncPlaces();
    }
    showDetails(keepList, !!venue);
    for (const [key, btn] of categoryButtons) btn.setAttribute('aria-pressed', String(key === id));
    buildingMenu.value = focus.every(isBuildingFeature) ? id : '';
    buildingMenu.parentElement.classList.toggle('key-college', focus.every(f=>f.kind==='college'));
    frame(focus);
    draw();
  }
  function frame(items) {
    const view = frameFeatures(bounds, items, canvas.clientWidth, canvas.clientHeight);
    if (!view) return;
    ({zoom, center} = view);
    restrict();
  }
  function select(id) {
    const item = landmarks.find(p => p.id === id);
    if (!item) return;
    selected = item;
    if (venues.has(id) && fullView && features.some(f=>f.id===id)) {
      focusPlaces(id, true);
      return;
    }
    if (focus.length === 1 && venues.has(focus[0].id)) resetView();
    syncPlaces();
    draw();
  }
  function syncPlaces() {
    if (selected) {
      byId('landmark-title').textContent = selected.name;
      const text = [selected.description, selected.arrival];
      const feature = venues.has(selected.id) && features.find(f => f.id === selected.id);
      if (feature) {
        const extent = extentOf([feature]);
        if (extent && extent.some((v,i) => i < 2 ? v < data.bounds[i] : v > data.bounds[i])) {
          text.push('Part of the mapped ground extends beyond the playable area.');
        }
      }
      byId('landmark-text').textContent = text.filter(Boolean).join(' ');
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
    const [west, north, east, south] = data.bounds;
    if (x < west || x > east || z < north || z > south) {
      hint.textContent = 'Outside the playable area';
      return;
    }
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
  function focusAt(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    center = {x, z};
    restrict();
    firstOpen = false;
    draw();
  }
  function rescale(value, atX = w / 2, atY = h / 2) {
    if (!fullView) return;
    const anchor = fullView.world(atX, atY);
    zoom = clamp(value, 1, 9);
    const next = mapView(bounds, w, h, zoom, center).world(atX, atY);
    center.x += anchor.x - next.x;
    center.z += anchor.z - next.z;
    restrict();
    draw();
  }
  function paintBasemap(context, left, top, scale) {
    context.save();
    context.translate(left, top);
    context.scale(scale, scale);
    context.translate(-x0, -z0);
    drawGeoImage(context, image, bounds);
    if (aerial) {
      const [west, north, east, south] = aerial.metadata.bounds;
      context.beginPath();
      context.rect(west, north, east - west, south - north);
      context.clip();
      drawGeoImage(context, aerial.image, aerial.metadata.bounds);
      // Leave the ground photograph visible through each highlighted footprint.
      context.lineJoin = 'round';
      context.setLineDash([3, 3]);
      for (const parcel of parcels)
        polygon(context, [parcel.r], 'rgba(139,56,78,.05)', '#e7bccb', Math.max(.7, 1 / scale));
      for (const parcel of data.zones.filter(z=>z.college))
        polygon(context, [parcel.r], 'rgba(52,119,117,.05)', '#9de0dd', Math.max(.7, 1 / scale));
      context.setLineDash([]);
      for (const f of features) {
        const {photoFill, photoLine} = featureColours[f.kind];
        for (const rings of f.polygons)
          polygon(context, rings, photoFill, photoLine, Math.max(1, 1.4 / scale));
      }
      for (const area of courts)
        polygon(context, area.r, 'transparent', '#ffe09d', Math.max(.45, .6 / scale));
    }
    context.restore();
  }
  function draw() {
    const rect = wrap.getBoundingClientRect();
    if (rect.width < 3 || rect.height < 3) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    if (firstOpen) {
      frame(features);
      firstOpen = false;
    }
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
    paintBasemap(g, left, top, scale);
    g.strokeStyle = '#b6b7a5';
    g.lineWidth = 1;
    g.strokeRect(left, top, mapWidth, mapHeight);
    g.save();
    g.beginPath();
    g.rect(left, top, mapWidth, mapHeight);
    g.clip();
    const boxes = [];
    arrivalTargets = [];
    function label(name, x, y, angle, font, colour, align = 'center', venue = null) {
      g.font = font;
      const a = g.measureText(name).width, cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
      const halfW = (cos * a + sin * 13) / 2 + 3, halfH = (sin * a + cos * 13) / 2 + 2;
      const cx = align === 'left' ? x + a / 2 : align === 'right' ? x - a / 2 : x;
      const box = [cx - halfW, y - halfH, cx + halfW, y + halfH];
      if (box[0] < 2 || box[1] < 1 || box[2] > w - 2 || box[3] > h - 1 ||
          boxes.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]))
        return false;
      boxes.push(box);
      if (venue) arrivalTargets.push({box,venue});
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.textAlign = align;
      g.textBaseline = 'middle';
      g.strokeStyle = '#fff9e9';
      g.lineWidth = aerial ? 4 : 3;
      g.lineJoin = 'round';
      g.strokeText(name, 0, 0);
      g.fillStyle = colour;
      g.fillText(name, 0, 0);
      g.restore();
      return true;
    }
    // A wider locator map can show a full footprint beyond the walkable district.
    const [playWest, playNorth, playEast, playSouth] = data.bounds;
    const [playLeft, playTop] = screen(playWest, playNorth);
    const [playRight, playBottom] = screen(playEast, playSouth);
    if (bounds.some((value, i) => value !== data.bounds[i])) {
      g.save();
      g.fillStyle = 'rgba(244,241,226,.32)';
      g.beginPath();
      g.rect(left, top, mapWidth, mapHeight);
      g.rect(playLeft, playTop, playRight - playLeft, playBottom - playTop);
      g.fill('evenodd');
      g.setLineDash([5, 4]);
      g.lineWidth = 1.2;
      g.strokeStyle = '#637065';
      g.strokeRect(playLeft, playTop, playRight - playLeft, playBottom - playTop);
      g.restore();
      if (playBottom > 0 && playBottom < h - 8) {
        label(
            'Playable area boundary', Math.max(90, Math.min(w / 2, playRight - 82)), playBottom - 9, 0,
            '500 10px "DM Sans", sans-serif', '#566052');
      }
    }
    if (focus.length) {
      g.save();
      g.translate(left, top);
      g.scale(scale, scale);
      g.translate(-x0, -z0);
      for (const feature of focus)
        for (const rings of feature.polygons) {
          polygon(g, rings, 'transparent', '#fff9e8', 4.8 / scale);
          polygon(g, rings, 'transparent', featureColours[feature.kind].line, 2.5 / scale);
        }
      g.restore();
    }
    const focusedIds = new Set(focus.map(f => f.id));
    const priority = [
      ...focus, ...features.filter(f => !focusedIds.has(f.id) && !isBuildingFeature(f)),
      ...features.filter(f => !focusedIds.has(f.id) && isBuildingFeature(f))
    ];
    for (const f of priority) {
      const [px, py] = screen(f.x, f.z);
      if (px < -30 || py < -30 || px > w + 30 || py > h + 30) continue;
      const ink = featureColours[f.kind].ink;
      const positions = [
        [0, -8, 'center'], [8, 0, 'left'], [-8, 0, 'right'], [8, -16, 'left'], [-8, 16, 'right'],
        [8, 24, 'left'], [-8, -24, 'right'], [0, -37, 'center'], [0, 37, 'center']
      ];
      for (const [dx, dy, align] of positions) {
        if (!label(f.name, px + dx, py + dy, 0, '650 12px "DM Sans", sans-serif', ink, align, venues.get(f.id))) continue;
        if (Math.abs(dy) > 12) {
          g.strokeStyle = ink;
          g.lineWidth = .8;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + dx, py + dy - Math.sign(dy) * 6);
          g.stroke();
        }
        break;
      }
    }
    for (const p of landmarks) {
      const [px, py] = screen(p.x, p.z);
      dot(g, px, py, 4.6, seen.has(p.id) ? '#55785a' : WINE);
      if (p.arrival) {
        arrivalTargets.unshift({box:[px-8,py-8,px+8,py+8],venue:p});
        if (focusedIds.has(p.id)) label('Arrival', px + 9, py, 0, '600 11px "DM Sans", sans-serif', WINE, 'left', p);
      }
      if (features.some(f => f.name === p.name)) continue;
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
    zoomIn.disabled = zoom >= 9;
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
    paintBasemap(mg, (x0 - pos.x) * k, (z0 - pos.z) * k, k);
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
      const r = canvas.getBoundingClientRect(), x = event.clientX - r.left, y = event.clientY - r.top;
      const p = fullView.world(x, y);
      const hit = arrivalTargets.find(({box}) => x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3]);
      const [west,north,east,south] = data.bounds;
      if (hit && p.x >= west && p.x <= east && p.z >= north && p.z <= south) travel(hit.venue.x, hit.venue.z, hit.venue);
      else if (p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1) travel(p.x, p.z);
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
        resetView();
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
  function setAerial(enabled) {
    return chooseBasemap(enabled ? 'aerial' : 'map');
  }
  return {refresh, drawMini, select, toggleNorth, setAerial, focusAt};
}
