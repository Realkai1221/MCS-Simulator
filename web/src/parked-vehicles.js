import * as THREE from 'three';
import {BOX, CYL, mergeParts, part} from './geom.js';

// Dimensions in metres. Width is the bodywork, overallWidth includes the mirrors.
// Cabin dimensions are the back/front glass limits at the waist, then at the roof.
const HATCH = {length:4.05, width:1.77, overallWidth:2.01, waist:.92, height:1.5,
  axle:1.24, tyre:.30, cabin:[-1.75,1.08,-1.43,.53], windows:2};
const ESTATE = {length:4.62, width:1.83, overallWidth:2.07, waist:.94, height:1.48,
  axle:1.39, tyre:.32, cabin:[-2.10,1.17,-1.91,.51], windows:3};
const MINIBUS = {length:6.45, width:2.03, overallWidth:2.31, waist:1.23, height:2.60,
  axle:1.88, tyre:.38, cabin:[-3.08,2.58,-3.04,1.98], windows:5};
const WHEEL = CYL(1,1,1,16);
const PAVEMENT = .045;
const rubber = '#262a2b', trim = '#393f42', alloy = '#aeb6b9';

function forEachModel(vehicles, visit) {
  let car = 0;
  for (const vehicle of vehicles) {
    const model = vehicle.type === 'minibus' ? MINIBUS : [HATCH, ESTATE][car++ % 2];
    visit(vehicle, model);
  }
}

function groundPoint(vehicle, u, v) {
  const c = Math.cos(vehicle.yaw), s = Math.sin(vehicle.yaw);
  return [vehicle.x + c*u + s*v, vehicle.z - s*u + c*v];
}

export function parkingObstacles(vehicles) {
  const obstacles = [];
  forEachModel(vehicles, (vehicle, model) => {
    const w = model.overallWidth/2, l = model.length/2;
    obstacles.push([[[-w,-l], [w,-l], [w,l], [-w,l]].map(([u,v]) => groundPoint(vehicle,u,v))]);
  });
  return obstacles;
}

// Fit the rigid chassis to the four measured wheel contacts. Residual height at
// each contact is taken up independently by the wheel on uneven paving.
function stance(vehicle, model, terrain) {
  const track = model.width/2 - .105;
  const wheels = [];
  for (const u of [-track,track]) for (const v of [-model.axle,model.axle]) {
    const [x,z] = groundPoint(vehicle,u,v);
    wheels.push({u,v,y:terrain.height(x,z) + PAVEMENT});
  }
  const base = wheels.reduce((sum,p) => sum+p.y,0)/4;
  const gradeX = wheels.reduce((sum,p) => sum+p.u*(p.y-base),0)/(4*track*track);
  const gradeZ = wheels.reduce((sum,p) => sum+p.v*(p.y-base),0)/(4*model.axle**2);
  const c = Math.cos(vehicle.yaw), s = Math.sin(vehicle.yaw);
  const front = new THREE.Vector3(s,gradeZ,c).normalize();
  const up = new THREE.Vector3(-c*gradeX-s*gradeZ,1,s*gradeX-c*gradeZ).normalize();
  const right = new THREE.Vector3().crossVectors(up,front).normalize();
  const frame = new THREE.Matrix4().makeBasis(right,up,front).setPosition(vehicle.x,base,vehicle.z);
  for (const wheel of wheels) wheel.travel = wheel.y - base - gradeX*wheel.u - gradeZ*wheel.v;
  return {frame,wheels};
}

