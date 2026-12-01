// St Hilda’s Riverside Pavilion by Gort Scott. OSM way 932829500 supplies the
// pentagonal footprint. The completed roof plan, section and photos are on
// PDF pages 1, 3, 5, 6 and 8 of the architect's published building study.
// https://gortscott.com/uploads/files/StHildasBS1_AJ_211118.pdf
// The council's flood condition sets a minimum finished floor of 58.28 m ODN.
// https://mycouncil.oxford.gov.uk/documents/s41071/17%2002537%20FUL%20-%20St%20Hildas%20College.pdf#page=40
// The March 2020 EA SP50nw survey already resolves the completed roof shape:
// perimeter near 63.4 m, roof hips near 65.8 m, central cap at 67.1 m ODN.
// The photographs govern the envelope and finishes; the bronze leaf pattern
// and short riverfront terrace are simplified at game scale.
import * as THREE from 'three';
import {ringOf} from './geom.js';
import {makeArt, seededRandom} from './world-art.js';

export const HILDAS_PAVILION_ID = 'w932829500';
const floorODN = 58.28, eaves = 5.14, hip = 7.53, cap = 8.82;
const bronze = '#55483f', frame = '#514842', stone = '#d6c7ab';
const at = ([x,z],y) => [x,y,z];
const mix = (a,b,t) => a.map((n,i)=>n+(b[i]-n)*t);

function elevation(a,b) {
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length;
  return {length, yaw:-Math.atan2(dz,dx),
    point:(u,y,out=0)=>[a[0]+dx*u+dz*out,y,a[1]+dz*u-dx*out]};
}

// Add parallel standing seams, clipping each line between the eave and the
// hips. On the long side the seams continue past the ends of the small lantern.
function zincRoof(art,ring,lantern) {
  const zinc=['#666362','#74706c','#6d6966','#656261','#74706d'];
  for(let i=0;i<5;i++) {
    const j=(i+1)%5,a=at(ring[i],eaves),b=at(ring[j],eaves);
    const c=at(lantern[j],hip),d=at(lantern[i],hip);
    art.surface([a,b,c,d],zinc[i]);
    art.surface([at(ring[i],eaves-.16),at(ring[j],eaves-.16),b,a],bronze);
    art.beam(a,d,.066,.066,'#635c55');
    const length=Math.hypot(b[0]-a[0],b[2]-a[2]),ux=(b[0]-a[0])/length,uz=(b[2]-a[2])/length;
    function projected(p) {return (p[0]-a[0])*ux+(p[2]-a[2])*uz;}
    const innerStart=projected(d),innerEnd=projected(c), gap=.64;
    for(let s=gap/2;s<length;s+=gap) {
      const begin=mix(a,b,s/length);
      const end=s<innerStart ? mix(a,d,s/innerStart) :
        s>innerEnd ? mix(b,c,(length-s)/(length-innerEnd)) : mix(d,c,(s-innerStart)/(innerEnd-innerStart));
      begin[1]+=.014;end[1]+=.014;
      art.beam(begin,end,.028,.028,'#7b7670');
    }

    const edge=elevation(lantern[i],lantern[j]), u=edge.length/2;
    art.surface([d,c,at(lantern[j],cap),at(lantern[i],cap)],'#493f37');
    art.box(...edge.point(u,cap-.072,.022),edge.length+.035,.145,.12,'#5c5148',[0,edge.yaw,0]);
    const n=Math.max(2,Math.round(edge.length/.98));
    for(let k=0;k<n;k++) {
      art.box(...edge.point((k+.5)*edge.length/n,(hip+cap)/2,.025),edge.length/n-.06,cap-hip-.30,.045,'#383532',[0,edge.yaw,0]);
    }
    for(let k=1;k<9;k++) {
      art.box(...edge.point(u,hip+.14+k*.112,.052),edge.length-.10,.025,.046,'#544a42',[0,edge.yaw,0]);
    }
  }
  art.surface(lantern.map(p=>at(p,cap)),'#655f59');
}

