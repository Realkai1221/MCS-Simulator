// Oxford's exterior landscape, projected in metres with north at negative Z.
import * as THREE from 'three';
import { CAPE_ID, drawCapeOfGoodHope } from './cape-of-good-hope.js';
import { COWLEY_COTTAGES_ID, drawCowleyCottages, drawCowleyCottageFrontage } from './cowley-cottages.js';
import { COWLEY_PLACE_HOUSES_ID, drawCowleyPlaceHouses } from './cowley-place-houses.js';
import { drawCowleyPlaceBorders } from './cowley-place-borders.js';
import { IFFLEY_BUS_STOP_TERRACE_ID, drawIffleyBusStopTerrace, fitsIffleyBusStopTerrace } from './iffley-bus-stop-terrace.js';
import { NORTH_IFFLEY_TERRACE_ID, drawNorthIffleyTerrace } from './north-iffley-terrace.js';
import { BOTANIC_GATEWAY_ID, drawBotanicFrontage } from './botanic-frontage.js';
import { drawIffleySchoolPlanting } from './iffley-school-planting.js';
import { drawIffleyStreetSigns } from './iffley-street-signs.js';
import { drawMilhamRoadside } from './milham-roadside.js';
import { drawPlainIsland } from './plain-island.js';
import { City } from './world-city.js';
import { flatTerrain, foundation } from './terrain.js';
import { drawMilhamFord } from './courts.js';
import { drawSchoolFieldEdges, drawQuinnBeds } from './school-field-edges.js';
import { drawSchoolFieldPaths } from './school-field-paths.js';
import {
  SCHOOL_FIELD_PAVILION_ID, SCHOOL_FIELD_SCOREBOX_ID, drawSchoolFieldPavilion,
  schoolFieldPavilionGround,
} from './school-field-pavilion.js';
import { QUINN_ID, drawQuincentenary, fitsQuinnOutline } from './quincentenary.js';
import { PEAGRAM_ID, drawMichaelPeagram, fitsPeagram, peagramGroundPolygons } from './michael-peagram.js';
import { drawCourtsideBench } from './courtside-bench.js';
import { MCS_SPORTS_HALL_ID, drawMcsSportsHall } from './mcs-sports-hall.js';
import { MCS_STUDIO_ID, drawMcsStudio, studioGroundPolygons } from './mcs-studio.js';
import { drawSchoolCarPark } from './school-car-park.js';
import { drawQuadCycleShelter } from './quad-cycle-shelter.js';
import { drawMusicSchoolGrounds } from './music-school-grounds.js';
import { drawSchoolFrontage } from './school-frontage.js';
import { drawJuniorPlayground } from './junior-playground.js';
import { drawJuniorGarden, juniorGardenFrontOutline } from './junior-garden.js';
import { drawJuniorGardenFrontage } from './junior-garden-frontage.js';
import { HILDAS_PAVILION_ID, drawHildasPavilion } from './hildas-pavilion.js';
import { drawHildasGardens } from './hildas-gardens.js';
import { drawStHildasFrontage } from './st-hildas-frontage.js';
import { drawStHildasSouth } from './st-hildas-south.js';
import { HILDAS_HALL_ID, drawHildasHall } from './st-hildas-hall.js';
import { ANNIVERSARY_ID, anniversaryGroundPolygons, drawAnniversaryBuilding } from './st-hildas-anniversary.js';
import { drawChristChurchSports, hasChristChurchSurface } from './christ-church-sports.js';
import { CHRIST_CHURCH_OUTBUILDING_ID, drawChristChurchOutbuilding, fitsChristChurchOutbuilding } from './christ-church-outbuilding.js';
import { campusDestinations } from './sports-destinations.js';
import { streetPlaces } from './street-places.js';
import { drawCherwellShoreline } from './riverbank.js';
import { drawMagdalenBridge } from './magdalen-bridge.js';
import { ringOf } from './geom.js';
import { makeArt } from './world-art.js';
import { drawBigSchoolForecourt } from './big-school-forecourt.js';
import { drawBigSchoolGarden } from './big-school-garden.js';
import { drawScienceFrontGarden } from './science-front-garden.js';
import { drawBigSchoolFestivalBanner } from './big-school.js';
import { SCHOOL_HOUSE_ID, drawSchoolHouse, drawBuildingModel, drawAssemblyHall } from './world-buildings.js';
import { IFFLEY_MODELS, drawIffleyBuilding } from './iffley-buildings.js';
import { MODELS, Footprints, frameOf, centerOfRecord, getCrossings, bridgePoint, crossingHeight, getCrossingAt, namedPlaces, propObstacles } from './world-data.js';

