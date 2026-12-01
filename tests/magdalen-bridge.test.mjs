import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html', import.meta.url);
const html = readFileSync(page, 'utf8');
const {imports} = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(name, context, next) {
  return next(imports[name] ? new URL(imports[name], page).href : name, context);
}});

const THREE = await import('three');
const {makeArt} = await import('../web/src/world-art.js');
const {decodeTerrain, flatTerrain} = await import('../web/src/terrain.js');
const {bridgePoint, crossingHeight, getCrossings} = await import('../web/src/world-data.js');
const {drawMagdalenBridge} = await import('../web/src/magdalen-bridge.js');
const {MAGDALEN_BRIDGE_ID, magdalenBridgeCrossing, magdalenParapetCentre} = await import('../web/src/magdalen-bridge-plan.js');

const data = JSON.parse(readFileSync(new URL('data/world.json', page)));
const meta = JSON.parse(readFileSync(new URL('data/oxford-terrain.json', page)));
const bytes = readFileSync(new URL('data/'+meta.file, page));
const terrain = decodeTerrain(meta, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset+bytes.byteLength));

function model(ground) {
  const spans = getCrossings(data, ground);
  const b = spans.find(span => span.id === 'w1154991954');
  const scene = new THREE.Group(), art = makeArt(scene);
  assert.equal(drawMagdalenBridge(art, b, ground, scene), true);
  art.finish();
  scene.updateMatrixWorld(true);
  function ray(u,v,y, direction, far) {
    const [x,z] = bridgePoint(b,u,v);
    return new THREE.Raycaster(new THREE.Vector3(x,y,z),direction,0,far).intersectObjects(scene.children)[0];
  }
  return {spans,b,scene,ray,deck:(u,v)=>crossingHeight(b,u,v,ground)};
}

const surveyed = model(terrain);
const down = new THREE.Vector3(0,-1,0);
const up = new THREE.Vector3(0,1,0);
const across = new THREE.Vector3(-surveyed.b.s,0,surveyed.b.c);

test('the Magdalen exterior handles its mapped highway bridge and leaves the White Bridges to their renderer', () => {
  assert.equal(MAGDALEN_BRIDGE_ID,surveyed.b.id);
  assert.equal(surveyed.b.roadId,'w39380970');
  const scene = new THREE.Group(), art = makeArt(scene);
  for (const b of surveyed.spans.filter(b=>b.white)) assert.equal(drawMagdalenBridge(art,b,terrain,scene),false);
  art.finish();
  assert.equal(scene.children.length,0);
});

test('the carriageway, pavements and approach meshes follow the playable crossing height', () => {
  for (const {b,deck,ray} of [surveyed, model(flatTerrain)]) {
    const half=b.length/2;
    const stations=[-half+.3,-48,-15,0,26,48,half-.3];
    if (b.approach) stations.push(-half-b.approach*.6,half+b.approach*.6);
    for (const u of stations) for (const v of [-5.25,0,5.25]) {
      const y = ray(u,v,15,down,24)?.point.y;
      assert.ok(Math.abs(y-deck(u,v))<.22,`Deck at (${u},${v}) has y=${y}, walk height ${deck(u,v)}`);
    }
    // The adjoining Botanic screen already supplies the terminal pier at this
    // location. The bridge rail should reach its cap from the span side.
    const end=-half, terminal=b.width/2-.07;
    const [x,z]=bridgePoint(b,end,terminal);
    assert.ok(Math.hypot(x+117.46,z+135.04)<.015);
    const u=end+.26;
    let joins=false;
    for (let v=terminal-.85;v<=terminal+.25;v+=.10) {
      const cap=ray(u,v,12,down,20)?.point.y, rise=cap-deck(u,v);
      if (rise>.78 && rise<1.94) joins=true;
    }
    assert.ok(joins,'The Botanic terminal pier meets the end of the bridge parapet');
  }
});

