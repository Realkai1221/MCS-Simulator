import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const html=readFileSync(page,'utf8');
const {imports}=JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]);
registerHooks({resolve(specifier,context,next) {
  return next(imports[specifier] ? new URL(imports[specifier],page).href : specifier,context);
}});
const THREE=await import('three');
const {drawParkedVehicles,parkingObstacles}=await import('../web/src/parked-vehicles.js');
const {Footprints}=await import('../web/src/world-data.js');

test('parked vehicle footprints track the visible length and mirror width at Three.js yaw',()=>{
  const vehicles=[
    {x:0,z:0,yaw:0,type:'car',color:'#485965'},
    {x:10,z:0,yaw:-Math.PI/2,type:'minibus'},
    {x:20,z:0,yaw:Math.PI/3,type:'car',color:'#a35541'},
  ];
  const scene=new THREE.Scene();
  drawParkedVehicles(scene,{height:()=>0},vehicles);
  assert.equal(scene.children.length,2);
  const footprints=parkingObstacles(vehicles);
  const walls=new Footprints(footprints);
  const sizes=[[4.05,2.01],[6.45,2.31],[4.62,2.07]];
  const positions=scene.children[0].geometry.getAttribute('position');
  for (const [i,v] of vehicles.entries()) {
    const [length,width]=sizes[i];
    const [ring]=footprints[i], c=Math.cos(v.yaw), s=Math.sin(v.yaw);
    const extents=[Infinity,-Infinity,Infinity,-Infinity];
    for(let j=0;j<positions.count;j++) {
      const dx=positions.getX(j)-v.x, dz=positions.getZ(j)-v.z;
      if(Math.hypot(dx,dz)>4) continue;
      const u=c*dx-s*dz, f=s*dx+c*dz;
      extents[0]=Math.min(extents[0],u); extents[1]=Math.max(extents[1],u);
      extents[2]=Math.min(extents[2],f); extents[3]=Math.max(extents[3],f);
    }
    assert.ok(Math.abs(ring[0][0]-(v.x-c*width/2-s*length/2))<1e-6);
    assert.ok(Math.abs(ring[0][1]-(v.z+s*width/2-c*length/2))<1e-6);
    for (const [a,b] of extents.map((value,j)=>[value,[-width/2,width/2,-length/2,length/2][j]])) assert.ok(Math.abs(a-b)<.002);
    assert.ok(walls.contains(v.x,v.z));
    assert.equal(walls.contains(v.x+s*(length/2+.02),v.z+c*(length/2+.02)),false);
  }
});

test('all four tyre contact patches meet the pitched and uneven tarmac',()=>{
  const v={x:14,z:126,yaw:.72,type:'car'};
  const terrain={height:(x,z)=>2+.07*(x-v.x)+.04*(z-v.z)+.16*Math.sin((x-v.x)*1.6)*Math.sin((z-v.z)*.6)};
  const scene=new THREE.Scene();
  drawParkedVehicles(scene,terrain,[v]);
  const geometry=scene.children[0].geometry;
  const position=geometry.getAttribute('position'), colors=geometry.getAttribute('color');
  const rubber=new THREE.Color('#262a2b'), track=1.77/2-.105;
  for(const u of [-track,track]) for(const f of [-1.24,1.24]) {
    const x=v.x+u*Math.cos(v.yaw)+f*Math.sin(v.yaw), z=v.z-u*Math.sin(v.yaw)+f*Math.cos(v.yaw);
    let low=Infinity;
    for(let j=0;j<position.count;j++) {
      if(Math.abs(colors.getX(j)-rubber.r)>.00001 || Math.hypot(position.getX(j)-x,position.getZ(j)-z)>.27) continue;
      low=Math.min(low,position.getY(j));
    }
    assert.ok(Math.abs(low-terrain.height(x,z)-.045)<.025,'Wheel contact at '+[x,z]);
  }
});
