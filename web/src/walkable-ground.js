// Interpolate the drawn paving triangles at the player's feet. The same index
// serves the Big School stairs and the sloping flagstones on Cowley Place.
export function createGroundIndex() {
  const cells=new Map();
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  const cellKey=(x,z)=>Math.floor(x/4)+','+Math.floor(z/4);
  function indexFace(a,b,c) {
    const dx=b[0]-a[0], dz=b[2]-a[2], ex=c[0]-a[0], ez=c[2]-a[2];
    const det=dx*ez-dz*ex;
    if (Math.abs(det)<1e-7) return;
    const tri={a,dx,dz,ex,ez,det,by:b[1]-a[1],cy:c[1]-a[1]};
    const x0=Math.min(a[0],b[0],c[0]),x1=Math.max(a[0],b[0],c[0]);
    const z0=Math.min(a[2],b[2],c[2]),z1=Math.max(a[2],b[2],c[2]);
    minX=Math.min(minX,x0);maxX=Math.max(maxX,x1);
    minZ=Math.min(minZ,z0);maxZ=Math.max(maxZ,z1);
    for(let ix=Math.floor(x0/4);ix<=Math.floor(x1/4);ix++) {
      for(let iz=Math.floor(z0/4);iz<=Math.floor(z1/4);iz++) {
        const key=ix+','+iz;
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(tri);
      }
    }
  }
  function heightAt(x,z) {
    if(x<minX || x>maxX || z<minZ || z>maxZ) return;
    const triangles=cells.get(cellKey(x,z));
    if(!triangles) return;
    let y;
    for(const tri of triangles) {
      const rx=x-tri.a[0],rz=z-tri.a[2];
      const s=(rx*tri.ez-rz*tri.ex)/tri.det,t=(tri.dx*rz-tri.dz*rx)/tri.det;
      if(s>=-1e-7 && t>=-1e-7 && s+t<=1.0000001) {
        const h=tri.a[1]+s*tri.by+t*tri.cy;
        y=y===undefined?h:Math.max(y,h);
      }
    }
    return y;
  }
  return {indexFace,heightAt};
}