// A repeated original oak-leaf silhouette gives the bronze screen its fine
// perforation. Keeping the cutouts in one small texture avoids tiny geometry.
function oakScreenTexture() {
  const w=128, pixels=new Uint8Array(w*w*4).fill(255);
  const random=seededRandom(5237);
  for(let i=0;i<110;i++) {
    const cx=random()*w,cy=random()*w,angle=random()*Math.PI*2;
    const cs=Math.cos(angle),sn=Math.sin(angle),length=6+random()*6,width=2.8+random()*1.8;
    for(let dy=-13;dy<=13;dy++)for(let dx=-13;dx<=13;dx++) {
      const u=(dx*cs+dy*sn)/length, v=(-dx*sn+dy*cs)/width;
      if(Math.abs(u)>1) continue;
      const lobe=Math.sqrt(Math.max(0,1-u*u))*(.71+.29*Math.cos(11*u));
      if(Math.abs(v)<lobe) {
        const x=(Math.floor(cx)+dx+w)%w, y=(Math.floor(cy)+dy+w)%w;
        pixels[(y*w+x)*4+3]=0;
      }
    }
  }
  const tex=new THREE.DataTexture(pixels,w,w);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

function panels() {
  const positions=[],uvs=[];
  function add(points,w,h) {
    const uv=[[0,0],[w,0],[w,h],[0,h]];
    for(const k of [0,1,2,0,2,3]) {positions.push(...points[k]);uvs.push(...uv[k]);}
  }
  function mesh(group,name,material) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    g.computeVertexNormals();
    const m=new THREE.Mesh(g,material);m.name=name;m.receiveShadow=true;group.add(m);
    return m;
  }
  return {add,mesh};
}

// The 2020 terrain follows the former garden level below the new raised floor.
// Join the completed garden-side threshold to the measured ground over a short
// planted slope and the two paving approaches visible in the as-built plan.
function gardenApproach(art,ring,floor,terrain) {
  const offsets=[[-.35,-3.55],[1.15,-3.5],[3.6,-.15],[1.35,3.65],[-.12,3.75]];
  const triangles=[],outer=ring.map(([x,z],i)=>[x+offsets[i][0],z+offsets[i][1]]);
  const random=seededRandom(1893);
  for(let i=0;i<4;i++) {
    const j=i+1,len=Math.hypot(ring[j][0]-ring[i][0],ring[j][1]-ring[i][1]);
    const steps=Math.ceil(len/.85),bands=[0,.17,.42,.72,1];
    function point(s,t) {
      const p=mix(mix(ring[i],ring[j],s),mix(outer[i],outer[j],s),t);
      const ground=terrain?.height?.(...p)??0;
      const blend=t*t*(3-2*t);
      return [p[0],Math.max(ground+.016,floor-.017+(ground+.016-floor+.017)*blend)-floor,p[1]];
    }
    for(let n=0;n<steps;n++) for(let k=1;k<bands.length;k++) {
      const from=n/steps,to=(n+1)/steps,near=bands[k-1],far=bands[k];
      const a=point(from,near),b=point(to,near),c=point(to,far),d=point(from,far);
      const paved=i===3 || (i===2 && from>.28 && to<.62) || k===1;
      const kind=paved?'plain':'grass',colour=paved?'#ad9f8d':'#829061';
      for(const tri of [[a,b,c],[a,c,d]]) {
        art.surface(tri,colour,kind);
        triangles.push(tri);
      }
    }
    if(i===0 || i===3) {
      const s=i===0 ? 0 : 1;
      for(let k=1;k<bands.length;k++) {
        const a=point(s,bands[k-1]),b=point(s,bands[k]);
        const foot=p=>[p[0],Math.min(p[1]-.15,(terrain?.height?.(p[0],p[2])??0)-floor-.18),p[2]];
        art.surface([a,b,foot(b),foot(a)],'#b6aa91','rubble');
      }
    }
    if(i===3) continue;
    // Low beds of mixed grasses and ferns edge the garden elevations in
    // the completed photographs. Each blade shares the main planting batch.
    for(let k=0;k<steps;k++) {
      const s=(k+.2+random()*.6)/steps;
      if(i===2 && s>.26 && s<.65) continue;
      const [x,y,z]=point(s,.35+random()*.46),h=.19+random()*.30;
      for(let leaf=0;leaf<11;leaf++) {
        const angle=random()*Math.PI*2,dx=Math.cos(angle),dz=Math.sin(angle);
        const spread=h*(.32+random()*.60),w=.025+random()*.025;
        const a=[x-dz*w,y-.035,z+dx*w],b=[x+dz*w,y-.035,z-dx*w];
        const mid=[x+dx*spread*.46,y+h*.64,z+dz*spread*.46];
        const tip=[x+dx*spread,y+h*(.7+.3*random()),z+dz*spread];
        art.surface([a,b,mid],['#627146','#75824c','#919454'][leaf%3],'grass');
        art.surface([a,mid,tip],['#83925c','#687b4e','#999d60'][leaf%3],'grass');
      }
    }
  }
  return (x,z)=>{
    if(x < -75 || x > -51 || z < 98 || z > 128) return undefined;
    for(const [a,b,c] of triangles) {
      const ex=b[0]-a[0],ez=b[2]-a[2],fx=c[0]-a[0],fz=c[2]-a[2];
      const dx=x-a[0],dz=z-a[2],det=ex*fz-fx*ez;
      const u=(dx*fz-fx*dz)/det,v=(ex*dz-dx*ez)/det;
      if(u>=-1e-7 && v>=-1e-7 && u+v<=1+1e-7) return floor+a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
    }
    return undefined;
  };
}