// These exteriors use the mapped world X/Z and a level local foundation.
const mappedExteriors=new Map([
  [SCHOOL_HOUSE_ID,{kind:'school-house',draw:drawSchoolHouse}],
  [PEAGRAM_ID,{kind:'michael-peagram',draw:drawMichaelPeagram,fits:fitsPeagram}],
  [MCS_SPORTS_HALL_ID,{kind:'sports-hall',draw:drawMcsSportsHall}],
  [MCS_STUDIO_ID,{kind:'studio',draw:drawMcsStudio}],
  [QUINN_ID,{kind:'quincentenary',draw:drawQuincentenary,fits:fitsQuinnOutline}],
  [CAPE_ID,{kind:'cape-of-good-hope',draw:drawCapeOfGoodHope}],
  [COWLEY_COTTAGES_ID,{kind:'cowley-cottages',draw:drawCowleyCottages}],
  [COWLEY_PLACE_HOUSES_ID,{kind:'cowley-place-houses',draw:drawCowleyPlaceHouses}],
  [IFFLEY_BUS_STOP_TERRACE_ID,{kind:'iffley-bus-stop-terrace',draw:drawIffleyBusStopTerrace,fits:fitsIffleyBusStopTerrace}],
  [NORTH_IFFLEY_TERRACE_ID,{kind:'iffley-terrace',draw:drawNorthIffleyTerrace}],
  [CHRIST_CHURCH_OUTBUILDING_ID,{kind:'christ-church-outbuilding',draw:drawChristChurchOutbuilding,fits:fitsChristChurchOutbuilding}],
  [HILDAS_HALL_ID,{kind:'hildas-hall',draw:drawHildasHall}],
  [ANNIVERSARY_ID,{kind:'st-hildas',draw:drawAnniversaryBuilding}],
  ['r12604937',{kind:'hildas-south',draw:drawStHildasSouth}],
  [SCHOOL_FIELD_PAVILION_ID,{kind:'pavilion',draw:drawSchoolFieldPavilion}],
  [SCHOOL_FIELD_SCOREBOX_ID,{kind:'school-field-scorebox',draw:drawSchoolFieldPavilion}],
]);

function mappedExterior(record) {
  const model=mappedExteriors.get(record.id);
  return model?.fits && !model.fits(record) ? undefined : model;
}

function drawLandmarks(scene, data, terrain) {
  const frames = {};
  for (const record of data.buildings) {
    const exterior=mappedExterior(record);
    const kind=exterior?.kind ?? MODELS.get(record.id);
    if (!kind) continue;
    const ring=ringOf(record.r[0]), frame=frameOf(ring);
    const base=foundation(terrain,ring);
    if (exterior || kind==='big-school' || IFFLEY_MODELS.has(record.id)) {
      const building=new THREE.Group();
      building.name=record.id+' '+kind;
      const art=makeArt(building);
      if (exterior) exterior.draw(art,record);
      else if (kind==='big-school') drawAssemblyHall(art,ring,centerOfRecord(record));
      else drawIffleyBuilding(art,record,{glass:'glass',timber:'timber'});
      art.finish();
      // On this timber building the solid felt roof and walls cast the shadow
      // along with the projecting trim. Those surfaces normally dress the ground.
      if (record.id===SCHOOL_FIELD_SCOREBOX_ID) {
        for (const mesh of building.children) mesh.castShadow=true;
      }
      building.position.y=base;
      scene.add(building);
      frames[kind]=frame;
      continue;
    }
    const group=new THREE.Group();
    group.name=record.id+' '+kind;
    const art=makeArt(group);
    drawBuildingModel(art,kind);
    art.finish();
    scene.add(group);
    group.position.set(frame.x,base,frame.z);
    group.rotation.y=-frame.angle;
    group.scale.set(frame.length/10.4,1.15,frame.width/10.4);
    frames[kind]=frame;
  }
  return frames;
}

