import * as THREE from 'three';
import {buildingUniforms} from './geom.js';

const glazingSky = {value: new THREE.Color('#a4bdcb')};
// Same warm emission and full-night intensity as the Oxford street lamps.
const lanternGlow = {value: new THREE.Color('#ffcf86').multiplyScalar(2.2)};
export function updateGlazing(environment) {
  glazingSky.value.copy(environment.uniforms.horizon.value);
}

// Batch repeated pieces (windows, foliage, rails) by shape, not by building.
export function makeArt(scene) {
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  const shapes = {
    box: new THREE.BoxGeometry(1, 1, 1),
    round: new THREE.CylinderGeometry(1, 1, 1, 12),
    hex: new THREE.CylinderGeometry(1, 1, 1, 6),
    cone: new THREE.ConeGeometry(1, 1, 8),
    crown: new THREE.IcosahedronGeometry(1, 1),
    leaf: new THREE.IcosahedronGeometry(1, 0),
    tip: new THREE.ConeGeometry(1, 1, 4),
    disc: new THREE.CylinderGeometry(1, 1, 1, 20)
  };
  const batches = new Map();
  const materials = {
    plain: new THREE.MeshLambertMaterial({ flatShading: true }),
    masonry: new THREE.MeshLambertMaterial({ flatShading: true }),
    brick: new THREE.MeshLambertMaterial({ flatShading: true }),
    rubble: new THREE.MeshLambertMaterial({ flatShading: true }),
    slate: new THREE.MeshLambertMaterial({ flatShading: true }),
    timber: new THREE.MeshLambertMaterial(),
    glass: new THREE.MeshPhongMaterial({shininess: 80, specular: 0x6f8690}),
    'stained-glass': new THREE.MeshPhongMaterial({shininess: 42, specular: 0x343e41}),
    grass: new THREE.MeshLambertMaterial({ flatShading: true }),
    water: new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 38, specular: 0x71b9b3 }),
  };
  const noise = `
    float artHash(vec2 p) { return fract(sin(mod(dot(p,vec2(7.13,47.7)), 120.0))*4375.231); }
    float laidCourse(vec2 p, vec2 size, float contrast) {
      vec2 cell=p/size;
      cell.x += mod(floor(cell.y),2.0)*.5;
      vec2 edge = min(fract(cell),1.0-fract(cell));
      vec2 filterWidth = min(max(fwidth(cell), vec2(.013)),vec2(.45));
      vec2 mortar = 1.0-smoothstep(vec2(.025)-filterWidth,vec2(.025)+filterWidth,edge);
      float visibility = 1.0-smoothstep(.2,.85,max(fwidth(cell.x),fwidth(cell.y)));
      return 1.0 + visibility*(contrast*(artHash(floor(cell))-.5)+.1*max(mortar.x,mortar.y));
    }`;
  for (const kind of ['masonry', 'brick', 'rubble', 'slate', 'grass','water','timber','glass','stained-glass']) {
    const material = materials[kind];
    material.customProgramCacheKey = () => 'mcs-surface-' + kind;
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 artPos;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        #ifdef USE_INSTANCING
          artPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
        #else
          artPos = (modelMatrix * vec4(transformed, 1.)).xyz;
        #endif
        #include <project_vertex>`);
      let effect;
      if (kind === 'masonry') effect = `
        vec3 n=abs(normalize(cross(dFdx(artPos),dFdy(artPos))));
        vec2 uv=n.y>.7?artPos.xz:(n.x>n.z?artPos.zy:artPos.xy);
        diffuseColor.rgb *= laidCourse(uv,vec2(.54,.23),.16);`;
      else if (kind === 'brick') effect = `
        vec3 n=normalize(cross(dFdx(artPos),dFdy(artPos)));
        vec2 along=vec2(n.z,-n.x);
        vec2 uv=abs(n.y)>.7?artPos.xz:vec2(dot(artPos.xz,along),artPos.y);
        diffuseColor.rgb *= laidCourse(uv,vec2(.225,.075),.24);`;
      else if (kind === 'rubble') effect = `
        vec3 n=abs(normalize(cross(dFdx(artPos),dFdy(artPos))));
        // Cowley Place has an exact 45-degree wall. Break the tie consistently
        // when the screen-space derivatives fluctuate across adjacent pixels.
        vec2 uv=n.y>.7?artPos.xz:(n.x+.005>n.z?artPos.zy:artPos.xy);
        float row=floor(uv.y/.28);
        vec2 coursed=vec2(uv.x+artHash(vec2(row,3.0))*.42,uv.y);
        diffuseColor.rgb*=laidCourse(coursed,vec2(mix(.36,.8,artHash(vec2(1.0,row))),.28),.25);
        `;
      else if (kind === 'slate') effect = `
        vec3 n=abs(normalize(cross(dFdx(artPos),dFdy(artPos))));
        vec2 uv=n.x>n.z?artPos.zx:artPos.xz;
        diffuseColor.rgb *= laidCourse(uv,vec2(.44,.27),.23);`;
      else if (kind === 'timber') effect = `
        vec2 timberUV = vec2(artPos.x*.8+artPos.z*.6,-artPos.x*.6+artPos.z*.8);
        float grain = sin(timberUV.y*58.+2.*sin(timberUV.x*2.2)) * (1.-smoothstep(.15,1.2,fwidth(timberUV.y)*12.));
        diffuseColor.rgb *= .95 + .065*grain + .05*sin(timberUV.y*5.+sin(timberUV.x*.42));`;
      else if (kind === 'stained-glass') effect = `
        // Fine lead cames hold the irregular panes in Big School's blue glass.
        float across=dot(artPos.xz,vec2(.8,.6)), height=artPos.y;
        vec2 cell=vec2(across+.72*height,across-.86*height)*3.8;
        cell+=.20*sin(vec2(height*3.1+across,across*3.6-height*.8));
        vec2 edge=min(fract(cell),1.-fract(cell));
        vec2 footprint=max(fwidth(cell),vec2(.001));
        vec2 line=smoothstep(vec2(.022)-footprint*.5,vec2(.022)+footprint*.5,edge);
        float detail=1.-smoothstep(.15,.75,max(footprint.x,footprint.y));
        float pane=artHash(floor(cell));
        diffuseColor.rgb*=mix(1.,(.80+.36*pane)*(.37+.63*line.x*line.y),detail);
        totalEmissiveRadiance+=uGlazingSky*.013;`;
      else if (kind === 'glass') effect = `
        vec3 facet = normalize(cross(dFdx(artPos),dFdy(artPos)));
        vec3 direction = normalize(artPos-cameraPosition);
        vec3 reflected = reflect(direction,facet);
        float fresnel = pow(1.-abs(dot(direction,facet)),3.);
        float sky = smoothstep(-.18,.28,reflected.y);
        diffuseColor.rgb *= .45 + .4*sky;
        totalEmissiveRadiance += uGlazingSky * (.045 + .28*sky + .14*fresnel);`;
      else if (kind === 'grass') effect = `
        vec2 cell=artPos.xz*.75;
        vec2 sm=smoothstep(vec2(0),vec2(1),fract(cell));
        vec2 b=floor(cell);
        float mottling=mix(mix(artHash(b),artHash(b+vec2(1,0)),sm.x),mix(artHash(b+vec2(0,1)),artHash(b+1.),sm.x),sm.y);
        diffuseColor.rgb*=.97+.06*mottling;`;
      else effect = `
        float ripple=sin(artPos.z*3.2+sin(artPos.x*.56+artPos.z*.4)*1.6+artPos.x*.32);
        diffuseColor.rgb+=vec3(.028,.046,.040)*smoothstep(.89,1.,ripple);`;
      shader.uniforms.uGlazingSky = glazingSky;
      shader.fragmentShader = 'varying vec3 artPos;\nuniform vec3 uGlazingSky;\n' + noise + '\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + effect);
    };
  }
  function add(shape, x,y,z, sx,sy,sz, color, rotation, material='plain') {
    const key = shape+'-'+material;
    if (!batches.has(key)) batches.set(key, {shape, material, entries: []});
    if (rotation?.isQuaternion) q.copy(rotation);
    else q.setFromEuler(new THREE.Euler(...(rotation || [0,0,0])));
    const matrix = new THREE.Matrix4().compose(v.set(x,y,z),q,sc.set(sx,sy,sz));
    batches.get(key).entries.push([matrix, color]);
  }
  function box(x,y,z,w,h,d,color,rot,mat) { add('box',x,y,z,w,h,d,color,rot,mat); }
  function beam(a,b,w,d,color) {
    const dir = new THREE.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
    const len = dir.length();
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
    add('box',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,len,d,color,rotation);
  }
  const surfaces = new Map();
  function surface(points, color, mat='plain') {
    if (!surfaces.has(mat)) surfaces.set(mat, {positions:[], colors:[]});
    const out = surfaces.get(mat);
    const tint = new THREE.Color(color);
    for(let i=2;i<points.length;i++) {
      for(const pt of [points[0], points[i-1], points[i]]) {
        out.positions.push(...pt); out.colors.push(tint.r,tint.g,tint.b);
      }
    }
  }
  function finish() {
    for(const [key,{shape,material,entries}] of batches) {
      const mesh = new THREE.InstancedMesh(shapes[shape],materials[material],entries.length);
      mesh.name = 'Campus '+key;
      for(let i=0;i<entries.length;i++) {
        mesh.setMatrixAt(i,entries[i][0]); mesh.setColorAt(i,new THREE.Color(entries[i][1]));
      }
      mesh.castShadow = material !== 'grass'; mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
    for (const [key,data] of surfaces) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions,3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(data.colors,3));
      geo.computeVertexNormals();
      const source=materials[key==='lanternGlass' ? 'glass' : key];
      const mat = source.clone();
      mat.onBeforeCompile=source.onBeforeCompile;
      mat.customProgramCacheKey=source.customProgramCacheKey;
      if(key==='lanternGlass') {
        mat.customProgramCacheKey=()=>'mcs-surface-lantern-glass';
        mat.onBeforeCompile=shader=>{
          source.onBeforeCompile(shader);
          shader.uniforms.uLampNight=buildingUniforms.uNight;
          shader.uniforms.uLampGlow=lanternGlow;
          shader.fragmentShader='uniform float uLampNight;\nuniform vec3 uLampGlow;\n'+shader.fragmentShader
            .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n  totalEmissiveRadiance += uLampGlow*uLampNight;');
        };
      }
      mat.vertexColors=true; mat.side=THREE.DoubleSide;
      const mesh = new THREE.Mesh(geo,mat);
      mesh.name='Campus '+key+' surfaces';
      mesh.castShadow=key==='slate'||key==='masonry'||key==='rubble'||key==='brick'; mesh.receiveShadow=true;
      scene.add(mesh);
    }
  }
  return { add, box, beam, surface, finish };
}

export function seededRandom(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