export function drawHildasPavilion(scene,data,terrain) {
  const building=data.buildings.find(b=>b.id===HILDAS_PAVILION_ID);
  if(!building) return null;
  const raw=ringOf(building.r[0]);
  if(raw.length!==5) return null;
  // Start at the NW corner and run clockwise on the north-up map. Do not
  // depend on which of the five corners OSM used to start the way.
  let start=0;
  for(let i=1;i<5;i++) if(Math.hypot(raw[i][0]+70.2,raw[i][1]-103.7)<Math.hypot(raw[start][0]+70.2,raw[start][1]-103.7)) start=i;
  const clockwise=raw.reduce((s,p,i)=>s+p[0]*raw[(i+1)%5][1]-p[1]*raw[(i+1)%5][0],0)>0;
  const ring=Array.from({length:5},(_,i)=>raw[(start+(clockwise?i:5-i))%5]);
  const group=new THREE.Group();group.name="St Hilda’s Riverside Pavilion";
  group.position.y=Number.isFinite(terrain?.metadata?.datumODN) ? floorODN-terrain.metadata.datumODN :
    (terrain?.height?.(-58,113)??0)+.12;
  const art=makeArt(group), windows=panels(), screens=panels();
  // The lantern is on the northern half of the roof, above the main room.
  const lantern=[[-65.12,107.30],[-63.02,106.83],[-61.17,109.05],[-62.86,111.66],[-65.88,110.39]];
  zincRoof(art,ring,lantern);
  art.surface(ring.map(p=>at(p,-.005)),'#a89882');
  // A warm soffit can be seen through the two clear sides.
  art.surface(ring.map(p=>at(p,eaves-.26)),'#b7aa96');

  // The narrow river walk, rail and retaining face occupy the same closed
  // footprint as the building collider. The garden-facing glazing is closer
  // to the model edge than the recessed river doors.
  const bays=[3,4,6,4,6],centre=[-64.7,111.7];
  const glassRing=ring.map((p,i)=>mix(p,centre,[.13,.03,.03,.03,.115][i]));
  for(let i=0;i<5;i++) {
    const j=(i+1)%5,outer=elevation(ring[i],ring[j]), f=elevation(glassRing[i],glassRing[j]);
    const blocks=bays[i],cell=f.length/blocks;
    const block=(u,y,out,w,h,d,c)=>art.box(...f.point(u,y,out),w,h,d,c,[0,f.yaw,0]);
    const rect=(from,to,low,high,out)=>[f.point(from,low,out),f.point(to,low,out),f.point(to,high,out),f.point(from,high,out)];
    art.surface([outer.point(0,-3.8),outer.point(outer.length,-3.8),outer.point(outer.length,0),outer.point(0,0)],'#b6aa91','rubble');
    art.surface([at(ring[i],-.035),at(ring[j],-.035),at(glassRing[j],-.035),at(glassRing[i],-.035)],'#ada596');
    for(let k=0;k<blocks;k++) {
      const u=k*cell,mid=u+cell/2;
      // The backing to the southeast service bays is opaque in the built
      // photographs. The remaining sides have full-height glass.
      const solid=(i===2&&k>=3)||(i===3&&k<2);
      if(solid) {
        art.surface(rect(u,u+cell,-.01,eaves-.14,-.06),k%2?'#806f60':'#74675b','masonry');
        if(i===2 && k===4) block(mid,1.09,.004,.91,2.18,.08,bronze);
      } else {
        windows.add(rect(u,u+cell,.045,eaves-.62,-.065),1,1);
        block(mid,eaves/2,-.015,.069,eaves-.10,.13,frame);
        block(mid,2.18,-.015,cell,.10,.13,frame);
        block(mid,.075,-.02,cell,.095,.14,frame);
        if(i===4 || (i===3&&k>=2)) {
          for(const offset of [-.075,.075]) block(mid+offset,1.00,.085,.025,.38,.045,'#a69b88');
        }
      }
      const screen=(i===4&&k<3)||(i===3&&k>=2);
      if(screen) {
        for(const side of [0,1]) {
          const l=u+.11+side*cell/2, r=u+(side+1)*cell/2-.065;
          screens.add(rect(l,r,2.26,eaves-.68,.018),(r-l)/.72,(eaves-2.94)/.72);
        }
      }
      block(mid,eaves-.385,-.02,cell,.55,.15,bronze);
      if(!solid) {
        const count=Math.max(7,Math.round(cell/.17));
        for(let n=0;n<count;n++) block(u+(n+.5)*cell/count,eaves-.385,.07,.044,.56,.19,'#796d5e');
      }
      // The principal fins are deep precast blades with a pale exposed nose.
      block(u+.03,eaves/2,.102,.17,eaves,.34,stone);
      block(u+.03,eaves/2,.278,.157,eaves-.03,.022,'#ddd0b8');
    }
    if(i!==4) continue;
    const balustrade=(u,y,w,h,d,colour)=>art.box(...outer.point(u,y,-.09),w,h,d,colour,[0,outer.yaw,0]);
    balustrade(outer.length/2,1.02,outer.length,.055,.055,frame);
    balustrade(outer.length/2,.11,outer.length,.04,.045,frame);
    const bars=Math.ceil(outer.length/.16);
    for(let k=0;k<=bars;k++) balustrade(outer.length*k/bars,.54,k%10===0?.05:.023,.93,.03,frame);
    // The permeable river wall is visible from the opposite bank. Express its
    // two darker bands of staggered openings at the northern end.
    for(let row=0;row<5;row++) for(let k=0;k<26;k++) {
      const u=outer.length*.48+k*.302+(row%2)*.151;
      if(u>=outer.length-.18) continue;
      art.box(...outer.point(u,-.42-row*.21,.012),.148,.118,.027,'#5d5648',[0,outer.yaw,0]);
    }
  }
  group.userData.groundHeightAt=gardenApproach(art,ring,group.position.y,terrain);
  art.finish();
  const glass=new THREE.MeshPhongMaterial({color:'#687b79',specular:'#bcc7c6',shininess:85,
    transparent:true,opacity:.54,side:THREE.DoubleSide,depthWrite:false});
  windows.mesh(group,'Pavilion glazing',glass);
  const screenMat=new THREE.MeshLambertMaterial({color:'#7d6c55',map:oakScreenTexture(),
    alphaTest:.48,side:THREE.DoubleSide});
  screens.mesh(group,'Pavilion oak-leaf bronze screens',screenMat);
  scene.add(group);
  return group;
}
