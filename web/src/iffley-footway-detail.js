// Walking-scale detail for the public pavement alongside Big School and Science.
// Each piece uses the same kerb crossfall and survey surface as the footway.
import * as THREE from 'three';

const paint=new THREE.Color();

export function schoolFootwayFinish() {
  const xyz=[],colour=[],uv=[];
  // One grayscale tile holds the grain of a repair and the raised tread of
  // an iron cover. The third sample is plain for mortar, rims and leaf litter.
  function triangle(a,b,c,tint,texture) {
    paint.set(tint);
    // The two roundabout arms have opposite bearings; face every detail up.
    if((b[2]-a[2])*(c[0]-a[0])<(b[0]-a[0])*(c[2]-a[2])) [b,c]=[c,b];
    for(const p of [a,b,c]) {
      xyz.push(...p.slice(0,3));
      colour.push(paint.r,paint.g,paint.b);
      if(texture==='iron') uv.push(.5+p[3]*.46,.04+p[4]*.92);
      else if(texture==='patch') uv.push(.025+p[3]*.42,.04+p[4]*.92);
      else uv.push(.99,.5);
    }
  }
  function draw(point,start,end,fixtures,seed) {
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    // Local coordinates are distance along the street and distance from the
    // kerb. Keep repair and frame geometry independent of the walking mesh.
    function quad(s,d,length,width,tint,texture='plain',skew=0) {
      const p=[[0,0],[0,1],[1,1],[1,0]].map(([u,v])=>[
        ...point(s+(u-.5)*length+(v-.5)*skew,d+(v-.5)*width),u,v]);
      triangle(p[0],p[1],p[2],tint,texture); triangle(p[0],p[2],p[3],tint,texture);
    }
    for(const [s,d,length,width,iron] of fixtures) {
      quad(s,d,length+.16,width+.12,'#65635e','patch',.042);
      if(!iron) continue;
      quad(s,d,length,width,'#514f48');
      quad(s,d,length-.049,width-.043,'#79776b','iron');
      if(length>.8) quad(s,d,.018,width-.045,'#45463e');
    }
    // Short tar seams meander across the pavement, with some aggregate showing
    // through. Leaves tend to accumulate against the garden side of the walk.
    for(let s=start+2.8;s<end-1;s+=9+random()*6) {
      const deep=1.05+random()*.37, near=.27+random()*.36;
      let last=0;
      for(let j=0;j<5;j++) {
        const d=near+deep*j/5,next=near+deep*(j+1)/5;
        const shift=last+(random()-.5)*.10, w=.009+random()*.013;
        const corners=[point(s+last-w,d),point(s+last+w,d),point(s+shift+w,next),point(s+shift-w,next)];
        triangle(...corners.slice(0,3),'#67655e'); triangle(corners[0],corners[2],corners[3],'#67655e');
        last=shift;
      }
    }
    const tones=['#878061','#746b51','#8c805b','#8a7a55','#9e906a'];
    for(let s=start+1.8;s<end-.8;s+=2.6+random()*3.3) {
      for(let i=0;i<9;i++) {
        const along=s+(random()-.5)*1.5, back=random()**2*.51+.09;
        const mid=point(along,-back), wide=.017+random()*.025, len=wide*(1.65+.65*random());
        const a=random()*Math.PI, tx=Math.cos(a),tz=Math.sin(a);
        const leaf=(u,v)=>[mid[0]+tx*u-tz*v,mid[1]+.002,mid[2]+tz*u+tx*v];
        const tip=leaf(len,0),base=leaf(-len,0);
        const tint=tones[(random()*tones.length)|0];
        triangle(base,leaf(-len*.18,wide),tip,tint);
        triangle(base,tip,leaf(-len*.12,-wide*.92),tint);
      }
    }
  }
  function mesh() {
    if(!xyz.length) return;
    const w=128,h=64,texels=new Uint8Array(w*h*4);
    let seed=41268;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const grit=seed/4294967296;
      let shade=228+grit*26;
      if(x>61 && x<124) {
        const ridge=(x+2*y)%10,broken=(2*x-y+128)%16;
        shade=broken<10 && ridge<4 ? (ridge===0?153:253) : 205+grit*18;
      } else if(x>=124) shade=255;
      texels.set([shade,shade,shade,255],4*(y*w+x));
    }
    const map=new THREE.DataTexture(texels,w,h);
    map.magFilter=THREE.LinearFilter; map.minFilter=THREE.LinearMipmapLinearFilter;
    map.generateMipmaps=true; map.anisotropy=4; map.needsUpdate=true;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.computeVertexNormals(); geometry.computeBoundingSphere();
    const material=new THREE.MeshLambertMaterial({map,vertexColors:true,depthTest:false,depthWrite:false});
    const result=new THREE.Mesh(geometry,material);
    result.name='School pavement iron covers, asphalt repairs and leaf litter';
    result.renderOrder=-92.8; result.receiveShadow=true;
    return result;
  }
  return {draw,mesh};
}
