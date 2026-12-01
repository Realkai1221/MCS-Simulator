import * as THREE from 'three';
import {rgb} from './geom.js';
import {drawMilhamVerge} from './milham-verge.js';
import {drawJuniorGardenTrees} from './junior-garden-trees.js';
import {canopyLeafLayer} from './foliage.js';
import {seededRandom} from './world-art.js';
import {drawMilhamBrick} from './milham-brick.js';

// Along the short end of the mapped court apron towards the southeast, then
// outwards towards Iffley Road. The public footway is at about 28 metres out.
const run=Math.hypot(19.7,33.5), dx=19.7/run, dz=33.5/run;
const at=(t,n)=>[79.4+dx*t+dz*n,139.7+dz*t-dx*n];
const hedgeTints={spring:'#f2ffdb',summer:'#eff9e8',autumn:'#e9d4aa',winter:'#c6c5af'};

// A small tiling leaf texture for the close, sheared hedge. Each diagonal
// shoot carries pairs of leaves with a lighter blade on one side of the vein.
function hedgeTexture() {
  const size=96, data=new Uint8Array(size*size*4), random=seededRandom(61377);
  for(let i=0;i<data.length;i+=4) {
    const grey=128+random()*20;
    data.set([grey,grey,grey,255],i);
  }
  function leaf(x,z,angle,length,width,tone) {
    const c=Math.cos(angle), s=Math.sin(angle), r=Math.ceil(length+width);
    for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++) {
      const u=(i*c+j*s)/length, v=(-i*s+j*c)/width;
      if(u*u+Math.abs(v)>1) continue;
      const p=4*(((Math.floor(z)+j+size)%size)*size+(Math.floor(x)+i+size)%size);
      const light=tone+(v>.08?15:-9)+7*u;
      data[p]=light; data[p+1]=light; data[p+2]=light;
    }
  }
  for(let i=0;i<160;i++) {
    const x=random()*size,z=random()*size,a=random()*Math.PI*2;
    const c=Math.cos(a),s=Math.sin(a),tone=142+80*random();
    for(let j=0;j<5;j++) {
      const side=j%2 ? 1 : -1;
      leaf(x+c*j*1.6-side*1.4*s,z+s*j*1.6+side*1.4*c,
        a+side*.68,2.1+random()*1.9,1.1+random()*.95,tone+random()*14);
    }
  }
  const map=new THREE.DataTexture(data,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true; map.needsUpdate=true;
  return map;
}

// Irregular cross sections keep the hedge continuous along its clipped face.
// The softer shrubs behind the brick use tapered ends and deeper overlapping leaves.
function hedges(group,point,high) {
  const xyz=[],uv=[],colours=[],indices=[],random=seededRandom(13034);
  function vertex(p,u,v,col) {
    const index=xyz.length/3;
    xyz.push(...p); uv.push(u/.86,v/.86); colours.push(...col);
    return index;
  }
  const profile=[[-.70,.08,'#4c5846'],[-1,.48,'#57694b'],[-.85,.88,'#71805b'],[-.43,1,'#879668'],
        [.46,.99,'#89976a'],[.88,.91,'#78885c'],[1,.53,'#677c54'],[.90,.16,'#526548'],[.59,.07,'#47583e']];
  function row(start,end,offset,halfWidth,height,loose) {
    const count=Math.ceil((end-start)/(high?.39:.58));
    let previous;
    for(let i=0;i<=count;i++) {
      const f=i/count, t=start+(end-start)*f;
      const edge=Math.min(1,f*9,(1-f)*9), round=loose?.61+.39*Math.sin(Math.PI*f)**.63:.87+.13*edge;
      const drift=loose?.22*Math.sin(t*1.5):.05*Math.sin(t*1.2);
      const w=halfWidth*round*(.94+.12*random());
      const top=height*round*(loose?.98+.085*Math.sin(t*1.7)+.07*random():.97+.035*Math.sin(t*.75)+.03*random());
      const ring=profile.map(([l,h,tint],j)=>{
        const k=(random()-.5)*(loose?.13:.055);
        return vertex(point(t,offset+drift+(l+k)*w,top*(h+k*.42)),t,j*.38,rgb(tint,.90+.15*random()));
      });
      if(previous) for(let j=1;j<ring.length;j++) {
        indices.push(previous[j-1],ring[j],previous[j],previous[j-1],ring[j-1],ring[j]);
      }
      if(!i || i===count) for(let j=2;j<ring.length;j++) indices.push(ring[0],ring[j-1],ring[j]);
      previous=ring;
      // Pairs of broad leaves break the clipped outline. Leave little space
      // between neighbouring blades so they read as shoots at walking height.
      for(let j=0;j<(high?9:4);j++) {
        const u=t+(random()-.5)*.32, side=j%2 ? -1 : 1;
        const n=offset+drift+side*w*(.32+.48*random()), y=top*(.985-.07*Math.abs(n-offset)/w);
        const angle=random()*Math.PI*2, length=(loose?.070:.048)*(1+random());
        for(const branch of [-1,1]) {
          const c=Math.cos(angle+branch*.7), s=Math.sin(angle+branch*.7), width=length*.24;
          const v=length*.5, h=.025+.036*random(), tint=rgb(j%3?'#8a9d6c':'#a6ad79');
          const base=vertex(point(u,n,y-.012),u,y,tint);
          const l=vertex(point(u+v*c-width*s,n+v*s+width*c,y+h),u+.05,y+.02,tint);
          const tip=vertex(point(u+length*c,n+length*s,y+h*1.4),u+.10,y+.05,tint);
          const r=vertex(point(u+v*c+width*s,n+v*s-width*c,y+h*.73),u+.05,y+.10,tint);
          indices.push(base,l,tip,base,tip,r);
        }
      }
    }
  }
  row(17.8,34.8,24.48,.79,1.59,false);
  row(31.55,34.85,23.42,.86,1.30,true);
  row(46.95,50.85,23.38,.86,2.39,true);
  row(49.30,54.10,23.12,1.01,3.18,true);
  row(52.25,56.04,23.55,.94,2.66,true);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(indices);
  g.computeVertexNormals(); g.computeBoundingSphere();
  const map=hedgeTexture(), material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,map});
  material.addEventListener('dispose',()=>map.dispose());
  const mesh=new THREE.Mesh(g,material); mesh.name='Iffley clipped hedge and loose shrubs';
  mesh.receiveShadow=true; mesh.castShadow=true; group.add(mesh);
  return material;
}

