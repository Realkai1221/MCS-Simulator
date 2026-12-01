// Existing external works, Walters & Cohen PD-0020 (topographic survey, July 2025).
// The plan is rotated. Coordinates below use the game's east/south metre grid.
// https://docs.planning.org.uk/20250915/8/T0XAKKMFLGA00/mqkmpgfufp7td765.pdf
// Photos on pp. 6–7 show the stone flags, yellow nosings and dark metal handrails.
// https://mycouncil.oxford.gov.uk/mgConvert2PDF.aspx?ID=87926
import * as THREE from 'three';
import { makeArt } from './world-art.js';
import { createGroundIndex } from './walkable-ground.js';

const mix = (a,b,t) => a+(b-a)*t;
const flags = ['#a19a8d','#aba399','#a69f94','#a8a195'];

// A repeating joint texture keeps individual flags legible at walking height.
// Mipmaps let the fine joints disappear naturally in the aerial view.
function pavingMaterial() {
  const size=64, pixels=new Uint8Array(size*size*4);
  for (let z=0;z<size;z++) for (let x=0;x<size;x++) {
    const i=(z*size+x)*4;
    const value=x===0 || z===0 ? 138 : x===1 || z===1 ? 218 : 249+(x*7+z*3)%7;
    pixels.set([value,value,value,255],i);
  }
  const joints=new THREE.DataTexture(pixels,size,size);
  joints.wrapS=joints.wrapT=THREE.RepeatWrapping;
  joints.magFilter=THREE.LinearFilter;
  joints.minFilter=THREE.LinearMipmapLinearFilter;
  joints.generateMipmaps=true;
  joints.anisotropy=4;
  joints.needsUpdate=true;
  return new THREE.MeshLambertMaterial({map:joints,vertexColors:true,side:THREE.DoubleSide});
}

function makeGround(group,terrain) {
  const positions=[], colors=[], uvs=[];
  const {indexFace,heightAt}=createGroundIndex();
  const blank=[[.5,.5],[.5,.5],[.5,.5],[.5,.5]];

  function quad(points,col,uv=blank,walkable=false) {
    const tint=new THREE.Color(col);
    for(const ids of [[0,1,2],[0,2,3]]) {
      const [a,b,c]=ids.map(i=>points[i]);
      if(walkable) indexFace(a,b,c);
      // Top faces are wound upwards, regardless of the surveyed strip direction.
      if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<0) ids.reverse();
      for(const i of ids) {
        positions.push(...points[i]); colors.push(tint.r,tint.g,tint.b); uvs.push(...uv[i]);
      }
    }
  }

  // A strip is described by pairs of plan points [x,z,optional finished y].
  // Survey-following flags use the DTM. Fixed levels grade a ramp or landing.
  function pave(sections,palette=flags,jointed=true) {
    let run=0;
    for(let i=1;i<sections.length;i++) {
      const [left,right]=sections[i-1], [nextLeft,nextRight]=sections[i];
      const length=(Math.hypot(nextLeft[0]-left[0],nextLeft[1]-left[1])+
                    Math.hypot(nextRight[0]-right[0],nextRight[1]-right[1]))/2;
      const width=Math.max(Math.hypot(right[0]-left[0],right[1]-left[1]),
                           Math.hypot(nextRight[0]-nextLeft[0],nextRight[1]-nextLeft[1]));
      const rows=Math.max(1,Math.ceil(length/.70)), cols=Math.max(1,Math.round(width/.85));
      function point(t,v) {
        const x=mix(mix(left[0],right[0],v),mix(nextLeft[0],nextRight[0],v),t);
        const z=mix(mix(left[1],right[1],v),mix(nextLeft[1],nextRight[1],v),t);
        const survey=terrain.height(x,z)+.06;
        const y=mix(mix(left[2]??survey,right[2]??survey,v),
                    mix(nextLeft[2]??survey,nextRight[2]??survey,v),t);
        return [x,y,z];
      }
      for(let row=0;row<rows;row++) for(let col=0;col<cols;col++) {
        const a=row/rows,b=(row+1)/rows, l=col/cols,r=(col+1)/cols;
        const colour=palette[(run+row+col*3)%palette.length];
        const uv=jointed ? [[col,0],[col,1],[col+1,1],[col+1,0]] : blank;
        quad([point(a,l),point(b,l),point(b,r),point(a,r)],colour,uv,true);
      }
      run+=rows;
    }
  }
  function flight({bottom,top,width,low,high,count,striped=false}) {
    const dx=top[0]-bottom[0],dz=top[1]-bottom[1], length=Math.hypot(dx,dz);
    const along=(t,v,y)=>[bottom[0]+t*dx-v*dz/length,y,bottom[1]+t*dz+v*dx/length];
    const half=width/2, joints=Math.max(2,Math.round(width/.72));
    const treadUV=[[0,.04],[0,.94],[joints,.94],[joints,.04]];
    for(let i=0;i<count;i++) {
      const t=i/count,end=(i+1)/count, y=mix(low,high,end),prev=mix(low,high,t);
      const nose=striped?t+.055/length:t;
      const across=(start,finish,h)=>[along(start,-half,h),along(finish,-half,h),along(finish,half,h),along(start,half,h)];
      quad([along(t,-half,prev),along(t,-half,y),along(t,half,y),along(t,half,prev)],'#817b72');
      if(striped) {
        quad(across(t,nose,y),'#d6ad4d',blank,true);
        quad([along(t,-half,y-.026),along(t,-half,y),along(t,half,y),along(t,half,y-.026)]
          .map(([x,h,z])=>[x-dx/length*.001,h,z-dz/length*.001]),'#c6a044');
      }
      quad(across(nose,end,y),i%2?'#aba499':'#a69f92',treadUV,true);
      for(const v of [-half,half]) {
        quad([along(t,v,low-.04),along(t,v,y),along(end,v,y),along(end,v,low-.04)],'#928b80');
      }
    }
    quad([along(1,-half,low-.04),along(1,-half,high),along(1,half,high),along(1,half,low-.04)],'#928b80');
  }
  function finish() {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,pavingMaterial());
    mesh.name='Big School walkable paving';
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  return {pave,flight,heightAt,finish};
}