function drawBridges(art, bridges, terrain, scene, fieldRamps) {
  for (const b of bridges) {
    if (drawMagdalenBridge(art,b,terrain,scene)) continue;
    const point=(u, v, extra=0) => {
      const [x,z]=bridgePoint(b,u,v);
      return [x,crossingHeight(b,u,v,terrain)+extra,z];
    };
    const width=b.width, span=b.length, segments=Math.max(5,Math.ceil(span/(b.white?1.25:4)));
    const asphalt=b.highway?'#666a6f':b.white?'#c2af91':'#b2ab91';
    if (b.approach && !fieldRamps?.has(b)) {
      for (const side of [-1,1]) {
        for (let i=0;i<4;i++) {
          const u0=side*(span/2+b.approach*i/4), u1=side*(span/2+b.approach*(i+1)/4);
          art.surface([point(u0,-width/2),point(u1,-width/2),point(u1,width/2),point(u0,width/2)],asphalt);
        }
      }
    }
    if (b.white && b.approach) {
      for (const side of [-1,1]) {
        const u=side*(span/2-.12), [x,deck,z]=point(u,0);
        const bed=terrain.height(x,z)-.15;
        if (deck>bed) art.box(x,(deck+bed)/2-.10,z,.54,deck-bed,width+.25,'#9d9782',[0,-Math.atan2(b.s,b.c),0]);
      }
    }
    for (let i=0;i<segments;i++) {
      const u0=(i/segments-.5)*span, u1=((i+1)/segments-.5)*span;
      art.surface([point(u0,-width/2),point(u1,-width/2),point(u1,width/2),point(u0,width/2)],asphalt,b.white?'timber':'plain');
      for (const side of [-1,1]) {
        const v=side*(width/2-.07);
        if (b.highway) {
          const inner=side*(width/2-Math.min(width*.16,2.2));
          art.surface([point(u0,v,.027),point(u1,v,.027),point(u1,inner,.027),point(u0,inner,.027)],'#c7bca9');
          art.beam(point(u0,v,.64),point(u1,v,.64),.47,1.28,'#b7aa8c');
          art.beam(point(u0,v,1.30),point(u1,v,1.30),.57,.14,'#d3c7aa');
          if (i%3===0) {
            const [x,y,z]=point(u0,v,-.38);
            art.box(x,y,z,1.34,2.8,1.34,'#a69b82',[0,-Math.atan2(b.s,b.c),0]);
          }
        } else {
          const rail=b.white?'#f1eddd':'#79877e', h=b.white?1.17:1.02;
          art.beam(point(u0,v,-.14),point(u1,v,-.14),.18,.3,b.white?'#dacfb8':'#899084');
          art.beam(point(u0,v,h),point(u1,v,h),.12,.12,rail);
          art.beam(point(u0,v,.20),point(u1,v,.20),.10,.10,rail);
          if (b.white) {
            art.beam(point(u0,v,.19),point(u1,v,h),.08,.08,rail);
            art.beam(point(u0,v,h),point(u1,v,.19),.08,.08,rail);
          }
          art.beam(point(u0,v),point(u0,v,h+.06),.13,.13,rail);
          if (i===segments-1) art.beam(point(u1,v),point(u1,v,h+.06),.13,.13,rail);
        }
      }
      if (b.white) {
        for(let j=1;j<=4;j++) {
          const u=u0+(u1-u0)*j/4;
          art.beam(point(u,-width*.47,.006),point(u,width*.47,.006),.012,.009,'#a89780');
        }
      }
      if (b.highway && i%2===0) {
        art.beam(point(u0,0,.017),point((u0+u1)/2,0,.017),.12,.017,'#ede9dc');
      }
    }
  }
}

