import * as THREE from 'three';

// A single mesh per venue. UVs count the actual mesh openings so a cricket
// screen and a football goal keep different gauges in the same draw call.
export class SportsNet {
  positions = [];
  uvs = [];
  colours = [];
  boundFoot = [];

  panel(a,b,c,d, spacing, colour, diamond=false, boundFoot=false) {
    const length = (p,q) => Math.hypot(...p.map((n,i)=>n-q[i]));
    const width = (length(a,b)+length(d,c))*.5/spacing;
    const height = (length(a,d)+length(b,c))*.5/spacing;
    const rgb = new THREE.Color(colour);
    for (const [point,u,v] of [[a,0,0],[b,width,0],[c,width,height],[a,0,0],[c,width,height],[d,0,height]]) {
      this.positions.push(...point);
      if (diamond) this.uvs.push((u+v)*Math.SQRT1_2,(v-u)*Math.SQRT1_2);
      else this.uvs.push(u,v);
      this.colours.push(rgb.r,rgb.g,rgb.b);
      this.boundFoot.push(boundFoot ? 1 : 0);
    }
  }

  finish(parent,name) {
    if (!this.positions.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(this.uvs,2));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colours,3));
    const material = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false});
    material.forceSinglePass=true;
    if (this.boundFoot.includes(1)) {
      geometry.setAttribute('netBinding',new THREE.Uint8BufferAttribute(this.boundFoot,1));
      material.defines={NET_FOOT_BINDING:1};
    }
    material.onBeforeCompile = shader => {
      shader.vertexShader = `varying vec2 netCells;
        #ifdef NET_FOOT_BINDING
          attribute float netBinding;
          varying float hasBinding;
        #endif
      ` + shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        netCells=uv;
        #ifdef NET_FOOT_BINDING
          hasBinding=netBinding;
        #endif`);
      shader.fragmentShader = `varying vec2 netCells;
        #ifdef NET_FOOT_BINDING
          varying float hasBinding;
        #endif
      ` + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
          vec2 edge=abs(fract(netCells+.5)-.5);
          vec2 pixel=max(fwidth(netCells),vec2(.025));
          vec2 strand=1.-smoothstep(vec2(.035)-.5*pixel,vec2(.035)+.5*pixel,edge);
          vec2 filtered=mix(strand,vec2(.07),smoothstep(vec2(.35),vec2(1.),pixel));
          diffuseColor.a=1.-(1.-filtered.x)*(1.-filtered.y);
          #ifdef NET_FOOT_BINDING
            // Filter the 16 mm cord together with the 45 mm mesh. Leave a
            // sampling margin below the cord for views from the baseline.
            if (hasBinding>.5) {
              float y=netCells.y-.75;
              float cord=clamp((.18+.5*pixel.y-abs(y))/pixel.y,0.,min(1.,.36/pixel.y));
              diffuseColor.a=max(cord,diffuseColor.a*smoothstep(-.5*pixel.y,.5*pixel.y,y));
            }
          #endif`);
    };
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=name;
    parent.add(mesh);
    return mesh;
  }
}