function drawSciencePassage(art,ground,terrain,hall) {
  // Follow the hall's mapped courtyard wall from its 1928 end toward Iffley.
  const length=Math.hypot(16.6,10.2), dx=16.6/length, dz=-10.2/length;
  function plan(u,v,y) { return [18.7+u*dx-v*dz,65.1+u*dz+v*dx,y]; }
  // The landmark walls are slightly inset from the mapped roof outline.
  // Register the paving edge and rail brackets to the actual exterior face.
  hall?.updateWorldMatrix(true,true);
  const ray=new THREE.Raycaster();
  function hallFace(u) {
    const [x,z]=plan(u,1);
    ray.set(new THREE.Vector3(x,terrain.height(x,z)+1.35,z),new THREE.Vector3(dz,0,-dx));
    ray.far=1.85;
    const hit=hall && ray.intersectObject(hall,true)[0];
    return hit ? 1-hit.distance : -.16;
  }
  const section=(u,right,y)=>[plan(u,hallFace(u)-.015,y),plan(u,right,y)];
  const railPoint=(u,v,y)=>{const [x,z]=plan(u,v);return [x,y,z];};

  // PD-0020 puts the first riser 12.6 m along the hall and gives 59.78 and
  // 60.64 m ODN at the landings. Fit the width to the narrower OSM wall gap.
  const start=12.60, end=14.42;
  const left=Math.min(hallFace(start),hallFace(end))-.015, right=2.25;
  const centre=(left+right)/2, width=right-left;
  // The 2 m DTM smooths the foot of the flight into the hill. Use the
  // higher edge there so the survey terrain cannot show through the flags.
  const [footX,footZ]=plan(start,.05);
  const low=terrain.height(footX,footZ)+.08;
  const high=low+.86;
  ground.pave([
    [[18.62,65.23],[17.65,66.48]],
    section(1.35,2.18),section(5.5,2.52),section(9.65,2.15),
    [plan(start,left,low),plan(start,right,low)],
  ]);
  ground.flight({bottom:plan(start,centre),top:plan(end,centre),width,low,high,count:6,striped:true});
  ground.pave([
    [plan(end,left,high),plan(end,right,high)],
    section(17.5,2.35,high),section(19.6,2.40),
    [plan(23.6,-.14),plan(23.6,2.4)],
  ]);

  // Brackets and bent returns run back to each wall beneath the grip.
  for(const [v,wall] of [[left+.13,left-.035],[right-.13,right+.16]]) {
    const grip=(u)=>low+.86+.86*Math.max(0,Math.min(1,(u-start)/(end-start)));
    const stops=[start-.26,start,end,end+.28];
    for(let i=1;i<stops.length;i++) {
      const a=stops[i-1],b=stops[i];
      art.beam(railPoint(a,v,grip(a)),railPoint(b,v,grip(b)),.047,.047,'#393735');
    }
    for(const u of [stops[0],(start+end)/2,stops[3]]) {
      const y=grip(u);
      art.beam(railPoint(u,v,y),railPoint(u,v,y-.08),.037,.037,'#3d3a36');
      art.beam(railPoint(u,v,y-.08),railPoint(u,wall,y-.08),.033,.033,'#3d3a36');
    }
  }
  // Five narrow steps alongside the hall face the courtyard. The upper
  // threshold is unlabelled, so only the external flight is represented.
  const foot=terrain.height(...plan(2,.68).slice(0,2))+.075;
  const smallLeft=hallFace(2.6)-.015, smallCentre=(1.20+smallLeft)/2;
  ground.flight({bottom:plan(1.96,smallCentre),top:plan(3.20,smallCentre),width:1.20-smallLeft,
    low:foot,high:foot+.66,count:5});
}