function drawSchoolFieldCricket(scene, worldData, terrain, season) {
  const field=worldData.areas.find(a=>a.id==='w3662793');
  if (!field) return;
  const match=new THREE.Group();
  match.name='School Field cricket square and outfield';
  const art=makeArt(match);
  const {x,z}=centerOfRecord(field);
  const rot=-.32, c=Math.cos(rot), s=Math.sin(rot);
  const at=(u,v,h)=>{
    const px=x+u*c-v*s, pz=z+u*s+v*c;
    return [px,terrain.height(px,pz)+h,pz];
  };
  const stripes=['#8daf79','#89ab75'];
  const rx=58,rz=55;
  function edge(t) { return rz*Math.sqrt(Math.max(0,1-t*t/(rx*rx))); }
  for (let i=0;i<64;i++) {
    const a=-rx+2*rx*i/64,b=-rx+2*rx*(i+1)/64;
    const pieces=Math.max(1,Math.ceil(2*Math.max(edge(a),edge(b))/5));
    for (let j=0; j<pieces; j++) {
      const v=2*j/pieces-1,w=2*(j+1)/pieces-1;
      art.surface([at(a,v*edge(a),.093),at(b,v*edge(b),.093),at(b,w*edge(b),.093),at(a,w*edge(a),.093)],stripes[Math.floor(i/4)%2],'grass');
    }
  }
  for (let i=0;i<100;i++){
    const a=i*Math.PI/50,b=(i+1)*Math.PI/50;
    art.beam(at(rx*Math.cos(a),rz*Math.sin(a),.114),at(rx*Math.cos(b),rz*Math.sin(b),.114),.10,.08,'#e5e2c9');
  }
  // Follow the same terrain as the outfield and chalk. A single 20 m quad
  // can cut through the middle of the square on the island's uneven ground.
  for(let i=0;i<10;i++) {
    const a=-10.1+2.02*i, b=a+2.02;
    art.surface([at(-1.75,a,.106),at(1.75,a,.106),at(1.75,b,.106),at(-1.75,b,.106)],'#c3b68f','grass');
  }
  for(const end of [-1,1]) {
    art.beam(at(-2.02,end*8.85,.12),at(2.02,end*8.85,.12),.09,.012,'#f1ebd9');
    for(const u of [-.14,0,.14]) art.beam(at(u,end*9.75,.12),at(u,end*9.75,.88),.051,.051,'#d0ad77');
    art.beam(at(-.19,end*9.75,.87),at(.19,end*9.75,.87),.044,.035,'#c49e69');
  }
  art.finish();
  scene.add(match);
  function setSeason(key) { match.visible=key==='spring' || key==='summer'; }
  setSeason(season);
  return {setSeason};
}

