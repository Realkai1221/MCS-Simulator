import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const page=new URL('../web/index.html',import.meta.url);
const imports=JSON.parse(readFileSync(page,'utf8').match(/type="importmap">(.*?)<\/script>/s)[1]).imports;
registerHooks({resolve(id,context,next){return next(imports[id] ? new URL(imports[id],page).href : id,context);}});
const {BuildingBuilder,pointInRing,ringArea,ringOf}=await import('../web/src/geom.js');
const {roofSurface}=await import('../web/src/street-houses.js');
const world=JSON.parse(readFileSync(new URL('../web/data/world.json',import.meta.url)));
const get=id=>world.buildings.find(b=>b.id===id);

test('the Cowley Road roofscape steps up between two separately measured rows',()=>{
  const lower=[561,560,559].map(n=>get('w1328788'+n));
  const upper=[get('w1328788558'),get('w1328788557'),get('w1328788556'),get('w130878030')];
  for(const [row,floors,min,max] of [[lower,2,6.7,7.2],[upper,3,11.6,12.3]]) for(const b of row) {
    assert.equal(b.front.levels,floors);
    assert.ok(b.h>min && b.h<max);
    const ring=ringOf(b.r[0]), a=ring[b.front.edge], c=ring[(b.front.edge+1)%ring.length];
    const [,,dx,dz]=b.roofFit.ridge, len=Math.hypot(c[0]-a[0],c[1]-a[1]);
    assert.ok(Math.abs((c[0]-a[0])*dx+(c[1]-a[1])*dz)/len>.96,'ridge runs along the street');
  }
  for(const b of lower.slice(0,2)) {
    const profile=roofSurface(b.roofFit), [x,z,dx,dz]=profile.ridge;
    const [rearDepth,rearHeight]=b.roofFit.rear;
    assert.equal(profile.elevation([x,z]),b.h);
    assert.ok(Math.abs(profile.elevation([x-dz*(rearDepth+1),z+dx*(rearDepth+1)])-rearHeight)<.001);
  }
});

test('surveyed roof triangles cover their concave footprint and stay on its measured surfaces',()=>{
  for (const b of world.buildings.filter(b=>b.roofFit)) {
    const builder=new BuildingBuilder();
    builder.addBuilding(b);
    const profile=roofSurface(b.roofFit), ring=ringOf(b.r[0]);
    let projectedArea=0;
    for(let i=0;i<builder.vertexCount;i+=3) {
      if(builder.w[i*4+3]!==5) continue;
      const tri=[];
      for(let k=i;k<i+3;k++) {
        const [x,y,z]=builder.p.slice(k*3,k*3+3);
        assert.ok(Math.abs(y-profile.elevation([x,z]))<.0001);
        tri.push([x,z]);
      }
      const x=tri.reduce((sum,p)=>sum+p[0]/3,0), z=tri.reduce((sum,p)=>sum+p[1]/3,0);
      assert.ok(pointInRing(x,z,ring));
      assert.ok(Math.abs(profile.elevation([x,z])-tri.reduce((h,p)=>h+profile.elevation(p)/3,0))<.0001,
        'a roof triangle cannot bridge an unmodelled crease');
      projectedArea+=Math.abs(ringArea(tri));
    }
    const footprint=b.r.map(r=>ringArea(ringOf(r))).reduce((sum,area)=>sum+area,0);
    assert.ok(Math.abs(projectedArea-footprint)<.001,b.id);
  }
});

test('St Clement’s shop windows and house fronts face the street with genuinely recessed panes',()=>{
  for(const [id,shop] of [['w990783270',true],['w990783271',true],['w990783272',true],['w1017849665',false],['w1017849666',false]]) {
    const b=get(id), ring=ringOf(b.r[0]), a=ring[b.front.edge], c=ring[(b.front.edge+1)%ring.length];
    const len=Math.hypot(c[0]-a[0],c[1]-a[1]);
    assert.equal(!!b.front.shop,shop);
    const mesh=new BuildingBuilder();
    mesh.addBuilding(b);
    let panes=0;
    for(let i=0;i<mesh.vertexCount;i++) if(mesh.w[i*4+3]===4) {
      const depth=((mesh.p[3*i]-a[0])*(c[1]-a[1])-(mesh.p[3*i+2]-a[1])*(c[0]-a[0]))/len;
      assert.ok(depth<-.1 && depth>-.25);
      panes++;
    }
    assert.ok(panes>=18);
  }
});