// Existing Cowley Place approach. The utility survey marks six steps, a separate
// concrete ramp beside them, a lower flagged apron and planting by the gate.
// A short stretch of raised paving below the foyer's projecting window bay.
// Its outer brick edge and planted pots are visible from the public pavement.
function drawFoyerTerrace(art,ground,terrain) {
  const sections=[
    [[14.84,34.80],[19.55,35.48]], [[12.78,39.22],[16.55,40.73]],
    [[9.95,46.50],[14.55,47.91]],
  ].map(([front,back])=>{
    const finish=Math.max(terrain.height(...front)+.76,terrain.height(...back)+.10);
    return [[...front,finish],[...back,finish]];
  });
  ground.pave(sections,['#96978a','#929386','#9b9c90']);
  const iron='#373d38';
  const rails=(a,b)=>{
    const [ax,az,ay]=a,[bx,bz,by]=b;
    const p=(t,h)=>[mix(ax,bx,t),mix(ay,by,t)+h,mix(az,bz,t)];
    art.surface([p(0,-.04),p(1,-.04),[bx,terrain.height(bx,bz)-.07,bz],
      [ax,terrain.height(ax,az)-.07,az]],'#807b66','brick');
    art.beam(p(0,-.035),p(1,-.035),.20,.11,'#8b8874');
    for(const h of [.23,.81]) art.beam(p(0,h),p(1,h),.036,.035,iron);
    const pickets=Math.ceil(Math.hypot(bx-ax,bz-az)/.18);
    for(let i=0;i<pickets;i++) {
      const t=i/pickets, size=i%9===0 ? .052 : .026;
      art.beam(p(t,0),p(t,i%9===0 ? .99 : .93),size,size,iron);
    }
  };
  for(let i=1;i<sections.length;i++) rails(sections[i-1][0],sections[i][0]);
  // End returns close the visible sides of the grade change.
  for(const [front,back] of [sections[0],sections.at(-1)]) {
    const [x,z,h]=front,[bx,bz,bh]=back;
    art.surface([[x,h,z],[bx,bh,bz],[bx,terrain.height(bx,bz)-.06,bz],
      [x,terrain.height(x,z)-.06,z]],'#807b66','brick');
  }
  for(const [index,fraction] of [[0,.38],[1,.52]]) {
    const [af,ab]=sections[index],[bf,bb]=sections[index+1];
    const x=mix(mix(af[0],ab[0],.56),mix(bf[0],bb[0],.56),fraction);
    const z=mix(mix(af[1],ab[1],.56),mix(bf[1],bb[1],.56),fraction);
    const y=mix(af[2],bf[2],fraction);
    art.add('round',x,y+.22,z,.26,.44,.26,'#a46f55');
    art.add('round',x,y+.44,z,.295,.08,.295,'#ad795b');
    art.add('round',x,y+.78,z,.036,.66,.036,'#736654');
    for(const [dx,dy,dz,r] of [[-.15,1.17,0,.27],[.14,1.23,.06,.28],[.03,1.41,-.09,.23]]) {
      art.add('leaf',x+dx,y+dy,z+dz,r,r*.9,r,'#597247');
    }
  }
}

