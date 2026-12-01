import {Matrix4, Vector4} from 'three';
import {centerOfRecord} from './world-data.js';
import {inCampus, isBuildingFeature} from './map-features.js';
import {streetPlaces} from './street-places.js';

const overviewStops = new Set(['school-house', 'school-field', 'white-bridges', 'christ-church-sports-ground', 'milham-ford']);

export function aerialLabelAnchors(world) {
  const buildings = world.data.buildings;
  const byId = new Map(buildings.map(b => [b.id,b]));
  const byName = new Map(buildings.filter(b=>b.n).map(b=>[b.n,b]));
  const features = new Map((world.data.mapFeatures || []).map(f=>[f.id,f]));
  const parcels = (world.data.zones || []).filter(z=>z.campus);
  const places = new Map();

  function add(name, pos, building, priority) {
    if (!name || places.has(name)) return;
    // A school and its historic building can share an outline. In that case
    // the feature label belongs over its wing, while the building keeps its own.
    const {x,z} = building && !pos?.osmIds?.includes(building.id) ? centerOfRecord(building) : pos;
    const ground = building ? (world.terrain?.height(x,z) ?? world.heightAt(x,z)) : world.heightAt(x,z);
    const y = ground + (building?.h || 0) + (building ? 1.8 : 1);
    places.set(name,{name, point:new Vector4(x,y,z,1), priority});
  }

  // This unnamed OSM building has its own field-side arrival. Anchor the
  // pavilion name to the roof even when a player starts out on the grass.
  const pavilion = byId.get('w130879257');
  if (pavilion) add('Christ Church Sports Pavilion',null,pavilion,2);

  // Stops keep their guide names. For sports grounds and buildings, label the
  // mapped feature itself; walking arrivals may be some distance from its centre.
  for (const stop of world.landmarks) {
    const feature = features.get(stop.id);
    const streetBuilding=byId.get(streetPlaces.find(p=>p.id===stop.id)?.footprint);
    const building = streetBuilding || feature?.osmIds?.map(id=>byId.get(id)).find(Boolean) || byName.get(stop.name);
    add(stop.name,feature || stop,building,overviewStops.has(stop.id) ? 0 : 1);
  }
  for (const feature of features.values()) {
    if (!isBuildingFeature(feature)) continue;
    add(feature.name,feature,feature.osmIds?.map(id=>byId.get(id)).find(Boolean),2);
  }
  for (const building of byName.values()) {
    if (!places.has(building.n) && inCampus(building,parcels)) add(building.n,null,building,2);
  }
  return [...places.values()];
}

export function createAerialLabels(world, container) {
  const projection = new Matrix4(), clip = new Vector4();
  const controls = [...container.parentElement.querySelectorAll('.flight-location, .flight-back, .flight-toolbar, #flight-help, .credit, .flight-reticle')];
  const places = aerialLabelAnchors(world).map(place => {
    const element = document.createElement('span');
    element.className = 'flight-label';
    element.textContent = place.name;
    element.style.visibility = 'hidden';
    container.append(element);
    return {...place, element, width:0, height:0, left:0, top:0, prevLeft:null, prevTop:null, shown:false, score:0};
  });
  let visible = true, dirty = true, oldWidth = 0, oldHeight = 0;
  let reserved = [];
  // Measure fixed text and controls only on layout changes, never for each camera move.
  const observer = new ResizeObserver(() => { dirty=true; });
  for (const control of controls) observer.observe(control);
  document.fonts?.ready.then(()=>{ dirty=true; });

  function setVisible(value) {
    visible = !!value;
    container.hidden = !visible;
    if (visible) dirty=true;
  }

  function update(camera,width,height) {
    if (!visible || width<=0 || height<=0) return;
    if (dirty || width!==oldWidth || height!==oldHeight) {
      const origin=container.getBoundingClientRect();
      if (!origin.width || !origin.height) return;
      oldWidth=width; oldHeight=height; dirty=false;
      reserved = controls.map(el=>el.getBoundingClientRect()).filter(r=>r.width && r.height).map(r=>[
        r.left-origin.left, r.top-origin.top, r.right-origin.left, r.bottom-origin.top,
      ]);
      for (const place of places) {
        place.width=place.element.offsetWidth;
        place.height=place.element.offsetHeight;
      }
    }
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const candidates=[];
    for (const place of places) {
      clip.copy(place.point).applyMatrix4(projection);
      if (clip.w<=0 || Math.abs(clip.x)>clip.w || Math.abs(clip.y)>clip.w || Math.abs(clip.z)>clip.w) continue;
      const pxPerMetre=height*camera.projectionMatrix.elements[5]/(2*clip.w);
      if (place.priority===2 && pxPerMetre<.75) continue;
      const nx=clip.x/clip.w, ny=clip.y/clip.w;
      const left=Math.round((nx+1)*width/2-place.width/2);
      const top=Math.round((1-ny)*height/2-place.height-8);
      if (left<6 || left+place.width>width-6 || top<6 || top+place.height>height-6) continue;
      place.left=left; place.top=top;
      // At street scale a nearby roof can win. Zoomed out, campus stops win.
      place.score=nx*nx+ny*ny+place.priority*Math.min(2.5,1.2/pxPerMetre);
      candidates.push(place);
    }
    candidates.sort((a,b)=>a.score-b.score);
    const occupied=reserved.slice(), accepted=new Set();
    const limit=Math.min(12,Math.max(3,Math.floor(width*height/52000)));
    for (const place of candidates) {
      const {left,top}=place, right=left+place.width, bottom=top+place.height;
      if (occupied.some(r=>left<r[2]+4 && right>r[0]-4 && top<r[3]+4 && bottom>r[1]-4)) continue;
      accepted.add(place);
      occupied.push([left,top,right,bottom]);
      if (left!==place.prevLeft || top!==place.prevTop) {
        place.element.style.transform='translate('+left+'px, '+top+'px)';
        place.prevLeft=left; place.prevTop=top;
      }
      if (accepted.size===limit) break;
    }
    for (const place of places) {
      const show=accepted.has(place);
      if (place.shown===show) continue;
      place.shown=show;
      place.element.style.visibility=place.shown ? 'visible' : 'hidden';
    }
  }
  return {update,setVisible};
}
