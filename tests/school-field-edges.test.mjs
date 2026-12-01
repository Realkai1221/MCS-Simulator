import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const aliases=JSON.parse(readFileSync(page,'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(specifier,ctx,next) {
  return next(aliases[specifier] ? new URL(aliases[specifier],page).href : specifier,ctx);
}});
const {Scene}=await import('three');
const {makeArt}=await import('../web/src/world-art.js');
const {drawSchoolFieldEdges,drawQuinnBeds}=await import('../web/src/school-field-edges.js');
const {centerOfRecord,Footprints}=await import('../web/src/world-data.js');
const {ringOf,pointInRing}=await import('../web/src/geom.js');
const {christChurchPitches}=await import('../web/src/football-pitches.js');
const {campusDestinations}=await import('../web/src/sports-destinations.js');
const {decodeTerrain}=await import('../web/src/terrain.js');
const read=name=>readFileSync(new URL('../web/data/'+name,import.meta.url));
const data=JSON.parse(read('world.json')), meta=JSON.parse(read('oxford-terrain.json')), bytes=read(meta.file);
const terrain=decodeTerrain(meta,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));

function sample(props,ground) {
  const nodes=[];
  const collect=p=>nodes.push(p);
  drawSchoolFieldEdges({
    add:(_shape,x,y,z)=>collect([x,y,z]),
    box:(x,y,z)=>collect([x,y,z]),
    surface:points=>points.forEach(collect),
  },props,ground);
  return nodes;
}

test('short spectator sections follow the surveyed terrain and clear play in both seasons',()=>{
  const field=data.areas.find(a=>a.id==='w3662793'), centre=centerOfRecord(field);
  const features=data.mapFeatures.filter(f=>['milham-ford','christ-church-sports-ground'].includes(f.id));
  const venues=[field,...features], grounds=venues.map(v=>ringOf(v.r[0]));
  const avoid=new Footprints([...data.buildings,...data.bridges,...data.areas.filter(a=>a.k===4||a.k===3)].map(v=>v.r.map(ringOf)));
  const football=christChurchPitches(data), arrivals=campusDestinations(data);
  const paths=data.roads.flatMap(({p,w,s})=>ringOf(p).slice(1).map((b,i)=>{
    const a=[p[2*i],p[2*i+1]],dx=b[0]-a[0], dz=b[1]-a[1];
    return {a,b,dx,dz,length2:dx*dx+dz*dz,margin:w/2+(s?3:0)+1};
  }));
  const counts=[0,0,0], nodes=sample(data,terrain);
  assert.deepEqual(nodes,sample(data,terrain),'deterministic prop placement');
  assert.deepEqual(sample({areas:[],mapFeatures:[]},terrain),[]);
  for(const [x,y,z] of nodes) {
    const distance=y-terrain.height(x,z);
    assert.ok(distance>=0 && distance<1.05,'a low post, rail or leaf grounded on the DTM');
    const venue=grounds.findIndex(r=>pointInRing(x,z,r));
    assert.ok(venue>=0); counts[venue]++;
    assert.ok(!avoid.contains(x,z));
    if(venue===0) {
      const dx=x-centre.x,dz=z-centre.z, angle=-.32;
      const u=dx*Math.cos(angle)+dz*Math.sin(angle), v=-dx*Math.sin(angle)+dz*Math.cos(angle);
      assert.ok((u/62)**2+(v/59)**2>1,'more than four metres beyond the painted School Field oval');
    }
    for(const f of football) {
      const dx=x-f.x, dz=z-f.z;
      assert.ok(Math.abs(dx*Math.cos(f.angle)+dz*Math.sin(f.angle))>f.length/2+2 ||
        Math.abs(-dx*Math.sin(f.angle)+dz*Math.cos(f.angle))>f.width/2+2);
    }
    for(const p of arrivals) assert.ok(Math.hypot(x-p.x,z-p.z)>4,p.id);
    for(const {a,b,dx,dz,length2,margin} of paths) {
      if(x<Math.min(a[0],b[0])-margin || x>Math.max(a[0],b[0])+margin ||
        z<Math.min(a[1],b[1])-margin || z>Math.max(a[1],b[1])+margin) continue;
      const f=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(length2||1)));
      assert.ok(Math.hypot(x-a[0]-f*dx,z-a[1]-f*dz)>margin,'path and bridge approach clearance');
    }
  }
  assert.ok(counts.every(n=>n>0));
  const scene=new Scene(), art=makeArt(scene);
  drawSchoolFieldEdges(art,data,terrain); art.finish();
  const triangles=scene.children.reduce((sum,m)=>sum+(m.count||1)*(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0);
  assert.ok(scene.children.length<=6 && triangles<4000,'fits the existing mobile prop batches');
});

test('the two Quinn beds stay beside the façade and leave the frontage walkable',()=>{
  const scene=new Scene(), art=makeArt(scene);
  assert.deepEqual(drawQuinnBeds(art,{mapFeatures:[]},terrain),[]);
  const beds=drawQuinnBeds(art,data,terrain), walls=new Footprints(beds);
  art.finish();
  assert.equal(beds.length,2);
  const schoolWall=new Footprints(data.buildings.map(b=>b.r.map(ringOf)));
  const q=campusDestinations(data).find(p=>p.id==='quincentenary');
  assert.ok(!walls.contains(q.x,q.z));
  const centres=[];
  for(const [corners] of beds) {
    const [a,b,c]=corners, length=Math.hypot(b[0]-a[0],b[1]-a[1]), width=Math.hypot(c[0]-b[0],c[1]-b[1]);
    assert.ok(length>4 && length<5.5 && width<1.6);
    const x=(a[0]+c[0])/2, z=(a[1]+c[1])/2;
    assert.ok(walls.contains(x,z));
    centres.push([x,z]);
    for(const [px,pz] of corners) {
      assert.ok(!schoolWall.contains(px,pz));
      assert.ok(Math.hypot(q.x-px,q.z-pz)>12);
      for(const road of data.roads) {
        const points=ringOf(road.p);
        for(let i=1;i<points.length;i++) {
          const [ax,az]=points[i-1], dx=points[i][0]-ax,dz=points[i][1]-az;
          const t=Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));
          const verge=Math.hypot(px-ax-t*dx,pz-az-t*dz)-road.w/2-(road.s?2.25:0);
          assert.ok(verge>2,'the soil, hedge and rail clear the road and its pavement');
        }
      }
    }
  }
  const [[ax,az],[bx,bz]]=centres;
  assert.ok(Math.hypot(bx-ax,bz-az)>10);
  assert.ok(!walls.contains((ax+bx)/2,(az+bz)/2));
  const triangles=scene.children.reduce((n,m)=>n+(m.count||1)*(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0);
  assert.ok(scene.children.length<=4 && triangles>0 && triangles<2500);
});