function bodywork(model, paint, panel) {
  const l = model.length/2-.036, w = model.width/2, bus = model === MINIBUS;
  // The side sill follows the top half of each wheel, leaving open arches.
  const stations = [-l,-l+.12,model.cabin[1],l-.26,l-.10,l];
  for (const axle of [-model.axle, model.axle]) {
    for (const f of [-1,-.86,-.5,0,.5,.86,1]) stations.push(axle + f*(model.tyre+.045));
  }
  const rings = stations.sort((a,b) => a-b).map(z => {
    const dz = Math.abs(Math.abs(z) - model.axle), clearance = model.tyre+.045;
    const bottom = dz < clearance ? model.tyre + Math.sqrt(clearance**2 - dz**2) : model.tyre;
    const end = Math.max(0,(Math.abs(z)-l+.18)/.18);
    const bonnet = Math.max(0,(z-model.cabin[1])/(l-model.cabin[1]));
    const width = w - end*(bus ? .07 : .14) - .03*bonnet;
    const top = model.waist - .055*end - .16*bonnet**1.3;
    return [[-width+.065,bottom,z],[-width,bottom+.035,z],[-width,top-.095,z],[-width+.07,top,z],
      [width-.07,top,z],[width,top-.095,z],[width,bottom+.035,z],[width-.065,bottom,z]];
  });
  for (let i=1;i<rings.length;i++) {
    for (let j=0;j<8;j++) {
      const k=(j+1)%8;
      panel([rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k]],j===7 ? trim : paint);
    }
  }
  panel(rings[0],paint);
  panel(rings.at(-1).slice().reverse(),paint);
}

function glazing(model, paint, opaque, glass) {
  const [back,front,backRoof,frontRoof] = model.cabin;
  const bottom = model.waist-.018, top = model.height-.07;
  const wide = model.width/2-.085, narrow = wide*(model === MINIBUS ? .96 : .84);
  const sides = [];
  for (const sign of [-1,1]) {
    const face = [[sign*wide,bottom,back],[sign*wide,bottom,front],
      [sign*narrow,top,frontRoof],[sign*narrow,top,backRoof]];
    sides.push(face);
    opaque(face,paint);
    const count = model.windows;
    for (let i=0;i<count;i++) insetWindow(face,i/count+.012,(i+1)/count-.012,.09,.91,sign*.007,0,glass);
  }
  const [left,right] = sides;
  const rear = [right[0],left[0],left[3],right[3]];
  const windscreen = [left[1],right[1],right[2],left[2]];
  opaque(rear,paint); opaque(windscreen,paint);
  if (model===MINIBUS) {
    insetWindow(rear,.07,.48,.09,.87,0,-.01,glass);
    insetWindow(rear,.52,.93,.09,.87,0,-.01,glass);
  } else insetWindow(rear,.07,.93,.10,.92,0,-.01,glass);
  insetWindow(windscreen,.045,.955,.07,.94,0,.012,glass);

  const rim = [left[3],left[2],right[2],right[3]];
  const roof = rim.map(([x,y,z]) => [x*.92,y+.07,z>0 ? z-.055 : z+.055]);
  for (let i=0;i<4;i++) opaque([rim[i],roof[i],roof[(i+1)%4],rim[(i+1)%4]],paint);
  opaque(roof,paint);
}

function insetWindow(quad, start, end, sill, head, outX, outZ, glass) {
  function point(u,v) {
    return quad[0].map((a,i) => {
      const low = a+(quad[1][i]-a)*u;
      const high = quad[3][i]+(quad[2][i]-quad[3][i])*u;
      return low + v*(high-low) + (i===0 ? outX : i===2 ? outZ : 0);
    });
  }
  glass([point(start,sill),point(end,sill),point(end,head),point(start,head)],'#425b68');
}