function titleViews(frames,bridges,landmarks,buildings,terrain) {
  const house=frames['school-house'];
  const crossing=bridges.find(b=>b.white);
  const field=landmarks.find(p=>p.id==='school-field');
  const bridgeStop=landmarks.find(p=>p.id==='white-bridges');
  const science=centerOfRecord(buildings.find(b=>b.id==='w130878463'));
  const facing=((field.x-house.x)*-Math.sin(house.angle)+(field.z-house.z)*Math.cos(house.angle))>=0?1:-1;
  const nx=-Math.sin(house.angle)*facing,nz=Math.cos(house.angle)*facing;
  const tx=nz,tz=-nx;
  const hx=house.x,hz=house.z;
  // The river panorama starts above the playing field, with the two footbridges leading
  // across the river towards School House. Clear every mapped roof through a full turn.
  const ox=Math.round(crossing.x-28), oz=Math.round(crossing.z+112);
  const focusX=Math.round(crossing.x+14), focusZ=Math.round(crossing.z+1);
  const radius=Math.hypot(ox-focusX,oz-focusZ);
  let height=47+terrain.height(ox,oz);
  for(const b of buildings) {
    const {x,z}=centerOfRecord(b), ring=ringOf(b.r[0]);
    const reach=ring.reduce((r,[px,pz])=>Math.max(r,Math.hypot(px-x,pz-z)),0);
    if (Math.abs(Math.hypot(x-focusX,z-focusZ)-radius)<reach+6) height=Math.max(height,foundation(terrain,ring)+b.h+4);
  }
  const point=(x,y,z)=>[x,terrain.height(x,z)+y,z];
  function destinationView(id,eye,target,arc) {
    const stop=landmarks.find(p=>p.id===id);
    if (!stop) return null;
    const lookAt=Number.isFinite(stop.yaw)
      ? [stop.x-Math.sin(stop.yaw)*50,stop.z-Math.cos(stop.yaw)*50] : [target[0],target[2]];
    return {id,name:stop.name,eye:point(...eye),target:point(...target),arc,pitch:stop.pitch,arrival:[stop.x,stop.z],
      lookAt};
  }
  const juniorGarden=destinationView('junior-school-garden',[10.4,2,-36.2],[-17.5,2.35,-12],.018);
  // Step back for a narrow viewport so the near tree doesn't fill the frame.
  if(juniorGarden) juniorGarden.portrait={eye:point(14.5,2.17,-40),target:point(-8,1.83,-10)};
  return [
    destinationView('science-block',[35,4.2,104],[54,3.2,87],.055),
    {name:'School House & the Cherwell',eye:[ox,height,oz],target:point(focusX,7,focusZ),fov:53},
    {name:'The White Bridges',id:'white-bridges',eye:point(crossing.x+nx*23-tx*12,10,crossing.z+nz*23-tz*12),target:point(crossing.x+(hx-crossing.x)*.18,4,crossing.z+(hz-crossing.z)*.18),
      arrival:[bridgeStop.x,bridgeStop.z],lookAt:[hx,hz]},
    destinationView('school-field',[field.x-36,15,field.z+23],[field.x+52,5.8,field.z+15],.12),
    destinationView('pavilion',[-152,4.8,132],[-134.6,2.9,148.8],.085),
    destinationView('magdalen-bridge',[-56,5.5,-41],[-43.5,.05,-52.8],.10),
    destinationView('big-school',[22,18,11],[25,5,47]),
    destinationView('junior-school',[26.9,3.5,22],[7.7,5.8,14.4],.045),
    juniorGarden,
    destinationView('the-spit',[-89.1,3.1,-82.3],[-94,1.48,-95],.045),
    destinationView('cowley-place-walk',[10.8,2.0,31.7],[.30,2.60,53.1],.028),
    destinationView('school-frontage',[-11.6,2.03,95],[9.2,2.5,95.8],.026),
    destinationView('quincentenary',[73.4,12.6,105],[86.3,2.5,132.8],.07),
    {name:'The Plain and Cowley Place',id:'the-plain',eye:point(7,7.2,40),target:point(35,.1,-1),
      arrival:[3,35.5],lookAt:[37,-1]},
    destinationView('school-car-park',[-21,18,133],[9,1,145]),
    destinationView('school-quad',[32,6.8,133],[53,.65,119],.07),
    destinationView('michael-peagram',[1,17,144],[-18,5,167.1],.09),
    destinationView('hildas-hall',[-6,9,86],[-29,7,60],.10),
    destinationView('st-hildas',[-1,13,92],[-30,9,124],.10),
    destinationView('hildas-pavilion',[-96,10,121],[-64,4,112],.17),
    destinationView('hildas-south',[-79,14,238],[-79,6,201],.12),
    {name:'The Iffley Road buildings',id:'iffley-road',eye:point(112,42,145),target:point(science.x,5,science.z+17),
      arrival:[85,99],lookAt:[science.x,science.z]},
    destinationView('sports-hall',[42,14,234],[6.3,4.2,220.5],.12),
    destinationView('milham-ford',[9.52,1.76,196.32],[14.3,1.82,190.7],.035),
    destinationView('christ-church-sports-ground',[106,80,437],[3,1,338]),
    destinationView('music-courtside',[97,1.8,167],[92,1.4,154.5],.018),
    destinationView('christ-church-courts',[-99.9,1.72,369.2],[-86.7,0,346.5],.024),
    destinationView('christ-church-pavilion',[-16,8.0,322],[-49,2.3,303],.08),
    ...streetPlaces.map(p=>destinationView(p.id,p.eye,p.target,p.arc)),
  ].filter(Boolean);
}

