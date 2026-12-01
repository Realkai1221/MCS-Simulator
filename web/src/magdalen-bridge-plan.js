// Local stations in metres along High Street, increasing towards The Plain.
// v is positive on the School Field / Botanic Garden side. The mapped deck
// polygon includes the cutwater noses, which sit below the continuous rail.
export const MAGDALEN_BRIDGE_ID = 'w1154991954';

// Main parapet centrelines sampled from the OSM deck, with the island
// refuges preserved. The end sections meet the pre-existing pavement joins.
const fieldSide = [
  [-61,7.18],[-55,7.21],[-47,7.11],[-39.25,7.05],[-15.03,7.45],
  [-13.84,9.60],[-8.98,10.03],[0,10.35],[2.54,9.62],[4.21,8.19],
  [38.91,9.73],[46.47,10.09],[52.49,10.19],[58.45,10.99],
];
const collegeSide = [
  [-61,-6.22],[-56.5,-6.26],[-47.6,-6.52],[-40.29,-6.43],[-16.55,-6.28],
  [-16.41,-7.19],[-15.77,-8.14],[-14.72,-8.91],[-13.48,-9.31],
  [-6.8,-9.52],[.15,-9.56],[1.70,-9.44],[3.05,-8.49],[3.96,-7.43],
  [4.44,-6.26],[41.04,-7.27],[48.49,-7.34],[55.77,-7.01],
];

export function magdalenDeckStations(b) {
  return [...new Set([-b.length/2,...fieldSide.map(p=>p[0]),...collegeSide.map(p=>p[0]),b.length/2])]
    .sort((a,c)=>a-c);
}

export function magdalenParapetCentre(b,u,side) {
  const half=b.length/2, end=side*(b.width/2-.07);
  const knots=side>0 ? fieldSide : collegeSide;
  let u0=-half, v0=end;
  for (const [u1,v1] of knots) {
    if (u<=u1) return v0+(v1-v0)*Math.max(0,(u-u0)/(u1-u0));
    u0=u1; v0=v1;
  }
  return v0+(end-v0)*Math.min(1,(u-u0)/(half-u0));
}

// Keep walking and the side walls on the same plan as the rendered stone.
// A narrow band outside the coping catches a player's leading edge.
// Existing approach ramps use the ordinary crossing rule beyond the ends.
export function magdalenBridgeCrossing(b,u,v) {
  if (b.id!==MAGDALEN_BRIDGE_ID || Math.abs(u)>b.length/2) return null;
  const lo=magdalenParapetCentre(b,u,-1), hi=magdalenParapetCentre(b,u,1);
  const edgeClearance=Math.min(v-lo,hi-v)-.23;
  return edgeClearance<-.80 ? null : {b,u,v,edgeClearance};
}