function drawCowley(art, ground, terrain, data) {
  const measured = !!terrain.bounds;
  const road = data.roads.find(r => r.id === 'w89477744');
  const halfPavement = road ? road.w/2 + (road.street ? 2.25 : 3) : 6.75;
  // At the gate the pavement follows the east side of a straight road segment.
  // Terminate the apron just inside its outer edge so both street layouts meet.
  function pavementEdge(z) {
    const line = road?.p ?? [-2.7,57.4,-8.1,113.8];
    for (let i=2;i<line.length;i+=2) {
      const [x0,z0,x1,z1]=line.slice(i-2,i+2);
      if (z<Math.min(z0,z1) || z>Math.max(z0,z1) || z0===z1) continue;
      const slope=(x1-x0)/(z1-z0);
      return [x0 + slope*(z-z0) + (halfPavement-.10)*Math.hypot(1,slope),z];
    }
    return [3.8,z];
  }
  const concrete = ['#a6a195'];
  const bottom = [8.93,56.90], top = [9.47,54.83], width = 2.02;
  // The smoothed DTM crosses the low hall-side corner of the actual flight.
  // Keep the surveyed 0.89 m rise, raising the set of treads 0.26 m to clear it.
  const low = measured ? 5.00 : .065, high = low+.89;
  const rampLow = measured ? 4.82 : .065, rampHigh = rampLow+.80;
  const groundY = (x,z) => terrain.height(x,z)+.06;
  function cross(center, along, span, level) {
    const run = Math.hypot(...along), x = -along[1]*span/(2*run), z = along[0]*span/(2*run);
    return [[center[0]-x,center[1]-z,level],[center[0]+x,center[1]+z,level]];
  }
  const direction=[top[0]-bottom[0],top[1]-bottom[1]];
  const foot=cross(bottom,direction,width,low), head=cross(top,direction,width,high);
  const rampFoot=[[5.82,59.28,rampLow],[6.53,59.48,rampLow]];
  const rampHead=[[7.43,53.53,rampHigh],[8.14,53.73,rampHigh]];
  const finish = p => p[2] ?? groundY(p[0],p[1]);
  function skirt(a,b,tint) {
    art.surface([[a[0],finish(a),a[1]],[b[0],finish(b),b[1]],
      [b[0],Math.min(finish(b)-.08,terrain.height(b[0],b[1])-.04),b[1]],
      [a[0],Math.min(finish(a)-.08,terrain.height(a[0],a[1])-.04),a[1]]],tint,'masonry');
  }

  const threshold=[4.62,60.15], inward=[.38,.09], thresholdWidth=2.47;
  const thresholdTop=[threshold[0]+inward[0],threshold[1]+inward[1]];
  const gateLow=measured ? 4.45 : .06, gateHigh=measured ? 4.60 : .085;
  // The first point of each section is the northern, hall-side edge of the route.
  const gateStart=cross(threshold,inward,thresholdWidth,gateLow);
  const gateEnd=cross(thresholdTop,inward,thresholdWidth,gateHigh);
  ground.pave([[pavementEdge(gateStart[0][1]),pavementEdge(gateStart[1][1])],gateStart]);
  ground.flight({bottom:threshold,top:thresholdTop,width:thresholdWidth,low:gateLow,high:gateHigh,count:1});

  // The route fans out in front of the foot of the stair, then contracts at
  // the actual gap between Big School and the 1928 Building.
  const bend=[9.79,58.61];
  // The coarser rendered terrain cuts across this DTM depression beside the
  // 1928 wall. Carry a shallow crown through those two sections of flagging.
  const raisedFlag=(x,z)=>[x,z,groundY(x,z)+(measured ? .075 : 0)];
  ground.pave([gateEnd,[rampFoot[0],[5.44,61.85]],[rampFoot[1],[6.65,62.11]],
    [bend,[9.44,63.26]],[raisedFlag(12.47,60.63),raisedFlag(12.17,64.22)],
    [raisedFlag(15.38,62.75),raisedFlag(14.77,64.37)],[[18.62,65.23],[17.65,66.48]]]);
  ground.pave([[rampFoot[1],bend],foot.map(p=>[p[0],p[1],Math.max(low,groundY(p[0],p[1]))])]);
  ground.flight({bottom,top,width,low,high,count:6});
  ground.pave([rampFoot,rampHead],concrete,false);
  skirt(rampFoot[0],rampHead[0],'#968875');
  skirt(rampFoot[1],rampHead[1],'#988c79');

  // The top of the ramp opens sideways onto the same landing as the steps.
  const upper=[head,[rampHead[1],[10.81,54.11,high]],[rampHead[0],[11.02,53.51,high]],
    [[8.48,52.08,measured ? 5.45 : .68],[11.24,52.50,measured ? 5.80 : .73]],
    [[9.69,49.38],[11.97,49.87]]];
  ground.pave(upper);
  skirt(head[0],rampHead[1],'#968875');
  skirt(rampHead[0],upper[3][0],'#968875');
  skirt(upper[3][0],upper[4][0],'#968875');

  // Low dark tubular rail at the free side of the flight. The low wall below
  // and the planted patch are both visible in the committee's Cowley-side photo.
  const railPoint=(p,y)=>[p[0]+.07,y,p[1]+.02];
  const first=railPoint(foot[0],low+.90), last=railPoint(head[0],high+.90);
  art.beam(railPoint(foot[0],low),first,.045,.045,'#41463e');
  art.beam(railPoint(head[0],high),last,.045,.045,'#41463e');
  art.beam(first,last,.048,.048,'#41463e');
  const bed=[[4.56,57.39],[6.05,57.82],[5.76,59.03],[4.24,58.63]];
  art.surface(bed.map(([x,z])=>[x,terrain.height(x,z)+.047,z]),'#766b54');
  for(let i=0;i<bed.length;i++) {
    const [x,z]=bed[i], [nx,nz]=bed[(i+1)%bed.length];
    art.beam([x,groundY(x,z),z],[nx,groundY(nx,nz),nz],.10,.11,'#867567');
  }
  const blades=['#777a49','#899362','#5e7248','#ac9863'];
  for(const [x,z,size] of [[4.77,57.72,.29],[5.12,57.89,.40],[5.69,58.34,.32],
                           [4.64,58.39,.23],[5.23,58.54,.30]]) {
    const y=terrain.height(x,z)+.065;
    for(let i=0;i<15;i++) {
      const angle=i*2.40+x, dx=Math.cos(angle),dz=Math.sin(angle);
      const reach=size*(.44+(i%4)*.13), h=size*(.78+(i%3)*.14);
      art.surface([[x+.032*dz,y,z-.032*dx],[x-.032*dz,y,z+.032*dx],
        [x+.43*reach*dx,y+.80*h,z+.43*reach*dz],[x+reach*dx,y+h,z+reach*dz]],blades[i%4]);
    }
  }
  // A player can use either route and pass the ends of the freestanding rail.
  // Test their circular footprint against the same segment that was drawn.
  const ax=last[0]-first[0], az=last[2]-first[2], length2=ax*ax+az*az;
  return (x,z,radius)=>{
    const r=radius+.024;
    if(x<Math.min(first[0],last[0])-r || x>Math.max(first[0],last[0])+r ||
       z<Math.min(first[2],last[2])-r || z>Math.max(first[2],last[2])+r) return false;
    const u=Math.max(0,Math.min(1,((x-first[0])*ax+(z-first[2])*az)/length2));
    return (x-first[0]-u*ax)**2+(z-first[2]-u*az)**2<=r*r;
  };
}

export function drawBigSchoolForecourt(scene,data,terrain) {
  if (!data.buildings.some(record=>record.id==='w130878465')) return {heightAt:()=>undefined,blocksRail:()=>false};
  const group=new THREE.Group();
  group.name='Big School forecourt';
  const art=makeArt(group), ground=makeGround(group,terrain);
  drawSciencePassage(art,ground,terrain,scene.getObjectByName('w130878465 big-school'));
  const blocksRail=drawCowley(art,ground,terrain,data);
  drawFoyerTerrace(art,ground,terrain);
  ground.finish();
  art.finish();
  scene.add(group);
  return {heightAt:ground.heightAt,blocksRail};
}