export function createWorld(scene,data,options={}) {
  const selected=data.buildings.filter(b=>!MODELS.has(b.id) && !mappedExterior(b)
    && b.id!==HILDAS_PAVILION_ID && b.id!==BOTANIC_GATEWAY_ID);
  const city=new City({...data,buildings:selected,areas:data.areas.filter(a=>!hasChristChurchSurface(a))},options);
  scene.add(city.group);
  const terrain=options.terrain ?? flatTerrain;
  const season=options.season || 'summer';
  const frames=drawLandmarks(scene,data,terrain);
  const hallBanner=drawBigSchoolFestivalBanner(scene,data,season);
  const fieldPavilion=data.buildings.find(b=>b.id===SCHOOL_FIELD_PAVILION_ID);
  const veranda=fieldPavilion && schoolFieldPavilionGround(fieldPavilion,foundation(terrain,ringOf(fieldPavilion.r[0])));
  const pavilion=drawHildasPavilion(scene,data,terrain);
  const pavilionGrade=pavilion?.userData.groundHeightAt;
  drawHildasGardens(scene,data,terrain,pavilionGrade,options.quality);
  const forecourt=drawBigSchoolForecourt(scene,data,terrain);
  const bridges=getCrossings(data,terrain);
  const fieldPaths=drawSchoolFieldPaths(scene,data,bridges,terrain,season);
  const landscape=makeArt(scene);
  const streetSignFeet=drawIffleyStreetSigns(scene,landscape,data,terrain);
  const plainIsland=drawPlainIsland(landscape,data,terrain);
  const milhamRoadside=drawMilhamRoadside(scene,data,terrain,options);
  const iffleyPlanting=drawIffleySchoolPlanting(scene,data,terrain,options);
  const hallGarden=drawBigSchoolGarden(scene,data,terrain,options);
  const scienceGarden=drawScienceFrontGarden(scene,data,terrain,options);
  drawBridges(landscape,bridges,terrain,scene,fieldPaths?.ramps);
  const courtSeating=drawCourtsideBench(scene,landscape,data,terrain);
  const playground=drawJuniorPlayground(scene,landscape,data,terrain);
  const juniorGarden=drawJuniorGarden(scene,data,terrain,options.quality,season);
  const juniorFrontage=drawJuniorGardenFrontage(scene,data,terrain,options);
  const cowleyBorders=drawCowleyPlaceBorders(scene,data,terrain,options);
  const schoolFrontage=drawSchoolFrontage(landscape,data,terrain,options.quality);
  const courtNets=drawMilhamFord(scene,landscape,data,terrain.height);
  const sports=drawChristChurchSports(scene,data,terrain,season);
  const parking=drawSchoolCarPark(scene,data,terrain);
  const quadCycles=drawQuadCycleShelter(scene,landscape,data,terrain);
  const quinnCycles=drawMusicSchoolGrounds(scene,landscape,data,terrain);
  const frontage=drawStHildasFrontage(scene,data,terrain);
  const cottageFront=drawCowleyCottageFrontage(scene,data,terrain);
  const botanic=drawBotanicFrontage(scene,data,terrain,bridges);
  const cricket=drawSchoolFieldCricket(scene,data,terrain,season);
  drawSchoolFieldEdges(landscape,data,terrain);
  const quinnBeds=drawQuinnBeds(landscape,data,terrain);
  landscape.finish();

  const water=data.areas.filter(a=>a.k===4).map(a=>a.r.map(ringOf));
  const groundFootprints=new Map([[ANNIVERSARY_ID,anniversaryGroundPolygons],[PEAGRAM_ID,peagramGroundPolygons],
    [MCS_STUDIO_ID,studioGroundPolygons],[SCHOOL_FIELD_PAVILION_ID,()=>veranda.obstacles]]);
  const buildings=data.buildings.filter(b=>(b.m||0)<1.6 && b.h>.5 && b.id!==BOTANIC_GATEWAY_ID)
    .flatMap(b=>groundFootprints.get(b.id)?.(b) ?? [b.r.map(ringOf)]);
  const walls=new Footprints([...buildings,...propObstacles(data),...streetSignFeet,...courtNets,...courtSeating,...sports.obstacles,
    ...parking.obstacles,...quadCycles,...quinnCycles,...frontage.obstacles,...cottageFront.obstacles,...botanic.obstacles,...quinnBeds,...schoolFrontage,...playground.obstacles]), river=new Footprints(water);
  drawCherwellShoreline(scene,data,bridges,water,river,terrain,walls,options.quality);
  const [minX,minZ,maxX,maxZ]=data.bounds;
  const bounds={minX,minZ,maxX,maxZ};
  function collides(x,z,r=.32) {
    if (forecourt.blocksRail(x,z,r) || veranda?.blocksRail(x,z,r)) return true;
    if (x<minX+r || x>maxX-r || z<minZ+r || z>maxZ-r) return true;
    if(blocked(x,z) || blocked(x+r,z) || blocked(x-r,z) || blocked(x,z+r) || blocked(x,z-r)) return true;
    const crossing=getCrossingAt(bridges,x,z);
    if(crossing?.edgeClearance!==undefined) return crossing.edgeClearance<=r;
    if(crossing) return Math.abs(crossing.u)<crossing.b.length*.47 && Math.abs(crossing.v)>crossing.b.width/2-r;
    return river.contains(x,z);
  }
  function blocked(x,z) { return walls.contains(x,z) || sports.contains(x,z); }
  function heightAt(x,z) {
    const playSurface=playground.heightAt(x,z);
    if(playSurface!==undefined) return playSurface;
    const porch=veranda?.heightAt(x,z);
    if(porch!==undefined) return porch;
    const steps=botanic.heightAt(x,z);
    if(steps!==undefined) return steps;
    const garden=pavilionGrade?.(x,z);
    if(garden!==undefined) return garden;
    const island=plainIsland?.heightAt(x,z);
    if(island!==undefined) return island;
    const paving=forecourt.heightAt(x,z);
    const pavement=city.pavementHeightAt(x,z);
    if(paving!==undefined) return Math.max(paving,pavement??paving);
    if(pavement!==undefined) return pavement;
    const crossing=getCrossingAt(bridges,x,z);
    return crossing ? crossingHeight(crossing.b,crossing.u,crossing.v,terrain) : terrain.height(x,z)+parking.rise(x,z)+frontage.rise(x,z);
  }
  function freeSpot(x,z,maxRadius) {
    if (!collides(x,z,.55)) return [x,z];
    for(let r=1;r<=(maxRadius ?? 100);r+=1) {
      const count=Math.max(12,Math.ceil(r*4));
      for(let j=0;j<count;j++) {
        const a=j*2*Math.PI/count, px=x+Math.cos(a)*r, pz=z+Math.sin(a)*r;
        if (!collides(px,pz,.55)) return [px,pz];
      }
    }
    return maxRadius===undefined ? [data.spawn.x,data.spawn.z] : null;
  }
  const landmarks=campusDestinations(data).map(p=>{
    const [x,z]=freeSpot(p.x,p.z);
    return {...p,x,z};
  });
  const [x,z]=freeSpot(data.spawn.x,data.spawn.z);
  const spawn={...data.spawn,x,z};
  // Show the modelled front path in the atlas alongside the two surveyed lawns.
  const features=(data.mapFeatures||[]).map(f=>juniorGarden && f.id==='junior-school-garden'
    ? {...f,polygons:[...f.polygons,[juniorGardenFrontOutline.flat()]]} : f);
  const map={bridges,water,areas:data.areas,paths:data.roads,buildings:data.buildings,trees:data.trees,features};
  return {data, map, collides, heightAt, freeSpot, bounds, spawn, landmarks, ...namedPlaces(data,landmarks), views:titleViews(frames,bridges,landmarks,data.buildings,terrain),
    terrain, waterLevel:terrain.waterLevel, river: city.river,
    setSeason(key) {
      city.setSeason(key);
      hallBanner?.setSeason(key);
      sports.setSeason(key);
      fieldPaths?.setSeason(key);
      cricket?.setSeason(key);
      juniorGarden?.userData.setSeason(key);
      juniorFrontage?.setSeason(key);
      cowleyBorders?.setSeason(key);
      iffleyPlanting?.setSeason(key);
      hallGarden?.setSeason(key);
      scienceGarden.setSeason(key);
      milhamRoadside.setSeason(key);
    },setNight:value=>city.setNight(value)};
}