function detailModel(model, paint, wheels, box, disc) {
  const w=model.width/2, l=model.length/2, bus=model===MINIBUS;
  for (const wheel of wheels) {
    const {u,v,travel}=wheel, side=Math.sign(u), y=model.tyre+travel;
    disc(u,y,v,model.tyre,.205,rubber);
    const face=u+side*.104;
    disc(face,y,v,model.tyre*.66,.012,alloy);
    disc(face+side*.008,y,v,model.tyre*.42,.009,'#465055');
    for (let i=0;i<5;i++) {
      const angle=i*2*Math.PI/5, offset=model.tyre*.27;
      box(face+side*.016,y+Math.cos(angle)*offset,v+Math.sin(angle)*offset,
        .012,model.tyre*.49,.033,alloy,angle);
    }
  }
  // A blank UK-style yellow rear plate and pale front plate carry no text.
  for (const end of [-1,1]) {
    box(0,model.tyre+.11,end*(l-.05),model.width*.83,.14,.086,trim);
    box(0,model.tyre+.16,end*(l-.009),.48,.105,.018,end<0 ? '#d6ad4f' : '#d9dad2');
    for (const side of [-1,1]) {
      const lamp=end>0 ? '#e4e6dc' : '#a83f40';
      box(side*w*.68,model.waist-(end>0 ? .315 : .205),end*(l-.014),bus && end<0 ? .13 : w*.39,
        bus && end<0 ? .30 : .13,.028,lamp);
    }
  }
  box(0,model.waist-.315,l-.023,w*.78,.095,.035,trim);
  const mirrorZ=model.cabin[1]-.27;
  for (const side of [-1,1]) {
    const reach=(model.overallWidth-model.width)/2;
    box(side*(w+.015),model.waist+.095,mirrorZ,.12,.045,.065,trim);
    box(side*(w+reach/2),model.waist+.13,mirrorZ,reach,.11,bus ? .20 : .16,paint);
    box(side*(w-.005),model.tyre+.065,0,.025,.075,2*(model.axle-model.tyre-.065),trim);
    // Shallow panel gaps and handles break up the body below the glazing.
    for (const door of bus ? [1.18,-.96] : [.12,-.87]) {
      const sill = model.tyre+.12;
      box(side*(w+.001),(.5*(sill+model.waist-.12)),door,.009,model.waist-.12-sill,.014,'#515659');
      box(side*w,model.waist-.13,door+.12,.014,.038,.14,trim);
    }
    if (bus) box(side*w,model.waist-.21,-1.58,.016,.04,1.26,'#798083');
  }
}

export function drawParkedVehicles(scene, terrain, vehicles) {
  if (!vehicles.length) return;
  const solids=[], windows=[];
  forEachModel(vehicles, (vehicle, model) => {
    const paint=vehicle.color ?? (model===MINIBUS ? '#e4e2d5' : '#677d88');
    const {frame,wheels}=stance(vehicle,model,terrain);
    const pieces=[];
    function box(x,y,z,sx,sy,sz,color,rx=0) {
      pieces.push(part(BOX,color,{x,y,z,sx,sy,sz,rx}));
    }
    function disc(x,y,z,r,width,color) {
      pieces.push(part(WHEEL,color,{x,y,z,sx:r,sy:width,sz:r,rz:Math.PI/2}));
    }
    const painted={positions:[],colors:[]}, glazed={positions:[],colors:[]};
    function panels(batch) {
      return (points,color) => {
        const rgb=new THREE.Color(color);
        for (let j=2;j<points.length;j++) for (const p of [points[0],points[j-1],points[j]]) {
          batch.positions.push(...p); batch.colors.push(rgb.r,rgb.g,rgb.b);
        }
      };
    }
    function surface(batch) {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(batch.positions,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3));
      g.computeVertexNormals();
      return g;
    }
    const opaque=panels(painted);
    bodywork(model,paint,opaque);
    glazing(model,paint,opaque,panels(glazed));
    detailModel(model,paint,wheels,box,disc);
    pieces.push(surface(painted));
    solids.push(mergeParts(pieces).applyMatrix4(frame));
    windows.push(surface(glazed).applyMatrix4(frame));
  });
  function add(parts,name,specular,shininess) {
    const material=new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,specular,shininess});
    const mesh=new THREE.Mesh(mergeParts(parts),material);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    scene.add(mesh);
  }
  add(solids,'Parked vehicle bodywork',0x25292a,38);
  add(windows,'Parked vehicle glazing',0x8498a3,65);
}
