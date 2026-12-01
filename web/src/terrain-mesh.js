import * as THREE from 'three';

// A denser section of the same measured grid resolves the banks and landing
// approaches at the White Bridges. Coarser distances limit mobile vertex cost.
function axis(lo, hi, detailLo, detailHi, middleLo, middleHi, spacing) {
  const out = [-3000, lo-96, lo-64, lo-32];
  for (let p=lo; p<hi;) {
    out.push(p);
    const step = p>=detailLo && p<detailHi ? spacing : p>=middleLo && p<middleHi ? spacing*2 : spacing*4;
    p += step;
  }
  out.push(hi, hi+32, hi+64, hi+96, 3000);
  return out;
}

export function surveyGround(terrain, color, material, order) {
  const [x0,z0,x1,z1] = terrain.bounds;
  const xs = axis(x0,x1,-114,32,-325,85,terrain.spacing);
  const zs = axis(z0,z1,-49,29,-205,255,terrain.spacing);
  const width = xs.length, rows = zs.length;
  const positions = new Float32Array(width*rows*3), colors = new Float32Array(positions.length);
  const indices = new Uint32Array((width-1)*(rows-1)*6);
  let index = 0;
  for (let r=0;r<rows;r++) {
    for (let c=0;c<width;c++) {
      const i=r*width+c, x=xs[c], z=zs[r];
      positions.set([x,terrain.height(x,z),z],i*3);
      colors.set(color,i*3);
      if (r<rows-1 && c<width-1) {
        indices.set([i,i+width,i+1,i+1,i+width,i+width+1],index);
        index+=6;
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geo.setIndex(new THREE.BufferAttribute(indices,1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,material);
  mesh.name='Oxford survey terrain';
  mesh.renderOrder=order;
  mesh.receiveShadow=true;
  return mesh;
}
