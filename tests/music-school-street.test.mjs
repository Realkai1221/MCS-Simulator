import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page = new URL('../web/index.html',import.meta.url);
const {imports} = JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(id,context,next) { return next(imports[id]?new URL(imports[id],page).href:id,context); }});
const THREE=await import('three');
const {drawIffleyBuilding}=await import('../web/src/iffley-buildings.js');
const {makeArt}=await import('../web/src/world-art.js');
const data=JSON.parse(readFileSync(new URL('data/world.json',page)));
const music=data.buildings.find(b=>b.id==='w940696211');
const group=new THREE.Group(), art=makeArt(group);
drawIffleyBuilding(art,music,{glass:'glass'});
art.finish();
group.updateMatrixWorld(true);
const down=new THREE.Vector3(0,-1,0);

test('both Iffley Road corner pitches have glazed apertures between the metal sheets',()=>{
  // A pair of samples at mid-pitch on each side of the hip.
  for(const [pane,sheet] of [[[106.57,151.444],[106.24,150.862]],[[105.736,158.737],[106.317,158.403]]]) {
    function hit([x,z]) {
      const ray=new THREE.Raycaster(new THREE.Vector3(x,7,z),down);
      return ray.intersectObject(group,true).filter(h=>h.point.y>4.2 && h.point.y<4.9);
    }
    const glazed=hit(pane), metal=hit(sheet);
    assert.equal(glazed[0]?.object.name,'Campus glass surfaces');
    assert.ok(glazed.every(h=>h.object.name==='Campus glass surfaces'),'open aperture behind the casement');
    assert.equal(metal[0]?.object.name,'Campus plain surfaces');
    const upstand=glazed[0].point.y-metal[0].point.y;
    assert.ok(upstand>.06 && upstand<.15,'the flashing holds the glazing just above the metal');
  }
});

test('the lane-side glazing sits inside the red-framed brick reveals',()=>{
  const start=new THREE.Vector3(111.6,0,157.1);
  const along=new THREE.Vector3(-12.7,0,7.3), length=along.length();
  along.normalize();
  const inward=new THREE.Vector3(-along.z,0,along.x);
  function cast(distance) {
    const position=start.clone().addScaledVector(along,distance).addScaledVector(inward,-.75);
    position.y=1.65;
    return new THREE.Raycaster(position,inward).intersectObject(group,true)[0];
  }
  const brick=cast(.26*length), glass=cast(.14*length+.24), jamb=cast(.14*length-3.13/2+.045);
  assert.equal(brick.object.name,'Campus box-brick');
  assert.equal(glass.object.name,'Campus box-glass');
  assert.equal(jamb.object.name,'Campus box-plain');
  assert.ok(glass.distance>jamb.distance+.05 && jamb.distance>brick.distance+.02);
});

test('the Milham-facing windows sit back from the wall and the door meets the surveyed ramp',()=>{
  // Look squarely into the facade from the north-west end of the court path.
  const corner=new THREE.Vector3(91.7,0,151.9);
  const along=new THREE.Vector3(7.2,0,12.5),length=along.length();
  along.normalize();
  const inward=new THREE.Vector3(along.z,0,-along.x);
  function hit(u,y) {
    const from=corner.clone().addScaledVector(along,u).addScaledVector(inward,-.75);
    from.y=y;
    return new THREE.Raycaster(from,inward,0,1.1).intersectObject(group,true)[0];
  }
  const bay=.30*length;
  const glass=hit(bay+.25,1.72),brick=hit(bay+.85,1.72),mullion=hit(bay,1.72);
  assert.equal(brick?.object.name,'Campus box-brick');
  assert.equal(glass?.object.name,'Campus box-glass');
  assert.ok(glass.distance-mullion.distance>.06 && mullion.distance-brick.distance>.02);
  const sill=hit(bay+.25,1.08);
  assert.ok(brick.distance-sill.distance>.16,'sill projects out past the brickwork');
  // A plinth across the opening would visibly cut off the leaf over the ramp.
  const door=hit(.95,.53),kickPlate=hit(.95,.14),plinth=hit(1.77,.14);
  assert.ok(door.distance>brick.distance+.10 && kickPlate.distance>plinth.distance+.12);
});
