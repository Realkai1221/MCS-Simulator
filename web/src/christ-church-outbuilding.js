import {ringOf} from './geom.js';

export const CHRIST_CHURCH_OUTBUILDING_ID = 'w130879251';

export function fitsChristChurchOutbuilding(record) {
  if (record?.id !== CHRIST_CHURCH_OUTBUILDING_ID || record.r?.length !== 1) return false;
  const flat = record.r[0];
  return flat.length === 8 || (flat.length === 10 && flat[0] === flat[8] && flat[1] === flat[9]);
}

// A pair of tiled ranges beside the MUGA. Evidence and coordinate registration
// are in data/christ-church-outbuilding.md. Heights are above the game foundation.
export function drawChristChurchOutbuilding(art, record) {
  if (!fitsChristChurchOutbuilding(record)) return false;
  const corners = ringOf(record.r[0].slice(0,8));
  // Begin at the northern tip and follow its easterly edge towards the nets.
  // OSM can export the same rectangle with a different start or winding.
  const north = corners.reduce((best,p,i) => p[1] < corners[best][1] ? i : best, 0);
  const a = corners[north], c = corners[(north+2)%4];
  const [b,d] = [corners[(north+1)%4],corners[(north+3)%4]].sort((p,q) => q[0]-p[0]);
  const width = Math.hypot(b[0]-a[0], b[1]-a[1]);
  const depth = Math.hypot(d[0]-a[0], d[1]-a[1]);
  // u crosses both ridges towards the nets; v follows the ridges to the courts.
  function point(u, y, v) {
    const s = u / width, t = v / depth;
    return [(1-t)*((1-s)*a[0]+s*b[0])+t*((1-s)*d[0]+s*c[0]), y,
      (1-t)*((1-s)*a[1]+s*b[1])+t*((1-s)*d[1]+s*c[1])];
  }
  const face = (corners, color, material) => art.surface(corners.map(p => point(...p)), color, material);
  const bar = (p, q, w, h, color) => art.beam(point(...p), point(...q), w, h, color);
  const peak = record.h, valley = peak-1.75, eave = peak-2.02;
  const stations = [-.13, width*.25, width*.49, width*.735, width+.13];
  const levels = [eave, peak, valley, peak-.04, eave];
  const wallBrick = '#ac7056', terracotta = ['#aa735a','#b68161','#ab785b','#ae7960','#b27b5b'];
  const rainwater = '#484c49', fascia = '#5c5047';
  const bottom = -1.02; // The south-west corner is 0.74 m below the median foundation.
  const end0 = -.14, end1 = depth+.14;

  // Each end elevation is divided into its four convex parts at the ridges
  // and valley. A single fan across both gables would fill the valley.
  for (let i=0; i<4; i++) {
    const left = stations[i], right = stations[i+1];
    const roofY = u => levels[i] + (levels[i+1]-levels[i])*(u-left)/(right-left);
    function roofPanel(l, r, v0, v1, lift, color, material) {
      face([[l,roofY(l)+lift,v0],[l,roofY(l)+lift,v1],
        [r,roofY(r)+lift,v1],[r,roofY(r)+lift,v0]],color,material);
    }
    // The courtside photograph shows rounded clay profiles catching the light
    // from eave to ridge. Keep a solid shadow-casting underlay below the clay.
    roofPanel(left,right,end0,end1,-.015,terracotta[0],'slate');
    const rolls=Math.round((end1-end0)/.25), tileWidth=(end1-end0)/rolls;
    const profile=[[0,0],[.29,0],[.49,.027],[.66,.021],[1,0]];
    for(let j=0;j<rolls;j++) {
      const clay=terracotta[(j+Math.floor(j/7)+i)%terracotta.length];
      for(let k=1;k<profile.length;k++) {
        const [s0,h0]=profile[k-1],[s1,h1]=profile[k];
        const v0=end0+(j+s0)*tileWidth,v1=end0+(j+s1)*tileWidth;
        face([[left,roofY(left)+h0,v0],[left,roofY(left)+h1,v1],
          [right,roofY(right)+h1,v1],[right,roofY(right)+h0,v0]],clay);
      }
    }
    const courses=Math.round(Math.hypot(right-left,levels[i+1]-levels[i])/.34);
    for(let j=1;j<courses;j++) {
      const u=left+(right-left)*j/courses;
      roofPanel(u-.012,u+.012,end0,end1,.029,'#8c6653');
    }
    const wallLeft = Math.max(0,left), wallRight = Math.min(width,right);
    for (const [v,verge] of [[0,end0],[depth,end1]]) {
      face([[wallLeft,bottom,v],[wallRight,bottom,v],
        [wallRight,roofY(wallRight),v],[wallLeft,roofY(wallLeft),v]],wallBrick,'brick');
      face([[left,levels[i]-.11,verge],[right,levels[i+1]-.11,verge],
        [right,levels[i+1],verge],[left,levels[i],verge]],fascia);
    }
    // The winter aerial resolves two small lights on each slope. Keep the
    // glazing individually flashed and raised above the tile plane.
    const center = (left+right)/2;
    for (const v of [depth*.40,depth*.635]) {
      roofPanel(center-.37,center+.37,v-.46,v+.46,.035,'#615c52');
      roofPanel(center-.30,center+.30,v-.39,v+.39,.052,'#7f969b','glass');
    }
  }

  // Along both long elevations the masonry rises directly to a dark eave.
  // The unobstructed part of the nets-side photograph shows plain brick here.
  for (const [u,lip] of [[0,stations[0]],[width,stations[4]]]) {
    face([[u,bottom,0],[u,bottom,depth],[u,eave,depth],[u,eave,0]],wallBrick,'brick');
    face([[lip,eave-.12,end0],[lip,eave-.12,end1],[lip,eave,end1],[lip,eave,end0]],fascia);
    face([[lip,eave-.12,end0],[u,eave-.12,end0],[u,eave-.12,end1],[lip,eave-.12,end1]],fascia);
    bar([lip,eave-.08,end0],[lip,eave-.08,end1],.095,.095,rainwater);
    const pipeU = u+(u===0 ? -.05 : .05);
    bar([pipeU,bottom+.04,depth-.26],[pipeU,eave-.12,depth-.26],.075,.075,rainwater);
  }
  const mid = stations[2];
  bar([mid,valley+.014,end0],[mid,valley+.014,end1],.13,.035,'#78685d');
  for (const i of [1,3]) {
    const u = stations[i], y = levels[i];
    // Two faces per ridge cap give its rolled profile and short clay joints.
    const count = Math.ceil((end1-end0)/.43);
    for (let j=0; j<count; j++) {
      const v0 = end0+(end1-end0)*j/count, v1 = end0+(end1-end0)*(j+1)/count-.008;
      const clay = ['#bc8469','#b47a5f','#b68064'][j%3];
      for (const side of [-.12,.12]) {
        face([[u+side,y-.036,v0],[u+side,y-.036,v1],[u,y+.066,v1],[u,y+.066,v0]],clay);
      }
    }
  }

  // A single understated door on the apron end is an approximation. The
  // photographs do not establish the exact approach, hardware or paint finish.
  const u = width*.48, sill = .72, head = sill+2.08;
  const doorFace = (l,r,low,high,v,col,mat) =>
    face([[l,low,v],[r,low,v],[r,high,v],[l,high,v]],col,mat);
  doorFace(u-.55,u+.55,sill-.02,head+.06,-.026,'#5e5046');
  doorFace(u-.47,u+.47,sill,head-.02,-.041,'#685d4f','timber');
  doorFace(u-.65,u+.65,head+.08,head+.22,-.026,'#a47860','brick');
  doorFace(u+.27,u+.39,sill+.97,sill+1.00,-.05,'#9b9e91');
  return true;
}