test('six open arches span the two river channels with stone piers between them', () => {
  // Where the actual river multipolygon crosses the centreline its six
  // open-water strips are separated by four piers, including skewed eastern ones.
  // A full-width horizontal ray sees both elevations and the interior of the barrel.
  const openings=[-61.7,-51.9,-43.5,36.3,44.1,50.3];
  for (const u of openings) {
    const obstruction=surveyed.ray(u,-22,terrain.waterLevel+.59,across,44);
    assert.equal(obstruction,undefined,`Pier or solid backing closes the water at station ${u}`);
    const crown=surveyed.ray(u,0,terrain.waterLevel+.25,up,10)?.point.y;
    assert.ok(crown>terrain.waterLevel+.95 && crown<surveyed.deck(u,0)-.19,
      `The vault at station ${u} must have clearance and a masonry soffit below the deck (y=${crown})`);
  }
  for (const u of [-56.4,-47.5,41.2,46.8]) {
    assert.ok(surveyed.ray(u,-22,terrain.waterLevel+.59,across,44),`Missing river pier near station ${u}`);
  }
  const crown=u=>surveyed.ray(u,0,terrain.waterLevel+.20,up,10)?.point.y;
  for (const u of [-51.9,36.3]) {
    const highest=Math.max(...[-.5,0,.5].map(du=>crown(u+du)));
    const springward=[-2.15,2.15].map(du=>crown(u+du));
    assert.ok(Math.min(...springward)<highest-.28,`Flat soffit over river at station ${u}`);
  }
});

test('the four towpath barrels and the island flood arch remain open beneath the causeway', () => {
  // The westernmost towpath runs under the landward approach. The central
  // flood opening has a shallower ellipse than the river arches.
  const crownAt=u=>surveyed.ray(u,0,-4,up,14)?.point.y;
  for (const u of [-70.75,-36.4,-6.91,28.8,57.45]) {
    const crown=crownAt(u);
    assert.ok(crown<surveyed.deck(u,0)-.60 && crown>terrain.waterLevel+1,
      `Missing arch soffit at ${u}`);
    assert.equal(surveyed.ray(u,-20,crown-.40,across,40),undefined,
      `Arch at ${u} is backed by a solid wall`);
  }
  const fall=crownAt(-6.91)-crownAt(-6.91+3.35);
  assert.ok(fall>1.0 && fall<1.40,'Elliptical flood vault at the central refuge');
});

test('the School Field balustrade has open gaps and stone uprights beneath continuous coping', () => {
  const inward=across.clone().negate();
  let openings=0, uprights=0;
  for (let u=-53.8;u<=-49.65;u+=.14) {
    const h=surveyed.deck(u,0);
    const v=magdalenParapetCentre(surveyed.b,u,1);
    const top=surveyed.ray(u,v,h+2,down,2)?.point.y;
    assert.ok(top-h>.95,`Gap in the field-side coping at station ${u}`);
    if(surveyed.ray(u,16,h+.76,inward,12)) uprights++;
    else openings++;
  }
  assert.ok(openings>0 && uprights>0,`Expected gaps and balusters, got ${openings} gaps and ${uprights} solids`);
});

test('both mapped pavements, their central lookouts and the School Field walk stay inside the parapets', () => {
  const {b}=surveyed, half=b.length/2, radius=.32;
  const local=(x,z)=>[(x-b.x)*b.c+(z-b.z)*b.s,-(x-b.x)*b.s+(z-b.z)*b.c];
  const streets=data.roads.filter(r=>r.bridge && r.footway==='sidewalk'
    && Math.abs(local(r.p[0],r.p[1])[1])<10);
  assert.equal(streets.length,7);
  for(const street of streets) {
    for(let i=2;i<street.p.length;i+=2) {
      const [ua,va]=local(street.p[i-2],street.p[i-1]);
      const [ub,vb]=local(street.p[i],street.p[i+1]);
      const count=Math.ceil(Math.hypot(ub-ua,vb-va));
      for(let j=0;j<=count;j++){
        const u=ua+(ub-ua)*j/count, v=va+(vb-va)*j/count;
        // Use the measured deck length; clipped terminal linework continues
        // onto the existing High Street / Plain pavement independently.
        if(Math.abs(u)>half-.2) continue;
        const crossing=magdalenBridgeCrossing(b,u,v);
        assert.ok(crossing?.edgeClearance>radius,`${street.id} pavement obstructed at ${u},${v}`);
      }
    }
  }
  for(let u=-half+.3;u<half;u+=.7){
    assert.ok(magdalenBridgeCrossing(b,u,6.28)?.edgeClearance>radius,`School Field walk at ${u}`);
  }
  // At the central public lookouts the mapped frontages extend much farther
  // than the straight rail at u=-43. Walkers can use that extra width.
  for(const v of [-8.38,8.82]){
    assert.ok(magdalenBridgeCrossing(b,-6,v)?.edgeClearance>radius,`Lookout pavement at v=${v}`);
  }
  for(const [inner,outer] of [[6.24,7.5],[-5.42,-7.01]]) {
    assert.ok(magdalenBridgeCrossing(b,-43,inner)?.edgeClearance>radius);
    assert.ok((magdalenBridgeCrossing(b,-43,outer)?.edgeClearance??-1)<=radius,
      `River outside the rail is incorrectly marked walkable at v=${outer}`);
  }
  assert.equal(magdalenBridgeCrossing(b,0,18),null);
});

