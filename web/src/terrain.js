// Survey heights and gameplay use the same east/south metre coordinates as world.json.
export const flatTerrain = {height: () => 0, waterLevel: .03};

export function decodeTerrain(metadata, buffer) {
  const {width, height: rows, x0, z0, spacing, datumODN, waterLevelODN} = metadata;
  if (!Number.isInteger(width) || !Number.isInteger(rows) || width < 2 || rows < 2 ||
      ![x0,z0,spacing,datumODN,waterLevelODN].every(Number.isFinite) || spacing <= 0 ||
      buffer.byteLength !== 2 * width * rows) throw new Error('Invalid Oxford elevation grid');
  const data = new DataView(buffer);
  const samples = new Int16Array(width * rows);
  for (let i=0; i<samples.length; i++) samples[i] = data.getInt16(i * 2, true);
  const x1 = x0 + (width-1)*spacing, z1 = z0 + (rows-1)*spacing;
  const clamp = (n,min,max) => Math.max(min,Math.min(n,max));
  function height(x,z) {
    const xx = clamp(x,x0,x1), zz = clamp(z,z0,z1);
    const gx = (xx-x0)/spacing, gz = (zz-z0)/spacing;
    const c = Math.min(width-2, Math.floor(gx)), r = Math.min(rows-2, Math.floor(gz));
    const fx = gx-c, fz = gz-r, i = r*width + c;
    const a = samples[i] + (samples[i+1]-samples[i])*fx;
    const b = samples[i+width] + (samples[i+width+1]-samples[i+width])*fx;
    // Beyond the measured apron, ease the distant scenic backdrop into its level horizon.
    const t = Math.min(1, Math.max(Math.abs(x-xx),Math.abs(z-zz))/96);
    return (a+(b-a)*fz)*.01*(1-t*t*(3-2*t));
  }
  return {height, waterLevel: waterLevelODN-datumODN, bounds:[x0,z0,x1,z1], spacing, metadata};
}

async function readTerrain(signal) {
  const url = new URL('../data/oxford-terrain.json', import.meta.url);
  const info = await fetch(url, {signal});
  if (!info.ok) throw new Error('Oxford elevation metadata could not be loaded');
  const metadata = await info.json();
  const packed = await fetch(new URL(metadata.file, url), {signal});
  if (!packed.ok) throw new Error('Oxford elevation grid could not be loaded');
  return decodeTerrain(metadata, await packed.arrayBuffer());
}

export async function loadTerrain({timeoutMs = 8000} = {}) {
  const controller = new AbortController();
  let timer;
  // Both downloads and their response bodies share the same startup deadline.
  const deadline = new Promise(resolve => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(flatTerrain);
    }, timeoutMs);
  });
  try {
    return await Promise.race([readTerrain(controller.signal), deadline]);
  } catch {
    return flatTerrain;
  } finally {
    clearTimeout(timer);
  }
}

export function foundation(terrain, ring) {
  const elevations = ring.map(([x,z])=>terrain.height(x,z)).sort((a,b)=>a-b);
  return elevations[Math.floor(elevations.length/2)];
}