function gardenIron(group,point) {
  const bay=1.96,bays=7,n=25.51,up=new THREE.Vector3(0,1,0);
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshLambertMaterial({color:'#40483f'}),bays*12+1);
  const a=new THREE.Vector3(),b=new THREE.Vector3(),delta=new THREE.Vector3();
  const orientation=new THREE.Quaternion(),size=new THREE.Vector3(),matrix=new THREE.Matrix4();
  let count=0;
  function bar(start,end,width) {
    a.fromArray(start); b.fromArray(end); delta.subVectors(b,a);
    size.set(width,delta.length(),width); orientation.setFromUnitVectors(up,delta.normalize());
    mesh.setMatrixAt(count++,matrix.compose(a.lerp(b,.5),orientation,size));
  }
  for(let i=0;i<bays;i++) {
    const t=21.4+i*bay;
    for(const h of [.21,1.09]) bar(point(t,n,h),point(t+bay,n,h),.033);
    for(let j=i?1:0;j<=10;j++) {
      const post=j%10===0, u=t+bay*j/10;
      bar(point(u,n,-.036),point(u,n,post?1.32:1.23),post?.047:.021);
    }
  }
  mesh.name='Iffley garden ironwork'; mesh.receiveShadow=true; mesh.castShadow=true;
  mesh.computeBoundingSphere(); group.add(mesh);
}

function roadsideTrees(group,terrain,quality,initialSeason) {
  const sites=[
    {t:38.30,n:22.20,height:13.8,radius:7.20,yaw:1.24,bark:'#94846d',leafSpread:1.42},
    {t:52.25,n:23.13,height:5.8,radius:3.29,yaw:2.18,bark:'#827764',leafSpread:1.24},
  ].map(({t,n,...habit})=>{
    const [x,z]=at(t,n);
    return {...habit,x,z,ground:terrain.height(x,z)};
  });
  const tree=drawJuniorGardenTrees(group,sites,terrain,quality,'summer','Milham Ford roadside');
  const core=tree.canopy, matrix=new THREE.Matrix4(), scale=new THREE.Vector3(), centre=new THREE.Vector3();
  const rotation=new THREE.Quaternion();
  // Attach compound leaf sprays to the surfaces of the individual boughs.
  // Using the same instance matrices keeps them on their parent as buds open.
  const boughs=Array.from({length:core.count},(_,slot)=>{
    core.getMatrixAt(slot,matrix); matrix.decompose(centre,rotation,scale);
    const nearest=sites.reduce((a,b)=>Math.hypot(centre.x-a.x,centre.z-a.z)<Math.hypot(centre.x-b.x,centre.z-b.z)?a:b);
    return {form:0,slot,seed:slot+108,centerX:centre.x,centerZ:centre.z,ground:nearest.ground,height:nearest.height,
      spread:Math.sqrt(scale.x*scale.z)*.94};
  });
  const hash=(seed,channel)=>THREE.MathUtils.euclideanModulo(Math.sin(seed*91.31+channel*85.07)*4021.13,1);
  const leaves=canopyLeafLayer(boughs,[core.geometry],null,quality!=='low',hash);
  leaves.mesh.name='Milham Ford roadside fine leaf sprays';
  group.add(leaves.mesh);
  function setSeason(name) {
    tree.setSeason(name);
    leaves.mesh.visible=core.visible;
    if(core.visible) leaves.setSeason(name,{scale:name==='spring'?.43:name==='autumn'?.88:1},[core]);
  }
  setSeason(initialSeason);
  return {setSeason};
}

export function drawMilhamRoadside(scene,data,terrain,{quality='high',season='summer'}={}) {
  const group=new THREE.Group(); group.name='Milham Ford roadside planting';
  if(!data.mapFeatures?.some(f=>f.id==='milham-ford')) return {group,setSeason(){}};
  const point=(t,n,h)=>{
    const [x,z]=at(t,n);
    return [x,terrain.height(x,z)+h,z];
  };
  const verge=drawMilhamVerge(group,terrain,at,{quality,season});
  drawMilhamBrick(group,point);
  gardenIron(group,point);
  const hedge=hedges(group,point,quality!=='low');
  const tree=roadsideTrees(group,terrain,quality,season);
  function setSeason(name) {
    tree.setSeason(name);
    verge.setSeason(name);
    hedge.color.set(hedgeTints[name]??hedgeTints.summer);
  }
  hedge.color.set(hedgeTints[season]??hedgeTints.summer);
  scene.add(group);
  return {group,setSeason};
}