test('the twelve parapet lanterns and six seats replace exactly their mapped and synthetic fixtures', async () => {
  const {drawMagdalenBridgeFixtures, magdalenBridgeFixture, magdalenLampStations} =
    await import('../web/src/magdalen-bridge-fixtures.js');
  const {b,deck}=surveyed;
  const scene=new THREE.Group(), art=makeArt(scene);
  const point=(u,v,h=0)=>{
    const [x,z]=bridgePoint(b,u,v);
    return [x,deck(u,v)+h,z];
  };
  drawMagdalenBridgeFixtures(art,b,point,(u,side)=>magdalenParapetCentre(b,u,side));
  art.finish();
  scene.updateMatrixWorld(true);
  const topAt=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,17,z),down,0,23)
    .intersectObjects(scene.children)[0]?.point.y;
  const counts={lamp:0,bench:0,synthetic:0};
  for(let i=0;i<data.furniture.length;i+=4) {
    const [kind,x,z,angle]=data.furniture.slice(i,i+4);
    const replacement=magdalenBridgeFixture(data.furnitureKinds[kind],x,z);
    if(!replacement) continue;
    counts[replacement]++;
    if(replacement==='bench') {
      const u=(x-b.x)*b.c+(z-b.z)*b.s, v=-(x-b.x)*b.s+(z-b.z)*b.c;
      const seat=topAt(x+.05*Math.sin(angle),z+.05*Math.cos(angle));
      assert.ok(Math.abs(seat-deck(u,v)-.53)<.09,'Mapped refuge bench sits on its pavement');
    }
  }
  assert.deepEqual(counts,{lamp:12,bench:6,synthetic:5});
  assert.equal(magdalenBridgeFixture('bin',-67.1,-114.9),undefined);
  for(const side of [-1,1]) for(const u of magdalenLampStations(b,side)) {
    const v=magdalenParapetCentre(b,u,side), [x,z]=bridgePoint(b,u,v);
    const top=topAt(x,z);
    assert.ok(top-deck(u,v)>3.1 && top-deck(u,v)<4.55,'Lantern above its stone die');
  }
});

test('lantern glazing shares the city night cycle and preserves daytime glazing', async()=>{
  const {City}=await import('../web/src/world-city.js');
  const lantern=surveyed.scene.getObjectByName('Campus lanternGlass surfaces');
  assert.equal(lantern.geometry.attributes.position.count,12*6*6);
  const scene=new THREE.Group(), art=makeArt(scene);
  art.surface([[0,0,0],[1,0,0],[0,1,0]],'#aaa','glass');
  art.finish();
  function compile(material) {
    const shader={...THREE.ShaderLib.phong,uniforms:{}};
    material.onBeforeCompile(shader);
    return shader.uniforms;
  }
  const glass=scene.children[0].material, lit=compile(lantern.material), unlit=compile(glass);
  assert.equal(lit.uGlazingSky,unlit.uGlazingSky);
  assert.equal(unlit.uLampNight,undefined);
  assert.notEqual(glass.customProgramCacheKey(),lantern.material.customProgramCacheKey());
  const city=new City(data,{quality:'low'});
  for(const night of [0,.5,1,0]) {
    city.setNight(night);
    const head=city.lampHeadMat.emissive.clone().multiplyScalar(city.lampHeadMat.emissiveIntensity);
    const pane=lit.uLampGlow.value.clone().multiplyScalar(lit.uLampNight.value);
    assert.deepEqual(pane.toArray(),head.toArray());
  }
});
